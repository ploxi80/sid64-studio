/**
 * SID64 Studio — Authentic MOS 6581 / 8580 SID DSP Engine
 * Self-contained, allocation-free render core shared between:
 *  - AudioWorkletProcessor (live playback on http/https/Chromebook PWA)
 *  - ScriptProcessorNode fallback (file:// offline opening)
 *  - Offline WAV Exporter (bit-identical rendering)
 */

(function (globalScope) {
  'use strict';

  // Real MOS 6581 / 8580 Attack & Decay/Release timing tables (in seconds)
  const ATTACK_TIMES = [
    0.002, 0.008, 0.016, 0.024, 0.038, 0.056, 0.068, 0.080,
    0.100, 0.250, 0.500, 0.800, 1.000, 3.000, 5.000, 8.000
  ];
  const DECAY_RELEASE_TIMES = [
    0.006, 0.024, 0.048, 0.072, 0.114, 0.168, 0.204, 0.240,
    0.300, 0.750, 1.500, 2.400, 3.000, 9.000, 15.000, 24.000
  ];

  // Waveform bitflags matching real SID Control Register ($D404)
  const WF_TRI = 0x10;
  const WF_SAW = 0x20;
  const WF_PUL = 0x40;
  const WF_NOI = 0x80;

  function midiToFreq(midi) {
    return 440.0 * Math.pow(2.0, (midi - 69.0) / 12.0);
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  /**
   * Single SID Voice (Oscillator + 23-bit LFSR Noise + Hardware ADSR +
   * Per-Voice SID Filter + 50/60Hz Frame Macro/Arp/PWM/Vibrato Engine)
   */
  class SIDVoiceDSP {
    constructor(index, sampleRate) {
      this.index = index;
      this.sampleRate = sampleRate;
      this.osRate = sampleRate * 2.0; // 2x internal oversampling for crisp HD output

      // 24-bit Phase Accumulator (stored as float 0..16777216 for exact tuning)
      this.acc = 0.0;
      this.prevBit19 = 0;
      this.wrapped = false;

      // Authentic 23-bit SID LFSR Noise Shift Register
      this.lfsr = 0x7FFFF8;
      this.noiseOut = 0;

      // Active oscillator state
      this.waveform = WF_PUL;
      this.ringMod = false;
      this.hardSync = false;
      this.pw = 2048; // 12-bit pulse width (0..4095)
      this.freqHz = 220.0;
      this.targetMidi = 57;
      this.currentMidi = 57;
      this.baseMidi = 57;

      // ADSR state
      this.gate = false;
      this.envState = 0; // 0=idle, 1=attack, 2=decay, 3=sustain, 4=release
      this.envLevel = 0.0;
      this.attack = 0;
      this.decay = 6;
      this.sustain = 10;
      this.release = 4;

      // Per-voice filter (SVF)
      this.fltEnabled = false;
      this.fltLP = true;
      this.fltBP = false;
      this.fltHP = false;
      this.fltCutoff = 1200; // 0..2047
      this.fltRes = 4;       // 0..15
      this.fltEnvAmt = 0;    // -1024..+1024
      this.fltSweep = 0;     // per-frame cutoff delta
      this.fltCurrentCutoff = 1200;
      this.svfLp = 0.0;
      this.svfBp = 0.0;

      // Instrument reference & frame-rate modulators (50Hz PAL / 60Hz NTSC)
      this.inst = null;
      this.frameCounter = 0;
      this.pwmPhase = 0.0;
      this.vibPhase = 0.0;
      this.arpStep = 0;
      this.arpTick = 0;
      this.macroStep = 0;
      this.macroDone = false;

      // Tracker real-time FX state
      this.fxArpX = 0;
      this.fxArpY = 0;
      this.fxArpActive = false;
      this.fxPortaSpeed = 0;     // semitones per frame
      this.fxTonePorta = false;
      this.fxTonePortaSpeed = 0;
      this.fxVibSpeed = 0;
      this.fxVibDepth = 0;
      this.voiceAccent = 1.0;

      // Mixer controls
      this.volume = 0.85;
      this.pan = 0.0; // -1..+1
      this.muted = false;
      this.routeToMasterFilter = false;

      // Metering
      this.lastSample = 0.0;
      this.peak = 0.0;
    }

    reset() {
      this.acc = 0.0;
      this.prevBit19 = 0;
      this.wrapped = false;
      this.lfsr = 0x7FFFF8;
      this.gate = false;
      this.envState = 0;
      this.envLevel = 0.0;
      this.svfLp = 0.0;
      this.svfBp = 0.0;
      this.fxArpActive = false;
      this.fxPortaSpeed = 0;
      this.fxTonePorta = false;
      this.fxVibSpeed = 0;
      this.fxVibDepth = 0;
      this.voiceAccent = 1.0;
      this.peak = 0.0;
    }

    noteOn(midiNote, inst, accent, fx) {
      const hasTonePorta = fx && fx.cmd === 3 && fx.param > 0 && this.envLevel > 0.001;
      if (inst) {
        this.inst = inst;
        this.attack = clamp(inst.attack | 0, 0, 15);
        this.decay = clamp(inst.decay | 0, 0, 15);
        this.sustain = clamp(inst.sustain | 0, 0, 15);
        this.release = clamp(inst.release | 0, 0, 15);

        if (!hasTonePorta) {
          this.waveform = inst.waveform || WF_PUL;
          this.ringMod = !!inst.ringMod;
          this.hardSync = !!inst.hardSync;
          this.pw = clamp(inst.pw != null ? inst.pw : 2048, 64, 4032);
          this.pwmPhase = 0.0;
        }

        this.fltEnabled = !!inst.filterEnabled;
        this.fltLP = inst.filterLP !== false;
        this.fltBP = !!inst.filterBP;
        this.fltHP = !!inst.filterHP;
        this.fltCutoff = clamp(inst.filterCutoff != null ? inst.filterCutoff : 1200, 0, 2047);
        this.fltRes = clamp(inst.filterRes != null ? inst.filterRes : 4, 0, 15);
        this.fltEnvAmt = clamp(inst.filterEnv != null ? inst.filterEnv : 0, -1400, 1400);
        this.fltSweep = clamp(inst.filterSweep != null ? inst.filterSweep : 0, -120, 120);
        if (!hasTonePorta) {
          this.fltCurrentCutoff = this.fltCutoff;
        }
      }

      if (accent != null) {
        this.voiceAccent = clamp(accent, 0.05, 1.0);
      } else {
        this.voiceAccent = 1.0;
      }

      this.targetMidi = midiNote;
      if (hasTonePorta) {
        this.fxTonePorta = true;
        this.fxTonePortaSpeed = fx.param * 0.04;
      } else {
        this.baseMidi = midiNote;
        this.currentMidi = midiNote;
        this.fxTonePorta = false;
        this.gate = true;
        this.envState = 1; // Attack
        // Slight C64 hard-restart feel for snappy drums/basses
        if (inst && inst.hardRestart) {
          this.envLevel = 0.0;
          this.acc = 0.0;
        }
        this.frameCounter = 0;
        this.arpStep = 0;
        this.arpTick = 0;
        this.macroStep = 0;
        this.macroDone = false;
        this.vibPhase = 0.0;
      }

      this.applyFx(fx);
      this.updateFrame(true);
    }

    noteOff() {
      this.gate = false;
      if (this.envState !== 0) {
        this.envState = 4; // Release
      }
    }

    applyFx(fx) {
      // Clear per-row non-persistent FX unless specified
      this.fxArpActive = false;
      this.fxPortaSpeed = 0;
      this.fxVibSpeed = 0;
      this.fxVibDepth = 0;
      if (!fx || !fx.cmd) return;

      const cmd = fx.cmd;
      const p = fx.param & 0xFF;
      switch (cmd) {
        case 0x0: // 0xy: Arpeggio
          if (p > 0) {
            this.fxArpX = (p >> 4) & 0xF;
            this.fxArpY = p & 0xF;
            this.fxArpActive = true;
          }
          break;
        case 0x1: // 1xx: Portamento Up
          this.fxPortaSpeed = p * 0.035;
          break;
        case 0x2: // 2xx: Portamento Down
          this.fxPortaSpeed = -p * 0.035;
          break;
        case 0x3: // 3xx: Tone Portamento
          this.fxTonePorta = true;
          if (p > 0) this.fxTonePortaSpeed = p * 0.04;
          break;
        case 0x4: // 4xy: Vibrato
          this.fxVibSpeed = ((p >> 4) & 0xF) * 0.14;
          this.fxVibDepth = (p & 0xF) * 0.08;
          break;
        case 0x7: // 7xx: Filter Cutoff
          this.fltEnabled = true;
          this.fltCurrentCutoff = (p / 255.0) * 2047.0;
          this.fltCutoff = this.fltCurrentCutoff;
          break;
        case 0x8: // 8xx: Pulse Width
          this.pw = clamp(Math.round((p / 255.0) * 3900) + 96, 64, 4032);
          break;
        case 0xC: // Cxx: Voice Volume / Accent (00..40 or 00..FF)
          this.voiceAccent = clamp(p <= 64 ? p / 64.0 : p / 255.0, 0.0, 1.0);
          break;
      }
    }

    /**
     * Called at 50Hz (PAL) or 60Hz (NTSC) — drives authentic C64 wavetables,
     * fast arpeggios, PWM LFO/sweep, vibrato, portamento, and filter sweeps!
     */
    updateFrame(isTriggerFrame) {
      const inst = this.inst;
      let midi = this.currentMidi;
      let macroAbsMidi = null;
      let macroRelSemi = 0;

      // 1. Portamento / Pitch Slide
      if (!isTriggerFrame) {
        if (this.fxTonePorta) {
          const diff = this.targetMidi - this.currentMidi;
          if (Math.abs(diff) <= this.fxTonePortaSpeed) {
            this.currentMidi = this.targetMidi;
          } else {
            this.currentMidi += Math.sign(diff) * this.fxTonePortaSpeed;
          }
          midi = this.currentMidi;
        } else if (this.fxPortaSpeed !== 0) {
          this.currentMidi = clamp(this.currentMidi + this.fxPortaSpeed, 12, 115);
          midi = this.currentMidi;
        }
      }

      // 2. Instrument Wavetable / Drum Macro (frame-by-frame C64 magic!)
      if (inst && inst.macro && inst.macro.length > 0) {
        const idx = this.macroStep;
        if (idx < inst.macro.length) {
          const step = inst.macro[idx];
          if (step.wf != null) this.waveform = step.wf;
          if (step.pw != null) this.pw = clamp(step.pw, 64, 4032);
          if (step.abs != null) {
            macroAbsMidi = step.abs;
          } else if (step.semi != null) {
            macroRelSemi = step.semi;
          }
          if (step.gate === false && this.gate) {
            this.noteOff();
          }
          if (!isTriggerFrame) {
            if (this.macroStep + 1 < inst.macro.length) {
              this.macroStep++;
            } else if (inst.macroLoop != null && inst.macroLoop >= 0 && inst.macroLoop < inst.macro.length) {
              this.macroStep = inst.macroLoop;
            }
          }
        }
      }

      // 3. Arpeggiator (Tracker 0xy overrides instrument Arp table)
      let arpSemi = 0;
      if (this.fxArpActive) {
        const phase = this.frameCounter % 3;
        arpSemi = phase === 0 ? 0 : (phase === 1 ? this.fxArpX : this.fxArpY);
      } else if (inst && inst.arpEnabled && inst.arpSteps && inst.arpSteps.length > 0) {
        const arpSpeed = Math.max(1, inst.arpSpeed | 0);
        const stepIdx = Math.floor(this.frameCounter / arpSpeed) % inst.arpSteps.length;
        arpSemi = inst.arpSteps[stepIdx] || 0;
      }

      // 4. Vibrato (Instrument or Tracker 4xy)
      let vibSemi = 0;
      const vibDepth = this.fxVibDepth > 0 ? this.fxVibDepth : (inst && inst.vibDepth ? inst.vibDepth : 0);
      const vibSpeed = this.fxVibSpeed > 0 ? this.fxVibSpeed : (inst && inst.vibSpeed ? inst.vibSpeed : 0);
      const vibDelay = this.fxVibDepth > 0 ? 0 : (inst && inst.vibDelay ? inst.vibDelay : 0);
      if (vibDepth > 0 && vibSpeed > 0 && this.frameCounter >= vibDelay) {
        this.vibPhase += vibSpeed;
        vibSemi = Math.sin(this.vibPhase) * vibDepth;
      }

      // 5. Detune + Fine Pitch
      const detuneSemi = inst && inst.detune ? inst.detune / 100.0 : 0.0;
      const finalMidi = (macroAbsMidi != null ? macroAbsMidi : (midi + macroRelSemi + arpSemi)) + vibSemi + detuneSemi;
      this.freqHz = midiToFreq(clamp(finalMidi, 6, 124));

      // 6. Pulse Width Modulation (PWM)
      if (inst && inst.pwmDepth > 0 && inst.pwmSpeed > 0) {
        this.pwmPhase += inst.pwmSpeed * 0.045;
        const lfo = Math.sin(this.pwmPhase);
        const basePw = inst.pw != null ? inst.pw : 2048;
        this.pw = clamp(Math.round(basePw + lfo * inst.pwmDepth), 96, 3999);
      }

      // 7. Per-Voice Filter Sweep
      if (this.fltEnabled && this.fltSweep !== 0 && !isTriggerFrame) {
        this.fltCurrentCutoff = clamp(this.fltCurrentCutoff + this.fltSweep, 20, 2047);
      }

      if (!isTriggerFrame) {
        this.frameCounter++;
      }
    }

    /**
     * Step the authentic exponential SID ADSR envelope (per output sample)
     */
    stepEnvelope() {
      const sr = this.sampleRate;
      const sustainLvl = this.sustain / 15.0;

      if (this.envState === 1) { // Attack (linear)
        const rate = 1.0 / (ATTACK_TIMES[this.attack] * sr);
        this.envLevel += rate;
        if (this.envLevel >= 1.0) {
          this.envLevel = 1.0;
          this.envState = 2; // -> Decay
        }
      } else if (this.envState === 2) { // Decay (exponential)
        const tau = DECAY_RELEASE_TIMES[this.decay] * sr * 0.35;
        const coeff = Math.exp(-1.0 / Math.max(1.0, tau));
        this.envLevel = sustainLvl + (this.envLevel - sustainLvl) * coeff;
        if (this.envLevel <= sustainLvl + 0.0004) {
          this.envLevel = sustainLvl;
          this.envState = 3; // -> Sustain
        }
      } else if (this.envState === 3) { // Sustain
        this.envLevel = sustainLvl;
      } else if (this.envState === 4) { // Release (exponential)
        const tau = DECAY_RELEASE_TIMES[this.release] * sr * 0.35;
        const coeff = Math.exp(-1.0 / Math.max(1.0, tau));
        this.envLevel *= coeff;
        if (this.envLevel < 0.0003) {
          this.envLevel = 0.0;
          this.envState = 0; // Idle
        }
      }
    }

    clockNoise() {
      const bit0 = ((this.lfsr >> 22) ^ (this.lfsr >> 17)) & 1;
      this.lfsr = ((this.lfsr << 1) | bit0) & 0x7FFFFF;
      // Authentic SID 8-bit tap mapped into 12-bit DAC range
      const l = this.lfsr;
      this.noiseOut =
        (((l >> 22) & 1) << 11) |
        (((l >> 20) & 1) << 10) |
        (((l >> 16) & 1) << 9)  |
        (((l >> 13) & 1) << 8)  |
        (((l >> 11) & 1) << 7)  |
        (((l >> 7)  & 1) << 6)  |
        (((l >> 4)  & 1) << 5)  |
        (((l >> 2)  & 1) << 4);
    }

    /**
     * Generate 1 oversampled oscillator value (-1..+1)
     */
    stepOscillator(syncSrc) {
      const inc = (this.freqHz / this.osRate) * 16777216.0;
      const oldAcc = this.acc;
      let newAcc = oldAcc + inc;
      this.wrapped = false;

      if (newAcc >= 16777216.0) {
        newAcc -= 16777216.0;
        this.wrapped = true;
      }

      // Hard Sync from previous SID voice
      if (this.hardSync && syncSrc && syncSrc.wrapped) {
        newAcc = 0.0;
      }

      // Clock 23-bit LFSR whenever bit 19 rises (0 -> 1)
      const wf = this.waveform;
      if (wf & WF_NOI) {
        const steps = Math.floor((oldAcc + inc) / 524288.0) - Math.floor(oldAcc / 524288.0);
        if (steps > 0) {
          const clocks = steps > 16 ? 16 : steps;
          for (let c = 0; c < clocks; c++) {
            this.clockNoise();
          }
        }
      }

      this.acc = newAcc;
      const accInt = newAcc | 0;

      if (wf === 0) return 0.0;

      // Compute 12-bit waveform(s) & SID bitwise-AND combination
      let combined = 0xFFF;
      let count = 0;

      if (wf & WF_TRI) {
        let msb = (accInt >> 23) & 1;
        if (this.ringMod && syncSrc) {
          msb ^= ((syncSrc.acc | 0) >> 23) & 1;
        }
        const tri12 = msb ? ((~(accInt >> 11)) & 0xFFF) : ((accInt >> 11) & 0xFFF);
        combined &= tri12;
        count++;
      }

      if (wf & WF_SAW) {
        const saw12 = (accInt >> 12) & 0xFFF;
        combined &= saw12;
        count++;
      }

      if (wf & WF_PUL) {
        const pul12 = ((accInt >> 12) >= this.pw) ? 0xFFF : 0x000;
        combined &= pul12;
        count++;
      }

      if (wf & WF_NOI) {
        combined &= this.noiseOut;
        count++;
      }

      if (count === 0) return 0.0;
      // Convert 12-bit unsigned (0..4095) to bipolar (-1..+1)
      return (combined / 2047.5) - 1.0;
    }

    /**
     * Render one output sample for this voice (2x oversampled osc + ADSR + Voice Filter)
     */
    renderSample(syncSrc, chipModel) {
      this.stepEnvelope();

      // Always advance phase even when silent (for hard sync / ring mod continuity!)
      const s1 = this.stepOscillator(syncSrc);
      const s2 = this.stepOscillator(syncSrc);

      if (this.envLevel <= 0.0001 || this.muted) {
        this.lastSample = 0.0;
        this.peak *= 0.9992;
        return 0.0;
      }

      let out = (s1 + s2) * 0.5;

      // Per-voice SID Multimode Filter (optional per instrument)
      if (this.fltEnabled) {
        const is6581 = chipModel === '6581';
        const envMod = this.fltEnvAmt * this.envLevel;
        const cut = clamp(this.fltCurrentCutoff + envMod, 15, 2047);
        const normCut = cut / 2047.0;
        // 6581 has a warmer, slightly steeper curve; 8580 is brighter and cleaner
        const maxFreq = is6581 ? 10500.0 : 13200.0;
        const minFreq = 32.0;
        const fc = minFreq * Math.pow(maxFreq / minFreq, normCut);
        const f = clamp(2.0 * Math.sin(Math.PI * Math.min(fc, this.sampleRate * 0.42) / this.sampleRate), 0.004, 1.45);
        const q = 1.0 / (0.68 + (this.fltRes / 15.0) * (is6581 ? 5.2 : 6.2));

        // 2-pass SVF for stability at high resonance
        let inp = is6581 ? Math.tanh(out * 1.18) : out;
        let hp = inp - this.svfLp - q * this.svfBp;
        this.svfBp += f * hp * 0.5;
        this.svfLp += f * this.svfBp * 0.5;
        if (is6581) {
          this.svfBp = Math.tanh(this.svfBp * 0.92) * 1.08;
        }
        hp = inp - this.svfLp - q * this.svfBp;
        this.svfBp += f * hp * 0.5;
        this.svfLp += f * this.svfBp * 0.5;

        // Clamp states against runaway
        this.svfLp = clamp(this.svfLp, -4.0, 4.0);
        this.svfBp = clamp(this.svfBp, -4.0, 4.0);

        let fltOut = 0.0;
        if (this.fltLP) fltOut += this.svfLp;
        if (this.fltBP) fltOut += this.svfBp;
        if (this.fltHP) fltOut += hp;
        out = fltOut;
      }

      out *= this.envLevel * this.voiceAccent * this.volume;
      this.lastSample = out;
      const absOut = Math.abs(out);
      if (absOut > this.peak) this.peak = absOut;
      else this.peak *= 0.9993;

      return out;
    }
  }

  /**
   * Complete SID64 Chip System (supports 3-voice 1SID or 6-voice 2SID,
   * Master SID Multimode Filter, 6581/8580 switch, optional Stereo Echo,
   * and integrated sample-accurate Sequencer / Pattern Player!)
   */
  class SIDChipEngine {
    constructor(sampleRate) {
      this.sampleRate = sampleRate || 44100;
      this.chipModel = '6581'; // '6581' or '8580'
      this.standard = 'PAL';   // 'PAL' (50Hz) or 'NTSC' (60Hz)
      this.dualSid = false;    // false = 3 voices, true = 6 voices
      this.monoMode = false;

      this.voices = [];
      for (let i = 0; i < 6; i++) {
        this.voices.push(new SIDVoiceDSP(i, this.sampleRate));
      }
      // Subtle stereo spread by default (disabled in MONO mode)
      this.voices[0].pan = -0.18;
      this.voices[1].pan = 0.0;
      this.voices[2].pan = 0.18;
      this.voices[3].pan = -0.32;
      this.voices[4].pan = 0.0;
      this.voices[5].pan = 0.32;

      // Global Master SID Filter (classic $D415-$D418)
      this.masterFilterEnabled = false;
      this.masterFilterLP = true;
      this.masterFilterBP = false;
      this.masterFilterHP = false;
      this.masterFilterCutoff = 1400;
      this.masterFilterRes = 5;
      this.mSvfLpL = 0; this.mSvfBpL = 0;
      this.mSvfLpR = 0; this.mSvfBpR = 0;

      // Master Volume & Subtle Retro Space Delay
      this.masterVolume = 0.78;
      this.reverbMix = 0.08;
      const maxDelay = Math.ceil(this.sampleRate * 0.45);
      this.delayBufL = new Float32Array(maxDelay);
      this.delayBufR = new Float32Array(maxDelay);
      this.delayIdx = 0;
      this.delayLenL = Math.floor(this.sampleRate * 0.18);
      this.delayLenR = Math.floor(this.sampleRate * 0.24);

      // DC Blocker
      this.dcPrevInL = 0; this.dcPrevOutL = 0;
      this.dcPrevInR = 0; this.dcPrevOutR = 0;

      // 50Hz/60Hz Frame Accumulator
      this.frameSampleAcc = 0.0;

      // Song Sequencer State (runs sample-accurately inside DSP!)
      this.playing = false;
      this.playMode = 'song'; // 'song' or 'pattern'
      this.song = null;
      this.instruments = [];
      this.currentOrder = 0;
      this.currentRow = 0;
      this.loopOrder = -1;
      this.rowSampleAcc = 0.0;
      this.bpm = 128;
      this.speed = 4; // rows per beat (4 = 16th notes)
      this.swing = 0; // 0..0.4
      this.masterPeakL = 0;
      this.masterPeakR = 0;

      // Scope capture buffers (128 samples per channel + master)
      this.scopeSize = 128;
      this.scopePos = 0;
      this.scopeMaster = new Float32Array(128);
      this.scopeVoices = [];
      for (let i = 0; i < 6; i++) {
        this.scopeVoices.push(new Float32Array(128));
      }

      // Position change callback (for UI / Worklet messaging)
      this.onRowChange = null;
    }

    setConfig(cfg) {
      if (!cfg) return;
      if (cfg.chipModel) this.chipModel = cfg.chipModel;
      if (cfg.standard) this.standard = cfg.standard;
      if (cfg.dualSid != null) this.dualSid = !!cfg.dualSid;
      if (cfg.monoMode != null) this.monoMode = !!cfg.monoMode;
      if (cfg.masterVolume != null) this.masterVolume = clamp(cfg.masterVolume, 0, 1.5);
      if (cfg.reverbMix != null) this.reverbMix = clamp(cfg.reverbMix, 0, 0.6);
      if (cfg.bpm != null) this.bpm = clamp(cfg.bpm, 40, 260);
      if (cfg.swing != null) this.swing = clamp(cfg.swing, 0, 0.45);
      if (cfg.masterFilterEnabled != null) this.masterFilterEnabled = !!cfg.masterFilterEnabled;
      if (cfg.masterFilterLP != null) this.masterFilterLP = !!cfg.masterFilterLP;
      if (cfg.masterFilterBP != null) this.masterFilterBP = !!cfg.masterFilterBP;
      if (cfg.masterFilterHP != null) this.masterFilterHP = !!cfg.masterFilterHP;
      if (cfg.masterFilterCutoff != null) this.masterFilterCutoff = clamp(cfg.masterFilterCutoff, 0, 2047);
      if (cfg.masterFilterRes != null) this.masterFilterRes = clamp(cfg.masterFilterRes, 0, 15);
    }

    setVoiceMix(ch, mix) {
      const v = this.voices[ch];
      if (!v || !mix) return;
      if (mix.volume != null) v.volume = clamp(mix.volume, 0, 1.5);
      if (mix.pan != null) v.pan = clamp(mix.pan, -1, 1);
      if (mix.muted != null) v.muted = !!mix.muted;
      if (mix.routeToMasterFilter != null) v.routeToMasterFilter = !!mix.routeToMasterFilter;
    }

    loadSong(songData) {
      this.song = songData;
      if (!songData) return;
      this.instruments = songData.instruments || [];
      this.bpm = songData.bpm || 128;
      this.chipModel = songData.chipModel || '6581';
      this.standard = songData.standard || 'PAL';
      this.dualSid = !!songData.dualSid;
      this.swing = songData.swing || 0;
    }

    updateInstruments(instruments) {
      this.instruments = instruments || [];
      // Live update active voice instrument references so tweaking knobs is instant!
      for (let i = 0; i < this.voices.length; i++) {
        const v = this.voices[i];
        if (v.inst && v.inst.id != null) {
          const updated = this.instruments.find((ins) => ins.id === v.inst.id);
          if (updated) {
            v.inst = updated;
            v.attack = clamp(updated.attack | 0, 0, 15);
            v.decay = clamp(updated.decay | 0, 0, 15);
            v.sustain = clamp(updated.sustain | 0, 0, 15);
            v.release = clamp(updated.release | 0, 0, 15);
            v.waveform = updated.waveform || WF_PUL;
            v.ringMod = !!updated.ringMod;
            v.hardSync = !!updated.hardSync;
            if (!updated.pwmDepth) v.pw = clamp(updated.pw != null ? updated.pw : 2048, 64, 4032);
            v.fltEnabled = !!updated.filterEnabled;
            v.fltLP = updated.filterLP !== false;
            v.fltBP = !!updated.filterBP;
            v.fltHP = !!updated.filterHP;
            v.fltCutoff = clamp(updated.filterCutoff != null ? updated.filterCutoff : 1200, 0, 2047);
            v.fltCurrentCutoff = v.fltCutoff;
            v.fltRes = clamp(updated.filterRes != null ? updated.filterRes : 4, 0, 15);
            v.fltEnvAmt = clamp(updated.filterEnv != null ? updated.filterEnv : 0, -1400, 1400);
            v.fltSweep = clamp(updated.filterSweep != null ? updated.filterSweep : 0, -120, 120);
          }
        }
      }
    }

    triggerVoice(ch, midi, instId, accent, fx) {
      const v = this.voices[ch];
      if (!v) return;
      const inst = typeof instId === 'object'
        ? instId
        : (this.instruments.find((ins) => ins.id === instId) || this.instruments[0] || null);
      v.noteOn(midi, inst, accent, fx);
    }

    releaseVoice(ch) {
      const v = this.voices[ch];
      if (v) v.noteOff();
    }

    allNotesOff() {
      for (let i = 0; i < this.voices.length; i++) {
        this.voices[i].noteOff();
      }
    }

    panic() {
      for (let i = 0; i < this.voices.length; i++) {
        this.voices[i].reset();
      }
      this.delayBufL.fill(0);
      this.delayBufR.fill(0);
    }

    startPlayback(mode, startOrder, startRow) {
      this.playMode = mode || 'song';
      this.currentOrder = startOrder != null ? startOrder : 0;
      this.currentRow = startRow != null ? startRow : 0;
      this.rowSampleAcc = 0.0;
      this.playing = true;
      this.triggerCurrentRow();
    }

    stopPlayback() {
      this.playing = false;
      this.allNotesOff();
    }

    getSamplesPerRow(rowIndex) {
      const baseSec = 60.0 / (this.bpm * 4.0); // 16th note row
      const sw = this.swing || 0;
      const factor = (rowIndex % 2 === 0) ? (1.0 + sw) : (1.0 - sw);
      return Math.max(256, this.sampleRate * baseSec * factor);
    }

    triggerCurrentRow() {
      if (!this.song || !this.song.order || this.song.order.length === 0) return;
      const orderIdx = clamp(this.currentOrder, 0, this.song.order.length - 1);
      const orderRow = this.song.order[orderIdx];
      const activeCh = this.dualSid ? 6 : 3;

      for (let ch = 0; ch < activeCh; ch++) {
        const patId = orderRow[ch];
        if (patId == null || patId < 0) continue;
        const pat = this.song.patterns[patId];
        if (!pat || !pat.rows) continue;
        const row = pat.rows[this.currentRow];
        if (!row) continue;

        // Global tempo FX Fxx
        if (row.fx && row.fx.cmd === 0xF && row.fx.param >= 32) {
          this.bpm = clamp(row.fx.param, 40, 240);
        }

        if (row.note === -1) {
          // Explicit Note Off (===)
          this.voices[ch].noteOff();
        } else if (row.note != null && row.note > 0) {
          const inst = this.instruments.find((ins) => ins.id === row.inst) || this.instruments[0];
          const accent = row.vel != null ? row.vel : 1.0;
          this.voices[ch].noteOn(row.note, inst, accent, row.fx || null);
        } else if (row.fx && row.fx.cmd != null) {
          // Standalone FX on row without new note
          this.voices[ch].applyFx(row.fx);
        }
      }

      if (this.onRowChange) {
        this.onRowChange(orderIdx, this.currentRow);
      }
    }

    advanceRow() {
      if (!this.song || !this.song.order || this.song.order.length === 0) {
        this.playing = false;
        return;
      }
      const patLen = this.song.patternLength || 32;
      this.currentRow++;
      if (this.currentRow >= patLen) {
        this.currentRow = 0;
        if (this.playMode === 'song') {
          this.currentOrder++;
          if (this.currentOrder >= this.song.order.length) {
            this.currentOrder = 0;
          }
        }
      }
      this.triggerCurrentRow();
    }

    applyMasterFilter(inL, inR) {
      const is6581 = this.chipModel === '6581';
      const normCut = this.masterFilterCutoff / 2047.0;
      const maxFreq = is6581 ? 11000.0 : 14000.0;
      const fc = 32.0 * Math.pow(maxFreq / 32.0, normCut);
      const f = clamp(2.0 * Math.sin(Math.PI * Math.min(fc, this.sampleRate * 0.42) / this.sampleRate), 0.004, 1.45);
      const q = 1.0 / (0.68 + (this.masterFilterRes / 15.0) * (is6581 ? 4.8 : 5.8));

      // Left channel
      let inpL = is6581 ? Math.tanh(inL * 1.15) : inL;
      let hpL = inpL - this.mSvfLpL - q * this.mSvfBpL;
      this.mSvfBpL += f * hpL * 0.5;
      this.mSvfLpL += f * this.mSvfBpL * 0.5;
      hpL = inpL - this.mSvfLpL - q * this.mSvfBpL;
      this.mSvfBpL += f * hpL * 0.5;
      this.mSvfLpL += f * this.mSvfBpL * 0.5;
      this.mSvfLpL = clamp(this.mSvfLpL, -4, 4);
      this.mSvfBpL = clamp(this.mSvfBpL, -4, 4);

      // Right channel
      let inpR = is6581 ? Math.tanh(inR * 1.15) : inR;
      let hpR = inpR - this.mSvfLpR - q * this.mSvfBpR;
      this.mSvfBpR += f * hpR * 0.5;
      this.mSvfLpR += f * this.mSvfBpR * 0.5;
      hpR = inpR - this.mSvfLpR - q * this.mSvfBpR;
      this.mSvfBpR += f * hpR * 0.5;
      this.mSvfLpR += f * this.mSvfBpR * 0.5;
      this.mSvfLpR = clamp(this.mSvfLpR, -4, 4);
      this.mSvfBpR = clamp(this.mSvfBpR, -4, 4);

      let outL = 0, outR = 0;
      if (this.masterFilterLP) { outL += this.mSvfLpL; outR += this.mSvfLpR; }
      if (this.masterFilterBP) { outL += this.mSvfBpL; outR += this.mSvfBpR; }
      if (this.masterFilterHP) { outL += hpL; outR += hpR; }
      return [outL, outR];
    }

    /**
     * Fill stereo output buffers (outL, outR) of length numSamples
     */
    processBlock(outL, outR, numSamples) {
      const frameRate = this.standard === 'NTSC' ? 60.0 : 50.0;
      const samplesPerFrame = this.sampleRate / frameRate;
      const activeCh = this.dualSid ? 6 : 3;
      const voiceGain = this.dualSid ? 0.34 : 0.44;
      const dBufL = this.delayBufL;
      const dBufR = this.delayBufR;
      const dMax = dBufL.length;

      for (let i = 0; i < numSamples; i++) {
        // 1. Sequencer timing
        if (this.playing) {
          const spr = this.getSamplesPerRow(this.currentRow);
          this.rowSampleAcc += 1.0;
          if (this.rowSampleAcc >= spr) {
            this.rowSampleAcc -= spr;
            this.advanceRow();
          }
        }

        // 2. 50Hz PAL / 60Hz NTSC SID Frame Tick
        this.frameSampleAcc += 1.0;
        if (this.frameSampleAcc >= samplesPerFrame) {
          this.frameSampleAcc -= samplesPerFrame;
          for (let c = 0; c < activeCh; c++) {
            this.voices[c].updateFrame(false);
          }
        }

        // 3. Render SID Voices (with authentic ring/sync chain: V0<-V2, V1<-V0, V2<-V1)
        let dryL = 0.0, dryR = 0.0;
        let fltL = 0.0, fltR = 0.0;

        for (let c = 0; c < activeCh; c++) {
          const chipBase = c < 3 ? 0 : 3;
          const syncSrcIdx = chipBase + ((c - chipBase + 2) % 3);
          const s = this.voices[c].renderSample(this.voices[syncSrcIdx], this.chipModel) * voiceGain;

          this.scopeVoices[c][this.scopePos] = this.voices[c].lastSample;

          const pan = this.monoMode ? 0.0 : this.voices[c].pan;
          const gL = Math.cos((pan + 1.0) * Math.PI * 0.25);
          const gR = Math.sin((pan + 1.0) * Math.PI * 0.25);

          if (this.masterFilterEnabled && this.voices[c].routeToMasterFilter) {
            fltL += s * gL;
            fltR += s * gR;
          } else {
            dryL += s * gL;
            dryR += s * gR;
          }
        }

        // 4. Master SID Filter (for routed voices)
        if (this.masterFilterEnabled) {
          const [mL, mR] = this.applyMasterFilter(fltL, fltR);
          dryL += mL;
          dryR += mR;
        }

        // 5. Optional subtle Retro Stereo Space Delay
        let mixL = dryL;
        let mixR = dryR;
        if (this.reverbMix > 0.001 && !this.monoMode) {
          const rIdxL = (this.delayIdx - this.delayLenL + dMax) % dMax;
          const rIdxR = (this.delayIdx - this.delayLenR + dMax) % dMax;
          const tapL = dBufL[rIdxL];
          const tapR = dBufR[rIdxR];
          dBufL[this.delayIdx] = dryL + tapR * 0.34;
          dBufR[this.delayIdx] = dryR + tapL * 0.34;
          this.delayIdx = (this.delayIdx + 1) % dMax;
          mixL += tapL * this.reverbMix;
          mixR += tapR * this.reverbMix;
        }

        // 6. Soft 6581/8580 Master Saturation + DC Block
        mixL *= this.masterVolume;
        mixR *= this.masterVolume;

        // Gentle DC blocker (real SID has slight DC offset on pulse/6581)
        const dcL = mixL - this.dcPrevInL + 0.996 * this.dcPrevOutL;
        this.dcPrevInL = mixL;
        this.dcPrevOutL = dcL;
        const dcR = mixR - this.dcPrevInR + 0.996 * this.dcPrevOutR;
        this.dcPrevInR = mixR;
        this.dcPrevOutR = dcR;

        // Soft limiter to guarantee zero harsh digital clipping
        const finalL = Math.tanh(dcL * 0.95);
        const finalR = Math.tanh(dcR * 0.95);

        outL[i] = finalL;
        outR[i] = finalR;

        this.scopeMaster[this.scopePos] = (finalL + finalR) * 0.5;
        this.scopePos = (this.scopePos + 1) & 127;

        const aL = Math.abs(finalL);
        const aR = Math.abs(finalR);
        this.masterPeakL = aL > this.masterPeakL ? aL : this.masterPeakL * 0.9994;
        this.masterPeakR = aR > this.masterPeakR ? aR : this.masterPeakR * 0.9994;
      }
    }
  }

  // Export to namespace
  globalScope.SID64_DSP = {
    WF_TRI,
    WF_SAW,
    WF_PUL,
    WF_NOI,
    ATTACK_TIMES,
    DECAY_RELEASE_TIMES,
    midiToFreq,
    SIDVoiceDSP,
    SIDChipEngine
  };
})(typeof globalThis !== 'undefined' ? globalThis : self);
