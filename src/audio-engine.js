/**
 * SID64 Studio — Web Audio Engine & Offline WAV Renderer
 * Automatically uses AudioWorklet (off-main-thread DSP) on http/https/Chromebook PWA,
 * and seamlessly falls back to ScriptProcessorNode on file:// offline opening.
 */
(function (globalScope) {
  'use strict';

  const DSP_FACTORY_SOURCE = `
    const ATTACK_TIMES = [0.002,0.008,0.016,0.024,0.038,0.056,0.068,0.080,0.100,0.250,0.500,0.800,1.000,3.000,5.000,8.000];
    const DECAY_RELEASE_TIMES = [0.006,0.024,0.048,0.072,0.114,0.168,0.204,0.240,0.300,0.750,1.500,2.400,3.000,9.000,15.000,24.000];
    const WF_TRI = 0x10, WF_SAW = 0x20, WF_PUL = 0x40, WF_NOI = 0x80;
    function midiToFreq(m){ return 440.0 * Math.pow(2.0, (m - 69.0) / 12.0); }
    function clamp(v, lo, hi){ return v < lo ? lo : (v > hi ? hi : v); }
  `;

  function buildWorkletCode() {
    const dsp = globalScope.SID64_DSP;
    return `
      ${DSP_FACTORY_SOURCE}
      const SIDVoiceDSP = ${dsp.SIDVoiceDSP.toString()};
      const SIDChipEngine = ${dsp.SIDChipEngine.toString()};

      class SID64WorkletProcessor extends AudioWorkletProcessor {
        constructor() {
          super();
          this.engine = new SIDChipEngine(sampleRate);
          this.telemetryCounter = 0;
          this.engine.onRowChange = (order, row) => {
            this.port.postMessage({ type: 'row', order, row, bpm: this.engine.bpm });
          };
          this.port.onmessage = (e) => {
            const msg = e.data;
            if (!msg) return;
            switch (msg.type) {
              case 'loadSong': this.engine.loadSong(msg.song); break;
              case 'updateInstruments': this.engine.updateInstruments(msg.instruments); break;
              case 'config': this.engine.setConfig(msg.config); break;
              case 'voiceMix': this.engine.setVoiceMix(msg.ch, msg.mix); break;
              case 'play': this.engine.startPlayback(msg.mode, msg.order, msg.row); break;
              case 'stop': this.engine.stopPlayback(); break;
              case 'noteOn': this.engine.triggerVoice(msg.ch, msg.midi, msg.inst, msg.accent, msg.fx); break;
              case 'noteOff': this.engine.releaseVoice(msg.ch); break;
              case 'panic': this.engine.panic(); break;
            }
          };
        }

        process(inputs, outputs) {
          const out = outputs[0];
          if (!out || out.length === 0) return true;
          const outL = out[0];
          const outR = out[1] || out[0];
          this.engine.processBlock(outL, outR, outL.length);

          this.telemetryCounter++;
          if (this.telemetryCounter >= 12) {
            this.telemetryCounter = 0;
            const voicePeaks = [];
            const scopes = [];
            for (let c = 0; c < 6; c++) {
              voicePeaks.push(this.engine.voices[c].peak);
              scopes.push(Array.from(this.engine.scopeVoices[c]));
            }
            this.port.postMessage({
              type: 'telemetry',
              masterPeakL: this.engine.masterPeakL,
              masterPeakR: this.engine.masterPeakR,
              voicePeaks,
              masterScope: Array.from(this.engine.scopeMaster),
              voiceScopes: scopes
            });
          }
          return true;
        }
      }
      registerProcessor('sid64-worklet', SID64WorkletProcessor);
    `;
  }

  class SID64AudioController {
    constructor() {
      this.ctx = null;
      this.workletNode = null;
      this.scriptNode = null;
      this.fallbackEngine = null;
      this.mode = 'uninitialized'; // 'worklet' | 'script'
      this.readyPromise = null;

      this.onRowChange = null;
      this.telemetry = {
        masterPeakL: 0,
        masterPeakR: 0,
        voicePeaks: [0, 0, 0, 0, 0, 0],
        masterScope: new Float32Array(128),
        voiceScopes: Array.from({ length: 6 }, () => new Float32Array(128))
      };

      // Cache latest state in case init happens on first click
      this._pendingSong = null;
      this._pendingConfig = {};
      this._pendingVoiceMix = {};
    }

    async init() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') {
          await this.ctx.resume();
        }
        return;
      }
      if (this.readyPromise) return this.readyPromise;

      this.readyPromise = (async () => {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AudioCtx({ latencyHint: 'interactive' });

        // Try AudioWorklet first (best performance on Chromebooks / PWA)
        let workletOk = false;
        if (this.ctx.audioWorklet && typeof URL.createObjectURL === 'function' && location.protocol !== 'file:') {
          try {
            const code = buildWorkletCode();
            const blob = new Blob([code], { type: 'application/javascript' });
            const blobUrl = URL.createObjectURL(blob);
            await this.ctx.audioWorklet.addModule(blobUrl);
            URL.revokeObjectURL(blobUrl);

            this.workletNode = new AudioWorkletNode(this.ctx, 'sid64-worklet', {
              numberOfInputs: 0,
              numberOfOutputs: 1,
              outputChannelCount: [2]
            });
            this.workletNode.connect(this.ctx.destination);
            this.workletNode.port.onmessage = (e) => {
              const msg = e.data;
              if (!msg) return;
              if (msg.type === 'row' && this.onRowChange) {
                this.onRowChange(msg.order, msg.row, msg.bpm);
              } else if (msg.type === 'telemetry') {
                this.telemetry.masterPeakL = msg.masterPeakL;
                this.telemetry.masterPeakR = msg.masterPeakR;
                this.telemetry.voicePeaks = msg.voicePeaks;
                this.telemetry.masterScope = msg.masterScope;
                this.telemetry.voiceScopes = msg.voiceScopes;
              }
            };
            this.mode = 'worklet';
            workletOk = true;
          } catch (err) {
            console.warn('SID64 AudioWorklet fallback to ScriptProcessor:', err);
          }
        }

        if (!workletOk) {
          this.fallbackEngine = new globalScope.SID64_DSP.SIDChipEngine(this.ctx.sampleRate);
          this.fallbackEngine.onRowChange = (order, row) => {
            if (this.onRowChange) {
              this.onRowChange(order, row, this.fallbackEngine.bpm);
            }
          };
          const bufSize = 1024;
          this.scriptNode = this.ctx.createScriptProcessor(bufSize, 0, 2);
          this.scriptNode.onaudioprocess = (ev) => {
            const outL = ev.outputBuffer.getChannelData(0);
            const outR = ev.outputBuffer.getChannelData(1);
            this.fallbackEngine.processBlock(outL, outR, outL.length);
            this.telemetry.masterPeakL = this.fallbackEngine.masterPeakL;
            this.telemetry.masterPeakR = this.fallbackEngine.masterPeakR;
            for (let c = 0; c < 6; c++) {
              this.telemetry.voicePeaks[c] = this.fallbackEngine.voices[c].peak;
              this.telemetry.voiceScopes[c] = this.fallbackEngine.scopeVoices[c];
            }
            this.telemetry.masterScope = this.fallbackEngine.scopeMaster;
          };
          this.scriptNode.connect(this.ctx.destination);
          this.mode = 'script';
        }

        // Flush cached state
        if (this._pendingSong) this.loadSong(this._pendingSong);
        if (Object.keys(this._pendingConfig).length) this.setConfig(this._pendingConfig);
        for (const ch of Object.keys(this._pendingVoiceMix)) {
          this.setVoiceMix(Number(ch), this._pendingVoiceMix[ch]);
        }

        if (this.ctx.state === 'suspended') {
          await this.ctx.resume();
        }
      })();

      return this.readyPromise;
    }

    _send(msg) {
      if (this.mode === 'worklet' && this.workletNode) {
        this.workletNode.port.postMessage(msg);
      } else if (this.mode === 'script' && this.fallbackEngine) {
        const eng = this.fallbackEngine;
        switch (msg.type) {
          case 'loadSong': eng.loadSong(msg.song); break;
          case 'updateInstruments': eng.updateInstruments(msg.instruments); break;
          case 'config': eng.setConfig(msg.config); break;
          case 'voiceMix': eng.setVoiceMix(msg.ch, msg.mix); break;
          case 'play': eng.startPlayback(msg.mode, msg.order, msg.row); break;
          case 'stop': eng.stopPlayback(); break;
          case 'noteOn': eng.triggerVoice(msg.ch, msg.midi, msg.inst, msg.accent, msg.fx); break;
          case 'noteOff': eng.releaseVoice(msg.ch); break;
          case 'panic': eng.panic(); break;
        }
      }
    }

    loadSong(song) {
      this._pendingSong = song;
      this._send({ type: 'loadSong', song });
    }

    updateInstruments(instruments) {
      if (this._pendingSong) this._pendingSong.instruments = instruments;
      this._send({ type: 'updateInstruments', instruments });
    }

    setConfig(config) {
      Object.assign(this._pendingConfig, config);
      this._send({ type: 'config', config });
    }

    setVoiceMix(ch, mix) {
      this._pendingVoiceMix[ch] = Object.assign(this._pendingVoiceMix[ch] || {}, mix);
      this._send({ type: 'voiceMix', ch, mix });
    }

    async play(mode, order, row) {
      await this.init();
      this._send({ type: 'play', mode, order, row });
    }

    stop() {
      this._send({ type: 'stop' });
    }

    async noteOn(ch, midi, inst, accent, fx) {
      await this.init();
      this._send({ type: 'noteOn', ch, midi, inst, accent, fx });
    }

    noteOff(ch) {
      this._send({ type: 'noteOff', ch });
    }

    panic() {
      this._send({ type: 'panic' });
    }

    /**
     * Offline Bit-Identical WAV Renderer (16-bit 44.1kHz Stereo WAV Blob)
     */
    renderSongToWav(song, mixerConfig, loops) {
      const sampleRate = 44100;
      const engine = new globalScope.SID64_DSP.SIDChipEngine(sampleRate);
      engine.loadSong(JSON.parse(JSON.stringify(song)));
      if (mixerConfig) {
        engine.setConfig(mixerConfig.global || {});
        if (mixerConfig.voices) {
          mixerConfig.voices.forEach((vm, idx) => engine.setVoiceMix(idx, vm));
        }
      }

      const numLoops = Math.max(1, loops || 1);
      const totalRows = song.order.length * (song.patternLength || 32) * numLoops;
      const tailSeconds = 1.8;

      let rowsRendered = 0;
      let finishedSong = false;
      engine.onRowChange = () => {
        rowsRendered++;
        if (rowsRendered > totalRows) {
          finishedSong = true;
          engine.stopPlayback();
        }
      };

      const chunksL = [];
      const chunksR = [];
      const blockSize = 4096;
      engine.startPlayback('song', 0, 0);

      // Safety cap: max 10 minutes
      const maxBlocks = Math.ceil((sampleRate * 600) / blockSize);
      let blocks = 0;
      while (!finishedSong && blocks < maxBlocks) {
        const bL = new Float32Array(blockSize);
        const bR = new Float32Array(blockSize);
        engine.processBlock(bL, bR, blockSize);
        chunksL.push(bL);
        chunksR.push(bR);
        blocks++;
      }
      // Render release tail
      const tailBlocks = Math.ceil((sampleRate * tailSeconds) / blockSize);
      for (let t = 0; t < tailBlocks; t++) {
        const bL = new Float32Array(blockSize);
        const bR = new Float32Array(blockSize);
        engine.processBlock(bL, bR, blockSize);
        chunksL.push(bL);
        chunksR.push(bR);
      }

      const totalSamples = chunksL.length * blockSize;
      const wavBuffer = new ArrayBuffer(44 + totalSamples * 4);
      const view = new DataView(wavBuffer);

      function writeStr(offset, str) {
        for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
      }
      writeStr(0, 'RIFF');
      view.setUint32(4, 36 + totalSamples * 4, true);
      writeStr(8, 'WAVE');
      writeStr(12, 'fmt ');
      view.setUint32(16, 16, true);
      view.setUint16(20, 1, true); // PCM
      view.setUint16(22, 2, true); // Stereo
      view.setUint32(24, sampleRate, true);
      view.setUint32(28, sampleRate * 4, true);
      view.setUint16(32, 4, true);
      view.setUint16(34, 16, true);
      writeStr(36, 'data');
      view.setUint32(40, totalSamples * 4, true);

      let offset = 44;
      for (let b = 0; b < chunksL.length; b++) {
        const cL = chunksL[b];
        const cR = chunksR[b];
        for (let i = 0; i < blockSize; i++) {
          const sL = Math.max(-1, Math.min(1, cL[i]));
          const sR = Math.max(-1, Math.min(1, cR[i]));
          view.setInt16(offset, sL < 0 ? sL * 0x8000 : sL * 0x7FFF, true);
          view.setInt16(offset + 2, sR < 0 ? sR * 0x8000 : sR * 0x7FFF, true);
          offset += 4;
        }
      }

      return new Blob([wavBuffer], { type: 'audio/wav' });
    }
  }

  globalScope.SID64_AUDIO = {
    SID64AudioController
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
