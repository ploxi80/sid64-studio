/**
 * SID64 Studio — Mixer, Master SID Filter & Live HD Oscilloscopes
 */
(function (globalScope) {
  'use strict';

  const VOICE_COLORS = ['#68e8f8', '#f6d365', '#ff6b8b', '#c084fc', '#7ae582', '#fb923c'];

  class MixerView {
    constructor(app) {
      this.app = app;
      this.channelsEl = document.getElementById('mixer-channels');

      this.voiceState = Array.from({ length: 6 }, (_, i) => ({
        volume: 0.85,
        pan: [ -0.18, 0.0, 0.18, -0.32, 0.0, 0.32 ][i],
        muted: false,
        solo: false,
        routeToMasterFilter: false
      }));

      this.globalState = {
        masterFilterEnabled: false,
        masterFilterLP: true,
        masterFilterBP: false,
        masterFilterHP: false,
        masterFilterCutoff: 1400,
        masterFilterRes: 5,
        monoMode: false,
        masterVolume: 0.78,
        reverbMix: 0.08
      };

      this._bindMasterControls();
      this.renderChannels();
      this._startScopeLoop();
    }

    getMixerConfig() {
      const anySolo = this.voiceState.some((v) => v.solo);
      return {
        global: Object.assign({}, this.globalState),
        voices: this.voiceState.map((v) => ({
          volume: v.volume,
          pan: v.pan,
          muted: anySolo ? !v.solo : v.muted,
          routeToMasterFilter: v.routeToMasterFilter
        }))
      };
    }

    syncAllToAudio() {
      const cfg = this.getMixerConfig();
      this.app.audio.setConfig(cfg.global);
      cfg.voices.forEach((vm, idx) => this.app.audio.setVoiceMix(idx, vm));
    }

    _bindMasterControls() {
      const pushGlobal = () => {
        this.app.audio.setConfig(this.globalState);
      };

      document.getElementById('mflt-on').addEventListener('change', (e) => {
        this.globalState.masterFilterEnabled = e.target.checked;
        pushGlobal();
      });
      document.getElementById('mflt-lp').addEventListener('change', (e) => {
        this.globalState.masterFilterLP = e.target.checked;
        pushGlobal();
      });
      document.getElementById('mflt-bp').addEventListener('change', (e) => {
        this.globalState.masterFilterBP = e.target.checked;
        pushGlobal();
      });
      document.getElementById('mflt-hp').addEventListener('change', (e) => {
        this.globalState.masterFilterHP = e.target.checked;
        pushGlobal();
      });
      document.getElementById('mflt-cut').addEventListener('input', (e) => {
        const v = Number(e.target.value);
        this.globalState.masterFilterCutoff = v;
        document.getElementById('val-mflt-cut').textContent = String(v);
        pushGlobal();
      });
      document.getElementById('mflt-res').addEventListener('input', (e) => {
        const v = Number(e.target.value);
        this.globalState.masterFilterRes = v;
        document.getElementById('val-mflt-res').textContent = String(v);
        pushGlobal();
      });
      document.getElementById('mix-mono').addEventListener('change', (e) => {
        this.globalState.monoMode = e.target.checked;
        pushGlobal();
      });
      document.getElementById('mix-master-vol').addEventListener('input', (e) => {
        const pct = Number(e.target.value);
        this.globalState.masterVolume = pct / 100.0;
        document.getElementById('val-mvol').textContent = `${pct}%`;
        pushGlobal();
      });
      document.getElementById('mix-reverb').addEventListener('input', (e) => {
        const pct = Number(e.target.value);
        this.globalState.reverbMix = pct / 100.0;
        document.getElementById('val-reverb').textContent = `${pct}%`;
        pushGlobal();
      });
      document.getElementById('mix-swing').addEventListener('input', (e) => {
        const pct = Number(e.target.value);
        const sw = pct / 100.0;
        document.getElementById('val-swing').textContent = `${pct}%`;
        if (this.app.song) {
          this.app.song.swing = sw;
          this.app.audio.setConfig({ swing: sw });
          this.app.saveAutoDraft();
        }
      });
    }

    syncSwingFromSong() {
      const pct = Math.round(((this.app.song && this.app.song.swing) || 0) * 100);
      document.getElementById('mix-swing').value = pct;
      document.getElementById('val-swing').textContent = `${pct}%`;
    }

    toggleMute(ch) {
      this.voiceState[ch].muted = !this.voiceState[ch].muted;
      this.syncAllToAudio();
      this.renderChannels();
      this.app.renderVoiceSelector();
    }

    toggleSolo(ch) {
      this.voiceState[ch].solo = !this.voiceState[ch].solo;
      this.syncAllToAudio();
      this.renderChannels();
      this.app.renderVoiceSelector();
    }

    renderChannels() {
      const count = (this.app.song && this.app.song.dualSid) ? 6 : 3;
      this.channelsEl.innerHTML = '';

      for (let ch = 0; ch < count; ch++) {
        const st = this.voiceState[ch];
        const col = VOICE_COLORS[ch];
        const chipLbl = ch < 3 ? 'SID 1' : 'SID 2';

        const strip = document.createElement('div');
        strip.className = 'mix-strip';
        strip.innerHTML = `
          <div class="mix-strip-head">
            <span class="mix-strip-title" style="color:${col}">STIMME ${ch + 1}</span>
            <span class="inst-wf-tag">${chipLbl}</span>
          </div>
          <canvas class="mix-scope" id="mix-scope-${ch}" width="220" height="74"></canvas>
          <div class="meter-track"><div class="meter-fill" id="mix-meter-${ch}"></div></div>
          <div class="mix-btn-row">
            <button class="mix-toggle ${st.muted ? 'mute-on' : ''}" data-act="mute">M</button>
            <button class="mix-toggle ${st.solo ? 'solo-on' : ''}" data-act="solo">S</button>
            <button class="mix-toggle ${st.routeToMasterFilter ? 'flt-on' : ''}" data-act="flt" title="Durch Master SID Filter leiten">FLT</button>
          </div>
          <div class="slider-row">
            <label>Pegel <span class="mono-val v-vol-lbl">${Math.round(st.volume * 100)}%</span></label>
            <input type="range" class="v-vol" min="0" max="125" value="${Math.round(st.volume * 100)}" />
          </div>
          <div class="slider-row">
            <label>Pan <span class="mono-val v-pan-lbl">${st.pan === 0 ? 'C' : (st.pan < 0 ? 'L' + Math.round(-st.pan * 100) : 'R' + Math.round(st.pan * 100))}</span></label>
            <input type="range" class="v-pan" min="-100" max="100" value="${Math.round(st.pan * 100)}" />
          </div>
        `;

        strip.querySelector('[data-act="mute"]').addEventListener('click', () => this.toggleMute(ch));
        strip.querySelector('[data-act="solo"]').addEventListener('click', () => this.toggleSolo(ch));
        strip.querySelector('[data-act="flt"]').addEventListener('click', () => {
          st.routeToMasterFilter = !st.routeToMasterFilter;
          this.syncAllToAudio();
          this.renderChannels();
        });
        strip.querySelector('.v-vol').addEventListener('input', (e) => {
          const pct = Number(e.target.value);
          st.volume = pct / 100.0;
          strip.querySelector('.v-vol-lbl').textContent = `${pct}%`;
          this.syncAllToAudio();
        });
        strip.querySelector('.v-pan').addEventListener('input', (e) => {
          const p = Number(e.target.value);
          st.pan = p / 100.0;
          strip.querySelector('.v-pan-lbl').textContent = p === 0 ? 'C' : (p < 0 ? `L${-p}` : `R${p}`);
          this.syncAllToAudio();
        });

        this.channelsEl.appendChild(strip);
      }
    }

    _drawScope(canvas, samples, color, glow) {
      if (!canvas || !samples) return;
      const ctx = canvas.getContext('2d');
      const w = canvas.width;
      const h = canvas.height;
      const mid = h * 0.5;

      ctx.fillStyle = '#080c1f';
      ctx.fillRect(0, 0, w, h);

      // Centerline
      ctx.strokeStyle = 'rgba(108, 123, 255, 0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, mid);
      ctx.lineTo(w, mid);
      ctx.stroke();

      ctx.strokeStyle = color;
      ctx.lineWidth = glow ? 2.2 : 1.8;
      if (glow) {
        ctx.shadowColor = color;
        ctx.shadowBlur = 8;
      } else {
        ctx.shadowBlur = 0;
      }

      ctx.beginPath();
      const len = samples.length;
      for (let i = 0; i < len; i++) {
        const x = (i / (len - 1)) * w;
        const y = mid - samples[i] * (h * 0.42);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    _startScopeLoop() {
      const miniCanvas = document.getElementById('canvas-mini-scope');
      const miniL = document.getElementById('mini-meter-l');
      const miniR = document.getElementById('mini-meter-r');
      const masterCanvas = document.getElementById('canvas-master-scope');
      const masterL = document.getElementById('master-meter-l');
      const masterR = document.getElementById('master-meter-r');

      const tick = () => {
        const tel = this.app.audio.telemetry;
        const pL = Math.min(100, Math.round(tel.masterPeakL * 115));
        const pR = Math.min(100, Math.round(tel.masterPeakR * 115));

        miniL.style.width = `${pL}%`;
        miniR.style.width = `${pR}%`;
        this._drawScope(miniCanvas, tel.masterScope, '#68e8f8', false);

        if (this.app.activeTab === 'mixer') {
          masterL.style.width = `${pL}%`;
          masterR.style.width = `${pR}%`;
          this._drawScope(masterCanvas, tel.masterScope, '#68e8f8', true);

          const count = (this.app.song && this.app.song.dualSid) ? 6 : 3;
          for (let ch = 0; ch < count; ch++) {
            const sc = document.getElementById(`mix-scope-${ch}`);
            const mt = document.getElementById(`mix-meter-${ch}`);
            if (sc) this._drawScope(sc, tel.voiceScopes[ch], VOICE_COLORS[ch], false);
            if (mt) mt.style.width = `${Math.min(100, Math.round((tel.voicePeaks[ch] || 0) * 125))}%`;
          }
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
  }

  globalScope.SID64_MIXER = { MixerView };
})(typeof globalThis !== 'undefined' ? globalThis : window);
