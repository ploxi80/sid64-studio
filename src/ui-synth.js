/**
 * SID64 Studio — MOS 6581 / 8580 SID Instrument Synthesizer Designer
 * Controls waveforms, combined waveforms, ring/sync, PWM, hardware ADSR canvas,
 * multimode filter, vibrato, 50Hz arpeggiator, and frame-by-frame wavetable macros!
 */
(function (globalScope) {
  'use strict';

  const WF_TRI = 0x10;
  const WF_SAW = 0x20;
  const WF_PUL = 0x40;
  const WF_NOI = 0x80;

  class SynthEditorView {
    constructor(app) {
      this.app = app;
      this._bindControls();
    }

    getInst() {
      return this.app.getSelectedInstrument();
    }

    _mutate(fn) {
      const inst = this.getInst();
      if (!inst) return;
      fn(inst);
      this.app.audio.updateInstruments(this.app.song.instruments);
      this.app.renderInstrumentList();
      this.app.saveAutoDraft();
      this.drawAdsr();
    }

    _bindControls() {
      // Name & Category
      document.getElementById('synth-inst-name').addEventListener('input', (e) => {
        this._mutate((ins) => { ins.name = e.target.value; });
      });
      document.getElementById('synth-inst-cat').addEventListener('change', (e) => {
        this._mutate((ins) => { ins.category = e.target.value; });
      });

      // Audition button
      const testBtn = document.getElementById('btn-synth-test');
      testBtn.addEventListener('pointerdown', () => this.app.auditionNote(60, this.app.selectedInstId));
      testBtn.addEventListener('pointerup', () => this.app.releaseAudition());
      testBtn.addEventListener('pointerleave', () => this.app.releaseAudition());

      // Reset to clean pulse lead
      document.getElementById('btn-synth-reset').addEventListener('click', () => {
        const inst = this.getInst();
        if (!inst) return;
        this.app.pushUndo();
        const fresh = globalScope.SID64_PRESETS.makeInst(inst.id, {
          name: inst.name,
          category: inst.category,
          color: inst.color
        });
        Object.assign(inst, fresh);
        this.app.audio.updateInstruments(this.app.song.instruments);
        this.render();
        this.app.showToast('Instrument zurückgesetzt');
      });

      // Waveform bitflags (multi-select for authentic SID combined waveforms!)
      document.querySelectorAll('.wf-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const bit = Number(btn.dataset.wf);
          this._mutate((ins) => {
            const next = ins.waveform ^ bit;
            ins.waveform = next === 0 ? bit : next;
          });
          this.render();
        });
      });

      // Toggles
      const bindToggle = (id, prop) => {
        document.getElementById(id).addEventListener('change', (e) => {
          this._mutate((ins) => { ins[prop] = e.target.checked; });
        });
      };
      bindToggle('synth-ring', 'ringMod');
      bindToggle('synth-sync', 'hardSync');
      bindToggle('synth-hardrestart', 'hardRestart');
      bindToggle('synth-flt-on', 'filterEnabled');
      bindToggle('synth-flt-lp', 'filterLP');
      bindToggle('synth-flt-bp', 'filterBP');
      bindToggle('synth-flt-hp', 'filterHP');
      bindToggle('synth-arp-on', 'arpEnabled');

      // Sliders
      const bindSlider = (id, valId, prop, fmt, parse) => {
        document.getElementById(id).addEventListener('input', (e) => {
          const v = parse ? parse(e.target.value) : Number(e.target.value);
          this._mutate((ins) => { ins[prop] = v; });
          document.getElementById(valId).textContent = fmt ? fmt(v) : String(v);
        });
      };

      const atkFmt = (v) => `${v} (${Math.round(globalScope.SID64_DSP.ATTACK_TIMES[v] * 1000)}ms)`;
      const drFmt = (v) => `${v} (${Math.round(globalScope.SID64_DSP.DECAY_RELEASE_TIMES[v] * 1000)}ms)`;

      bindSlider('synth-pw', 'val-pw', 'pw');
      bindSlider('synth-pwm-spd', 'val-pwm-spd', 'pwmSpeed', (v) => v.toFixed(1));
      bindSlider('synth-pwm-dep', 'val-pwm-dep', 'pwmDepth');
      bindSlider('synth-detune', 'val-detune', 'detune', (v) => `${v} ct`);

      bindSlider('synth-atk', 'val-atk', 'attack', atkFmt);
      bindSlider('synth-dec', 'val-dec', 'decay', drFmt);
      bindSlider('synth-sus', 'val-sus', 'sustain');
      bindSlider('synth-rel', 'val-rel', 'release', drFmt);

      bindSlider('synth-flt-cut', 'val-flt-cut', 'filterCutoff');
      bindSlider('synth-flt-res', 'val-flt-res', 'filterRes');
      bindSlider('synth-flt-env', 'val-flt-env', 'filterEnv');
      bindSlider('synth-flt-swp', 'val-flt-swp', 'filterSweep');

      bindSlider('synth-vib-spd', 'val-vib-spd', 'vibSpeed', (v) => v.toFixed(2));
      bindSlider('synth-vib-dep', 'val-vib-dep', 'vibDepth', (v) => v.toFixed(2));
      bindSlider('synth-vib-dly', 'val-vib-dly', 'vibDelay');
      bindSlider('synth-arp-spd', 'val-arp-spd', 'arpSpeed');

      // Arp steps string
      document.getElementById('synth-arp-steps').addEventListener('input', (e) => {
        const nums = e.target.value
          .split(/[,\s]+/)
          .map((s) => parseInt(s, 10))
          .filter((n) => !isNaN(n));
        if (nums.length > 0) {
          this._mutate((ins) => { ins.arpSteps = nums; });
        }
      });

      document.querySelectorAll('.arp-preset').forEach((btn) => {
        btn.addEventListener('click', () => {
          const str = btn.dataset.arp;
          const nums = str.split(',').map(Number);
          this._mutate((ins) => {
            ins.arpEnabled = true;
            ins.arpSteps = nums;
          });
          this.render();
        });
      });

      // Add Wavetable Macro Frame
      document.getElementById('btn-macro-add').addEventListener('click', () => {
        this._mutate((ins) => {
          if (!ins.macro) ins.macro = [];
          ins.macro.push({ wf: ins.waveform || WF_PUL, semi: 0 });
        });
        this.renderMacroList();
      });
    }

    render() {
      const ins = this.getInst();
      if (!ins) return;

      document.getElementById('synth-inst-name').value = ins.name;
      document.getElementById('synth-inst-cat').value = ins.category || 'Lead';

      document.querySelectorAll('.wf-btn').forEach((btn) => {
        const bit = Number(btn.dataset.wf);
        btn.classList.toggle('active', !!(ins.waveform & bit));
      });

      document.getElementById('synth-ring').checked = !!ins.ringMod;
      document.getElementById('synth-sync').checked = !!ins.hardSync;
      document.getElementById('synth-hardrestart').checked = !!ins.hardRestart;

      document.getElementById('synth-pw').value = ins.pw;
      document.getElementById('val-pw').textContent = String(ins.pw);
      document.getElementById('synth-pwm-spd').value = ins.pwmSpeed;
      document.getElementById('val-pwm-spd').textContent = Number(ins.pwmSpeed).toFixed(1);
      document.getElementById('synth-pwm-dep').value = ins.pwmDepth;
      document.getElementById('val-pwm-dep').textContent = String(ins.pwmDepth);
      document.getElementById('synth-detune').value = ins.detune || 0;
      document.getElementById('val-detune').textContent = `${ins.detune || 0} ct`;

      document.getElementById('synth-atk').value = ins.attack;
      document.getElementById('val-atk').textContent = `${ins.attack} (${Math.round(globalScope.SID64_DSP.ATTACK_TIMES[ins.attack] * 1000)}ms)`;
      document.getElementById('synth-dec').value = ins.decay;
      document.getElementById('val-dec').textContent = `${ins.decay} (${Math.round(globalScope.SID64_DSP.DECAY_RELEASE_TIMES[ins.decay] * 1000)}ms)`;
      document.getElementById('synth-sus').value = ins.sustain;
      document.getElementById('val-sus').textContent = String(ins.sustain);
      document.getElementById('synth-rel').value = ins.release;
      document.getElementById('val-rel').textContent = `${ins.release} (${Math.round(globalScope.SID64_DSP.DECAY_RELEASE_TIMES[ins.release] * 1000)}ms)`;

      document.getElementById('synth-flt-on').checked = !!ins.filterEnabled;
      document.getElementById('synth-flt-lp').checked = ins.filterLP !== false;
      document.getElementById('synth-flt-bp').checked = !!ins.filterBP;
      document.getElementById('synth-flt-hp').checked = !!ins.filterHP;
      document.getElementById('synth-flt-cut').value = ins.filterCutoff;
      document.getElementById('val-flt-cut').textContent = String(ins.filterCutoff);
      document.getElementById('synth-flt-res').value = ins.filterRes;
      document.getElementById('val-flt-res').textContent = String(ins.filterRes);
      document.getElementById('synth-flt-env').value = ins.filterEnv || 0;
      document.getElementById('val-flt-env').textContent = String(ins.filterEnv || 0);
      document.getElementById('synth-flt-swp').value = ins.filterSweep || 0;
      document.getElementById('val-flt-swp').textContent = String(ins.filterSweep || 0);

      document.getElementById('synth-vib-spd').value = ins.vibSpeed || 0;
      document.getElementById('val-vib-spd').textContent = Number(ins.vibSpeed || 0).toFixed(2);
      document.getElementById('synth-vib-dep').value = ins.vibDepth || 0;
      document.getElementById('val-vib-dep').textContent = Number(ins.vibDepth || 0).toFixed(2);
      document.getElementById('synth-vib-dly').value = ins.vibDelay != null ? ins.vibDelay : 8;
      document.getElementById('val-vib-dly').textContent = String(ins.vibDelay != null ? ins.vibDelay : 8);

      document.getElementById('synth-arp-on').checked = !!ins.arpEnabled;
      document.getElementById('synth-arp-steps').value = (ins.arpSteps || [0, 4, 7]).join(', ');
      document.getElementById('synth-arp-spd').value = ins.arpSpeed || 1;
      document.getElementById('val-arp-spd').textContent = String(ins.arpSpeed || 1);

      this.drawAdsr();
      this.renderMacroList();
    }

    drawAdsr() {
      const ins = this.getInst();
      const canvas = document.getElementById('canvas-adsr');
      if (!canvas || !ins) return;
      const ctx = canvas.getContext('2d');
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cw = canvas.clientWidth || 320;
      const ch = canvas.clientHeight || 104;
      canvas.width = Math.round(cw * dpr);
      canvas.height = Math.round(ch * dpr);

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.fillStyle = '#0a0e24';
      ctx.fillRect(0, 0, cw, ch);

      // Subtle grid
      ctx.strokeStyle = '#1b2452';
      ctx.lineWidth = 1;
      for (let i = 1; i < 4; i++) {
        const y = (ch / 4) * i;
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(cw, y); ctx.stroke();
      }

      const pad = 10;
      const plotW = cw - pad * 2;
      const plotH = ch - pad * 2;

      const aW = (ins.attack / 15) * (plotW * 0.25) + 4;
      const dW = (ins.decay / 15) * (plotW * 0.28) + 6;
      const sW = plotW * 0.22;
      const rW = (ins.release / 15) * (plotW * 0.25) + 6;
      const susY = pad + (1 - ins.sustain / 15) * plotH;

      const x0 = pad;
      const x1 = x0 + aW;
      const x2 = x1 + dW;
      const x3 = x2 + sW;
      const x4 = Math.min(cw - pad, x3 + rW);

      // Fill under curve
      const grad = ctx.createLinearGradient(0, pad, 0, ch - pad);
      grad.addColorStop(0, 'rgba(104, 232, 248, 0.35)');
      grad.addColorStop(1, 'rgba(104, 232, 248, 0.02)');

      ctx.beginPath();
      ctx.moveTo(x0, ch - pad);
      ctx.lineTo(x1, pad);
      ctx.quadraticCurveTo(x1 + dW * 0.35, susY, x2, susY);
      ctx.lineTo(x3, susY);
      ctx.quadraticCurveTo(x3 + (x4 - x3) * 0.35, ch - pad, x4, ch - pad);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      // Glowing stroke
      ctx.beginPath();
      ctx.moveTo(x0, ch - pad);
      ctx.lineTo(x1, pad);
      ctx.quadraticCurveTo(x1 + dW * 0.35, susY, x2, susY);
      ctx.lineTo(x3, susY);
      ctx.quadraticCurveTo(x3 + (x4 - x3) * 0.35, ch - pad, x4, ch - pad);
      ctx.strokeStyle = '#68e8f8';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Key points
      ctx.fillStyle = '#f6d365';
      [[x1, pad], [x2, susY], [x3, susY]].forEach(([px, py]) => {
        ctx.beginPath(); ctx.arc(px, py, 3.5, 0, Math.PI * 2); ctx.fill();
      });

      ctx.restore();
    }

    renderMacroList() {
      const ins = this.getInst();
      const box = document.getElementById('synth-macro-list');
      if (!box || !ins) return;
      const macro = ins.macro || [];

      if (macro.length === 0) {
        box.innerHTML = '<div style="color:#6c79a8;font-size:11px;padding:6px;">Keine Frame-Macros (Standard-Oszillator aktiv). Klicke „+ Frame“ für C64 Drums oder Attack-Effekte.</div>';
        return;
      }

      const wfOpts = [
        [WF_TRI, 'TRI'],
        [WF_SAW, 'SAW'],
        [WF_PUL, 'PULSE'],
        [WF_NOI, 'NOISE'],
        [WF_SAW | WF_PUL, 'SAW+PUL'],
        [WF_TRI | WF_PUL, 'TRI+PUL']
      ];

      box.innerHTML = '';
      macro.forEach((step, idx) => {
        const row = document.createElement('div');
        row.className = 'macro-row';
        const isAbs = step.abs != null;
        const val = isAbs ? step.abs : (step.semi || 0);

        row.innerHTML = `
          <span style="color:#68e8f8">F${idx}</span>
          <select class="c64-select compact m-wf">
            ${wfOpts.map(([v, lbl]) => `<option value="${v}" ${step.wf === v ? 'selected' : ''}>${lbl}</option>`).join('')}
          </select>
          <select class="c64-select compact m-mode">
            <option value="semi" ${!isAbs ? 'selected' : ''}>Rel ±</option>
            <option value="abs" ${isAbs ? 'selected' : ''}>Abs MIDI</option>
          </select>
          <input type="number" class="c64-input mono m-val" value="${val}" style="padding:2px 4px;width:62px;" />
          <button class="btn-xs danger m-del" title="Frame entfernen">✕</button>
        `;

        row.querySelector('.m-wf').addEventListener('change', (e) => {
          this._mutate((i) => { i.macro[idx].wf = Number(e.target.value); });
        });
        row.querySelector('.m-mode').addEventListener('change', (e) => {
          this._mutate((i) => {
            const curVal = Number(row.querySelector('.m-val').value) || 0;
            if (e.target.value === 'abs') {
              delete i.macro[idx].semi;
              i.macro[idx].abs = Math.max(20, Math.min(108, curVal || 48));
            } else {
              delete i.macro[idx].abs;
              i.macro[idx].semi = Math.max(-36, Math.min(36, curVal));
            }
          });
          this.renderMacroList();
        });
        row.querySelector('.m-val').addEventListener('input', (e) => {
          const n = Number(e.target.value) || 0;
          this._mutate((i) => {
            if (i.macro[idx].abs != null) i.macro[idx].abs = n;
            else i.macro[idx].semi = n;
          });
        });
        row.querySelector('.m-del').addEventListener('click', () => {
          this._mutate((i) => { i.macro.splice(idx, 1); });
          this.renderMacroList();
        });

        box.appendChild(row);
      });
    }
  }

  globalScope.SID64_SYNTH = { SynthEditorView };
})(typeof globalThis !== 'undefined' ? globalThis : window);
