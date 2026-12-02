/* SID64 Studio HD — Generated Bundle (Do not edit directly; edit src/*.js and run node build.mjs) */

/* ==================== src/auth-splash.js ==================== */
/**
 * SID64 Studio HD — C64 Boot Password Splashscreen & Privacy Modal Controller
 * Verifies access via salted SHA-256 hash (no plaintext password in code).
 * Pure-JS SHA-256 ensures identical operation over HTTPS (GitHub Pages),
 * http://localhost, and offline file:// origins.
 */
(function (globalScope) {
  'use strict';

  const AUTH_SALT = 'SID64_HD_SALT_v1::';
  const EXPECTED_HASH = 'f19ec7265f45f99d6cc5642d24105fac14804e6e2a40d74b0ecb4fdb69d4568f';
  const SESSION_KEY = 'sid64_auth_session_v1';
  const REMEMBER_KEY = 'sid64_auth_remember_v1';

  // Standard FIPS 180-4 SHA-256 (UTF-8 input -> lowercase hex digest)
  function sha256(str) {
    const K = [
      0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
      0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
      0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
      0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
      0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
      0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
      0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
    ];

    const bytes = [];
    for (let i = 0; i < str.length; i++) {
      let c = str.charCodeAt(i);
      if (c < 0x80) bytes.push(c);
      else if (c < 0x800) bytes.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
      else bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
    }

    const bitLen = bytes.length * 8;
    bytes.push(0x80);
    while ((bytes.length % 64) !== 56) bytes.push(0);
    for (let i = 7; i >= 0; i--) {
      bytes.push(i >= 4 ? 0 : (bitLen >>> (i * 8)) & 0xff);
    }

    let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
    let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;

    const W = new Int32Array(64);
    const rotr = (x, n) => (x >>> n) | (x << (32 - n));

    for (let offset = 0; offset < bytes.length; offset += 64) {
      for (let i = 0; i < 16; i++) {
        W[i] = (bytes[offset + i * 4] << 24) |
               (bytes[offset + i * 4 + 1] << 16) |
               (bytes[offset + i * 4 + 2] << 8) |
               (bytes[offset + i * 4 + 3]);
      }
      for (let i = 16; i < 64; i++) {
        const s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3);
        const s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
        W[i] = (W[i - 16] + s0 + W[i - 7] + s1) | 0;
      }

      let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
      for (let i = 0; i < 64; i++) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = (e & f) ^ ((~e) & g);
        const temp1 = (h + S1 + ch + K[i] + W[i]) | 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const temp2 = (S0 + maj) | 0;

        h = g; g = f; f = e; e = (d + temp1) | 0;
        d = c; c = b; b = a; a = (temp1 + temp2) | 0;
      }

      h0 = (h0 + a) | 0; h1 = (h1 + b) | 0; h2 = (h2 + c) | 0; h3 = (h3 + d) | 0;
      h4 = (h4 + e) | 0; h5 = (h5 + f) | 0; h6 = (h6 + g) | 0; h7 = (h7 + h) | 0;
    }

    return [h0, h1, h2, h3, h4, h5, h6, h7]
      .map((v) => (v >>> 0).toString(16).padStart(8, '0'))
      .join('');
  }

  function verifyPassword(input) {
    const clean = String(input || '').trim();
    return sha256(AUTH_SALT + clean) === EXPECTED_HASH;
  }

  function hasValidStoredAuth() {
    try {
      if (sessionStorage.getItem(SESSION_KEY) === EXPECTED_HASH) return true;
      if (localStorage.getItem(REMEMBER_KEY) === EXPECTED_HASH) return true;
    } catch (_) {}
    return false;
  }

  let locked = !hasValidStoredAuth();

  function openPrivacyModal() {
    const modal = document.getElementById('modal-privacy');
    if (modal) modal.classList.remove('hidden');
  }

  function unlockApp(remember) {
    locked = false;
    try {
      sessionStorage.setItem(SESSION_KEY, EXPECTED_HASH);
      if (remember) localStorage.setItem(REMEMBER_KEY, EXPECTED_HASH);
      else localStorage.removeItem(REMEMBER_KEY);
    } catch (_) {}

    const overlay = document.getElementById('splash-overlay');
    if (overlay) {
      overlay.classList.add('unlocking');
      setTimeout(() => {
        overlay.classList.add('hidden');
        overlay.classList.remove('unlocking');
      }, 280);
    }
  }

  function lockApp() {
    locked = true;
    try {
      sessionStorage.removeItem(SESSION_KEY);
      localStorage.removeItem(REMEMBER_KEY);
    } catch (_) {}
    if (globalScope.sid64App && globalScope.sid64App.isPlaying) {
      globalScope.sid64App.stop();
    }
    const overlay = document.getElementById('splash-overlay');
    const inp = document.getElementById('splash-password');
    const err = document.getElementById('splash-error');
    if (err) err.textContent = '';
    if (inp) inp.value = '';
    if (overlay) overlay.classList.remove('hidden');
    if (inp) setTimeout(() => inp.focus(), 60);
  }

  function initSplash() {
    const overlay = document.getElementById('splash-overlay');
    const form = document.getElementById('splash-form');
    const inp = document.getElementById('splash-password');
    const rememberChk = document.getElementById('splash-remember');
    const err = document.getElementById('splash-error');
    const card = document.getElementById('splash-card');

    if (!overlay) return;

    if (!locked) {
      overlay.classList.add('hidden');
    } else {
      overlay.classList.remove('hidden');
      if (inp) setTimeout(() => inp.focus(), 80);
    }

    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        if (verifyPassword(inp.value)) {
          if (err) err.textContent = '';
          unlockApp(rememberChk && rememberChk.checked);
        } else {
          if (err) err.textContent = '?ACCESS DENIED  ERROR — FALSCHES PASSWORT';
          if (card) {
            card.classList.remove('shake');
            void card.offsetWidth;
            card.classList.add('shake');
          }
          if (inp) {
            inp.value = '';
            inp.focus();
          }
        }
      });
    }

    // Privacy buttons (both on splash screen and inside app footer)
    document.querySelectorAll('[data-open-privacy]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        openPrivacyModal();
      });
    });

    // Lock button in footer
    const lockBtn = document.getElementById('btn-lock-app');
    if (lockBtn) {
      lockBtn.addEventListener('click', () => lockApp());
    }
  }

  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    window.addEventListener('DOMContentLoaded', initSplash);
  }

  globalScope.SID64_AUTH = {
    sha256,
    verifyPassword,
    isLocked: () => locked,
    unlockApp,
    lockApp,
    openPrivacyModal
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);


/* ==================== src/sid-dsp.js ==================== */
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


/* ==================== src/audio-engine.js ==================== */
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


/* ==================== src/presets.js ==================== */
/**
 * SID64 Studio — Iconic C64 SID Game Sound & Drum Kit Library (70 Presets)
 * Hand-crafted MOS 6581 / 8580 sounds inspired by legendary C64 games:
 * Commando, Turrican, Giana Sisters, Monty on the Run, Last Ninja, Bubble Bobble,
 * OutRun, Ocean Loader, Wizball, Delta, Sanxion, Boulder Dash, Maniac Mansion,
 * Zak McKracken, R-Type, International Karate, plus 4 complete C64 Drum Kits!
 */
(function (globalScope) {
  'use strict';

  const WF_TRI = 0x10;
  const WF_SAW = 0x20;
  const WF_PUL = 0x40;
  const WF_NOI = 0x80;

  function makeInst(id, overrides) {
    return Object.assign({
      id,
      name: 'SID Instrument',
      category: 'Lead',
      color: '#68e8f8',
      waveform: WF_PUL,
      ringMod: false,
      hardSync: false,
      hardRestart: false,
      pw: 2048,
      pwmSpeed: 0,
      pwmDepth: 0,
      attack: 0,
      decay: 5,
      sustain: 10,
      release: 4,
      filterEnabled: false,
      filterLP: true,
      filterBP: false,
      filterHP: false,
      filterCutoff: 1200,
      filterRes: 4,
      filterEnv: 0,
      filterSweep: 0,
      arpEnabled: false,
      arpSpeed: 1,
      arpSteps: [0, 4, 7],
      vibSpeed: 0,
      vibDepth: 0,
      vibDelay: 8,
      detune: 0,
      macro: [],
      macroLoop: -1
    }, overrides);
  }

  const PRESET_BANK = [
    // ================= BASSES (Classic & Game Basses) =================
    makeInst(1, {
      name: 'Hubbard PWM Bass',
      category: 'Bass',
      color: '#68e8f8',
      waveform: WF_PUL,
      hardRestart: true,
      pw: 1400,
      pwmSpeed: 2.2,
      pwmDepth: 750,
      attack: 0,
      decay: 6,
      sustain: 5,
      release: 3,
      filterEnabled: true,
      filterLP: true,
      filterCutoff: 580,
      filterRes: 6,
      filterEnv: 760,
      macro: [
        { wf: WF_SAW | WF_PUL, semi: 12 },
        { wf: WF_PUL, semi: 0 }
      ]
    }),
    makeInst(2, {
      name: '6581 Acid Reso Bass',
      category: 'Bass',
      color: '#52d6e8',
      waveform: WF_SAW,
      hardRestart: true,
      attack: 0,
      decay: 7,
      sustain: 3,
      release: 3,
      filterEnabled: true,
      filterLP: true,
      filterCutoff: 340,
      filterRes: 11,
      filterEnv: 950,
      filterSweep: -14
    }),
    makeInst(3, {
      name: 'Slap Octave Bass',
      category: 'Bass',
      color: '#4fc3f7',
      waveform: WF_PUL,
      hardRestart: true,
      pw: 980,
      pwmSpeed: 3.4,
      pwmDepth: 480,
      attack: 0,
      decay: 5,
      sustain: 4,
      release: 2,
      filterEnabled: true,
      filterLP: true,
      filterCutoff: 780,
      filterRes: 5,
      filterEnv: 600,
      arpEnabled: true,
      arpSpeed: 2,
      arpSteps: [0, 0, 12, 0]
    }),
    makeInst(4, {
      name: 'Funky C64 Saw Bass',
      category: 'Bass',
      color: '#38bdf8',
      waveform: WF_SAW,
      hardRestart: true,
      attack: 0,
      decay: 5,
      sustain: 7,
      release: 2,
      filterEnabled: true,
      filterLP: true,
      filterCutoff: 640,
      filterRes: 7,
      filterEnv: 580
    }),
    makeInst(5, {
      name: 'Deep Triangle Sub',
      category: 'Bass',
      color: '#818cf8',
      waveform: WF_TRI,
      attack: 0,
      decay: 7,
      sustain: 11,
      release: 4,
      filterEnabled: false
    }),
    makeInst(6, {
      name: 'Laser Punch Bass',
      category: 'Bass',
      color: '#22d3ee',
      waveform: WF_PUL,
      hardRestart: true,
      pw: 1850,
      attack: 0,
      decay: 6,
      sustain: 4,
      release: 2,
      filterEnabled: true,
      filterLP: true,
      filterCutoff: 900,
      filterRes: 4,
      macro: [
        { wf: WF_SAW, semi: 24 },
        { wf: WF_SAW, semi: 12 },
        { wf: WF_PUL, semi: 0 }
      ]
    }),

    // ================= LEADS (Classic Core) =================
    makeInst(7, {
      name: 'Classic C64 Pulse Lead',
      category: 'Lead',
      color: '#f6d365',
      waveform: WF_PUL,
      pw: 1950,
      pwmSpeed: 1.6,
      pwmDepth: 950,
      attack: 0,
      decay: 6,
      sustain: 11,
      release: 5,
      vibSpeed: 0.42,
      vibDepth: 0.22,
      vibDelay: 10
    }),
    makeInst(8, {
      name: 'Hülsbeck Power Lead',
      category: 'Lead',
      color: '#fbbf24',
      waveform: WF_PUL,
      pw: 1200,
      pwmSpeed: 2.8,
      pwmDepth: 1100,
      attack: 0,
      decay: 7,
      sustain: 12,
      release: 5,
      filterEnabled: true,
      filterLP: true,
      filterCutoff: 1350,
      filterRes: 5,
      filterEnv: 420,
      vibSpeed: 0.48,
      vibDepth: 0.26,
      vibDelay: 8,
      macro: [
        { wf: WF_NOI, semi: 12 },
        { wf: WF_PUL, semi: 0 }
      ]
    }),
    makeInst(9, {
      name: 'Galway Hard-Sync Lead',
      category: 'Lead',
      color: '#f59e0b',
      waveform: WF_SAW | WF_PUL,
      hardSync: true,
      pw: 1600,
      pwmSpeed: 2.0,
      pwmDepth: 700,
      attack: 0,
      decay: 8,
      sustain: 10,
      release: 5,
      vibSpeed: 0.36,
      vibDepth: 0.28,
      vibDelay: 6
    }),
    makeInst(10, {
      name: 'Vibrato Saw Hero',
      category: 'Lead',
      color: '#facc15',
      waveform: WF_SAW,
      attack: 1,
      decay: 6,
      sustain: 11,
      release: 5,
      filterEnabled: true,
      filterLP: true,
      filterCutoff: 1150,
      filterRes: 6,
      filterEnv: 500,
      vibSpeed: 0.44,
      vibDepth: 0.3,
      vibDelay: 7
    }),
    makeInst(11, {
      name: '8580 Clean Square',
      category: 'Lead',
      color: '#fde047',
      waveform: WF_PUL,
      pw: 2048,
      attack: 0,
      decay: 5,
      sustain: 10,
      release: 4,
      vibSpeed: 0.35,
      vibDepth: 0.14,
      vibDelay: 12
    }),
    makeInst(12, {
      name: 'Ninja Flute Triangle',
      category: 'Lead',
      color: '#a3e635',
      waveform: WF_TRI,
      attack: 2,
      decay: 6,
      sustain: 12,
      release: 6,
      vibSpeed: 0.38,
      vibDepth: 0.25,
      vibDelay: 8
    }),
    makeInst(13, {
      name: 'Combined Nasal SID',
      category: 'Lead',
      color: '#fb923c',
      waveform: WF_TRI | WF_PUL,
      pw: 1700,
      pwmSpeed: 1.4,
      pwmDepth: 650,
      attack: 0,
      decay: 7,
      sustain: 9,
      release: 5,
      vibSpeed: 0.4,
      vibDepth: 0.18,
      vibDelay: 9
    }),

    // ================= ARPS & CHORDS (Classic Core) =================
    makeInst(14, {
      name: '50Hz Minor Arp',
      category: 'Arp',
      color: '#c084fc',
      waveform: WF_PUL,
      pw: 1500,
      pwmSpeed: 1.8,
      pwmDepth: 650,
      attack: 0,
      decay: 7,
      sustain: 7,
      release: 4,
      arpEnabled: true,
      arpSpeed: 1,
      arpSteps: [0, 3, 7]
    }),
    makeInst(15, {
      name: '50Hz Major Arp',
      category: 'Arp',
      color: '#a855f7',
      waveform: WF_PUL,
      pw: 1450,
      pwmSpeed: 1.8,
      pwmDepth: 650,
      attack: 0,
      decay: 7,
      sustain: 7,
      release: 4,
      arpEnabled: true,
      arpSpeed: 1,
      arpSteps: [0, 4, 7]
    }),
    makeInst(16, {
      name: 'Power 5th Octave Arp',
      category: 'Arp',
      color: '#d946ef',
      waveform: WF_PUL,
      pw: 1100,
      pwmSpeed: 2.5,
      pwmDepth: 850,
      attack: 0,
      decay: 6,
      sustain: 8,
      release: 3,
      arpEnabled: true,
      arpSpeed: 1,
      arpSteps: [0, 7, 12]
    }),
    makeInst(17, {
      name: 'Dreamy PWM Strings',
      category: 'Arp',
      color: '#e879f9',
      waveform: WF_PUL,
      pw: 2048,
      pwmSpeed: 0.85,
      pwmDepth: 1250,
      attack: 5,
      decay: 7,
      sustain: 11,
      release: 7,
      filterEnabled: true,
      filterLP: true,
      filterCutoff: 1050,
      filterRes: 3,
      filterEnv: 350
    }),
    makeInst(18, {
      name: 'Cracktro Sus4 Arp',
      category: 'Arp',
      color: '#8b5cf6',
      waveform: WF_SAW,
      attack: 0,
      decay: 6,
      sustain: 8,
      release: 3,
      filterEnabled: true,
      filterLP: true,
      filterCutoff: 1380,
      filterRes: 5,
      arpEnabled: true,
      arpSpeed: 1,
      arpSteps: [0, 5, 7, 12]
    }),

    // ================= DRUM KIT 1: CLASSIC 6581 ACTION KIT =================
    makeInst(19, {
      name: '[Classic] SID Punch Kick',
      category: 'Drums',
      color: '#ff6b8b',
      waveform: WF_TRI,
      hardRestart: true,
      attack: 0,
      decay: 5,
      sustain: 0,
      release: 3,
      macro: [
        { wf: WF_NOI, abs: 64 },
        { wf: WF_TRI, abs: 48 },
        { wf: WF_TRI, abs: 38 },
        { wf: WF_TRI, abs: 31 },
        { wf: WF_TRI, abs: 26 },
        { wf: WF_TRI, abs: 23, gate: false }
      ]
    }),
    makeInst(20, {
      name: '[Classic] SID Crisp Snare',
      category: 'Drums',
      color: '#fb7185',
      waveform: WF_NOI,
      hardRestart: true,
      attack: 0,
      decay: 6,
      sustain: 0,
      release: 4,
      filterEnabled: true,
      filterLP: false,
      filterBP: true,
      filterHP: true,
      filterCutoff: 1250,
      filterRes: 3,
      macro: [
        { wf: WF_NOI, abs: 86 },
        { wf: WF_TRI, abs: 54 },
        { wf: WF_NOI, abs: 82 },
        { wf: WF_NOI, abs: 76 },
        { wf: WF_NOI, abs: 72 },
        { wf: WF_NOI, abs: 68, gate: false }
      ]
    }),
    makeInst(21, {
      name: '[Classic] SID Closed Hi-Hat',
      category: 'Drums',
      color: '#fda4af',
      waveform: WF_NOI,
      hardRestart: true,
      attack: 0,
      decay: 2,
      sustain: 0,
      release: 2,
      filterEnabled: true,
      filterLP: false,
      filterHP: true,
      filterCutoff: 1550,
      filterRes: 2,
      macro: [
        { wf: WF_NOI, abs: 102 },
        { wf: WF_NOI, abs: 98, gate: false }
      ]
    }),
    makeInst(22, {
      name: '[Classic] SID Open Hi-Hat',
      category: 'Drums',
      color: '#f43f5e',
      waveform: WF_NOI,
      hardRestart: true,
      attack: 0,
      decay: 6,
      sustain: 0,
      release: 4,
      filterEnabled: true,
      filterLP: false,
      filterHP: true,
      filterCutoff: 1450,
      filterRes: 3,
      macro: [
        { wf: WF_NOI, abs: 104 },
        { wf: WF_NOI, abs: 99 },
        { wf: WF_NOI, abs: 96 }
      ]
    }),
    makeInst(23, {
      name: '[Classic] SID Laser Tom',
      category: 'Drums',
      color: '#ff4d6d',
      waveform: WF_TRI,
      hardRestart: true,
      attack: 0,
      decay: 6,
      sustain: 0,
      release: 3,
      macro: [
        { wf: WF_NOI, semi: 14 },
        { wf: WF_TRI, semi: 10 },
        { wf: WF_TRI, semi: 5 },
        { wf: WF_TRI, semi: 0 },
        { wf: WF_TRI, semi: -5 },
        { wf: WF_TRI, semi: -10, gate: false }
      ]
    }),

    // ================= RETRO FX (Classic Core) =================
    makeInst(24, {
      name: 'RingMod Sci-Fi Bell',
      category: 'FX',
      color: '#7ae582',
      waveform: WF_TRI,
      ringMod: true,
      attack: 0,
      decay: 8,
      sustain: 2,
      release: 7,
      vibSpeed: 0.3,
      vibDepth: 0.1
    }),
    makeInst(25, {
      name: 'C64 Arcade Coin',
      category: 'FX',
      color: '#4ade80',
      waveform: WF_PUL,
      pw: 2048,
      attack: 0,
      decay: 6,
      sustain: 0,
      release: 4,
      macro: [
        { wf: WF_PUL, semi: 0 },
        { wf: WF_PUL, semi: 0 },
        { wf: WF_PUL, semi: 5 },
        { wf: WF_PUL, semi: 5 },
        { wf: WF_PUL, semi: 5 }
      ]
    }),
    makeInst(26, {
      name: 'LFSR Explosion FX',
      category: 'FX',
      color: '#34d399',
      waveform: WF_NOI,
      hardRestart: true,
      attack: 0,
      decay: 10,
      sustain: 0,
      release: 8,
      filterEnabled: true,
      filterLP: true,
      filterCutoff: 950,
      filterRes: 6,
      filterSweep: -18,
      macro: [
        { wf: WF_NOI, abs: 60 },
        { wf: WF_NOI, abs: 50 },
        { wf: WF_NOI, abs: 42 },
        { wf: WF_NOI, abs: 36 },
        { wf: WF_NOI, abs: 30 }
      ]
    }),

    // =========================================================================
    // LEGENDARY C64 GAME SOUNDS EXPANSION (IDs 27–70)
    // =========================================================================

    // ================= ICONIC GAME BASSES =================
    makeInst(27, {
      name: 'Commando Gallop Bass',
      category: 'Bass',
      color: '#38bdf8',
      waveform: WF_PUL,
      hardRestart: true,
      pw: 1024,
      pwmSpeed: 3.1,
      pwmDepth: 520,
      attack: 0,
      decay: 5,
      sustain: 4,
      release: 2,
      filterEnabled: true,
      filterLP: true,
      filterCutoff: 680,
      filterRes: 8,
      filterEnv: 640,
      macro: [
        { wf: WF_SAW, semi: 12 },
        { wf: WF_PUL, semi: 0 }
      ]
    }),
    makeInst(28, {
      name: 'Monty on the Run Bass',
      category: 'Bass',
      color: '#0ea5e9',
      waveform: WF_PUL,
      hardRestart: true,
      pw: 1550,
      pwmSpeed: 2.6,
      pwmDepth: 880,
      attack: 0,
      decay: 6,
      sustain: 6,
      release: 2,
      filterEnabled: true,
      filterLP: true,
      filterCutoff: 520,
      filterRes: 7,
      filterEnv: 720,
      macro: [
        { wf: WF_PUL, semi: 12, pw: 600 },
        { wf: WF_PUL, semi: 0, pw: 1550 }
      ]
    }),
    makeInst(29, {
      name: 'Turrican Turbo Bass',
      category: 'Bass',
      color: '#06b6d4',
      waveform: WF_SAW | WF_PUL,
      hardRestart: true,
      pw: 1280,
      pwmSpeed: 2.0,
      pwmDepth: 620,
      attack: 0,
      decay: 6,
      sustain: 6,
      release: 3,
      filterEnabled: true,
      filterLP: true,
      filterCutoff: 460,
      filterRes: 9,
      filterEnv: 880,
      filterSweep: -10
    }),
    makeInst(30, {
      name: 'Giana Sisters Bounce Bass',
      category: 'Bass',
      color: '#67e8f9',
      waveform: WF_PUL,
      hardRestart: true,
      pw: 1850,
      attack: 0,
      decay: 4,
      sustain: 3,
      release: 2,
      filterEnabled: true,
      filterLP: true,
      filterCutoff: 1120,
      filterRes: 3,
      filterEnv: 420
    }),
    makeInst(31, {
      name: 'OutRun Arcade Saw Bass',
      category: 'Bass',
      color: '#2dd4bf',
      waveform: WF_SAW,
      hardRestart: true,
      attack: 0,
      decay: 6,
      sustain: 8,
      release: 3,
      filterEnabled: true,
      filterLP: true,
      filterCutoff: 620,
      filterRes: 6,
      filterEnv: 680
    }),
    makeInst(32, {
      name: 'IK+ Groovy Hybrid Bass',
      category: 'Bass',
      color: '#60a5fa',
      waveform: WF_TRI | WF_PUL,
      hardRestart: true,
      pw: 1600,
      pwmSpeed: 1.5,
      pwmDepth: 480,
      attack: 0,
      decay: 6,
      sustain: 7,
      release: 3,
      filterEnabled: true,
      filterLP: true,
      filterCutoff: 840,
      filterRes: 4,
      filterEnv: 350
    }),
    makeInst(33, {
      name: 'Wizball Wobble Bass',
      category: 'Bass',
      color: '#818cf8',
      waveform: WF_SAW,
      hardRestart: true,
      attack: 0,
      decay: 8,
      sustain: 6,
      release: 4,
      filterEnabled: true,
      filterLP: true,
      filterBP: true,
      filterCutoff: 420,
      filterRes: 12,
      filterEnv: 920,
      filterSweep: -20
    }),

    // ================= ICONIC GAME LEADS =================
    makeInst(34, {
      name: 'Giana Sisters Main Lead',
      category: 'Lead',
      color: '#fde047',
      waveform: WF_PUL,
      pw: 1024,
      pwmSpeed: 1.9,
      pwmDepth: 680,
      attack: 0,
      decay: 5,
      sustain: 10,
      release: 4,
      vibSpeed: 0.34,
      vibDepth: 0.14,
      vibDelay: 12,
      macro: [
        { wf: WF_PUL, semi: 0, pw: 2048 },
        { wf: WF_PUL, semi: 0, pw: 1024 }
      ]
    }),
    makeInst(35, {
      name: 'Commando Hero Lead',
      category: 'Lead',
      color: '#fbbf24',
      waveform: WF_PUL,
      pw: 1450,
      pwmSpeed: 2.3,
      pwmDepth: 1180,
      attack: 0,
      decay: 7,
      sustain: 12,
      release: 5,
      vibSpeed: 0.45,
      vibDepth: 0.28,
      vibDelay: 8
    }),
    makeInst(36, {
      name: 'Turrican Screamer Lead',
      category: 'Lead',
      color: '#f97316',
      waveform: WF_SAW | WF_PUL,
      hardSync: true,
      pw: 1150,
      pwmSpeed: 3.0,
      pwmDepth: 960,
      attack: 0,
      decay: 8,
      sustain: 12,
      release: 5,
      filterEnabled: true,
      filterLP: true,
      filterCutoff: 1480,
      filterRes: 7,
      filterEnv: 500,
      vibSpeed: 0.5,
      vibDepth: 0.3,
      vibDelay: 7,
      macro: [
        { wf: WF_NOI, semi: 12 },
        { wf: WF_SAW | WF_PUL, semi: 0 }
      ]
    }),
    makeInst(37, {
      name: 'Bubble Bobble Whistle',
      category: 'Lead',
      color: '#bef264',
      waveform: WF_PUL,
      pw: 2048,
      attack: 0,
      decay: 4,
      sustain: 8,
      release: 3,
      vibSpeed: 0.32,
      vibDepth: 0.1,
      vibDelay: 14,
      macro: [
        { wf: WF_TRI, semi: 12 },
        { wf: WF_PUL, semi: 0 }
      ]
    }),
    makeInst(38, {
      name: 'Monty Hubbard Solo',
      category: 'Lead',
      color: '#f59e0b',
      waveform: WF_SAW | WF_PUL,
      pw: 1500,
      pwmSpeed: 1.7,
      pwmDepth: 820,
      attack: 0,
      decay: 7,
      sustain: 11,
      release: 5,
      filterEnabled: true,
      filterLP: true,
      filterCutoff: 1260,
      filterRes: 6,
      filterEnv: 460,
      vibSpeed: 0.46,
      vibDepth: 0.32,
      vibDelay: 6
    }),
    makeInst(39, {
      name: 'Arkanoid Metallic Lead',
      category: 'Lead',
      color: '#fdba74',
      waveform: WF_TRI | WF_SAW,
      attack: 0,
      decay: 7,
      sustain: 9,
      release: 5,
      vibSpeed: 0.38,
      vibDepth: 0.2,
      vibDelay: 9
    }),
    makeInst(40, {
      name: 'Delta Space Sweep Lead',
      category: 'Lead',
      color: '#fcd34d',
      waveform: WF_SAW,
      attack: 1,
      decay: 8,
      sustain: 11,
      release: 6,
      filterEnabled: true,
      filterLP: true,
      filterBP: true,
      filterCutoff: 740,
      filterRes: 10,
      filterEnv: 780,
      filterSweep: 12,
      vibSpeed: 0.4,
      vibDepth: 0.24,
      vibDelay: 8
    }),
    makeInst(41, {
      name: 'Maniac Mansion Organ',
      category: 'Lead',
      color: '#eab308',
      waveform: WF_PUL,
      pw: 520,
      attack: 0,
      decay: 5,
      sustain: 10,
      release: 2,
      vibSpeed: 0.28,
      vibDepth: 0.08,
      vibDelay: 10
    }),
    makeInst(42, {
      name: 'Last Ninja Shamisen',
      category: 'Lead',
      color: '#d97706',
      waveform: WF_PUL,
      hardRestart: true,
      pw: 420,
      attack: 0,
      decay: 6,
      sustain: 0,
      release: 4,
      filterEnabled: true,
      filterLP: true,
      filterCutoff: 960,
      filterRes: 6,
      filterEnv: 720,
      macro: [
        { wf: WF_NOI, semi: 12 },
        { wf: WF_PUL, semi: 0, pw: 420 },
        { wf: WF_TRI | WF_PUL, semi: 0, pw: 680 }
      ]
    }),
    makeInst(43, {
      name: 'Zak McKracken Funk Lead',
      category: 'Lead',
      color: '#facc15',
      waveform: WF_SAW,
      attack: 0,
      decay: 6,
      sustain: 8,
      release: 3,
      filterEnabled: true,
      filterLP: true,
      filterBP: true,
      filterCutoff: 880,
      filterRes: 9,
      filterEnv: 650,
      vibSpeed: 0.42,
      vibDepth: 0.16,
      vibDelay: 10
    }),
    makeInst(44, {
      name: 'R-Type Sci-Fi Lead',
      category: 'Lead',
      color: '#fb923c',
      waveform: WF_TRI | WF_PUL,
      ringMod: true,
      pw: 1350,
      pwmSpeed: 2.1,
      pwmDepth: 750,
      attack: 0,
      decay: 7,
      sustain: 10,
      release: 5,
      vibSpeed: 0.44,
      vibDepth: 0.22,
      vibDelay: 8
    }),

    // ================= ICONIC GAME ARPS, PADS & BRASS =================
    makeInst(45, {
      name: 'Ocean Loader Strings',
      category: 'Arp',
      color: '#d8b4fe',
      waveform: WF_PUL,
      pw: 2048,
      pwmSpeed: 0.65,
      pwmDepth: 1450,
      attack: 6,
      decay: 8,
      sustain: 12,
      release: 8,
      filterEnabled: true,
      filterLP: true,
      filterCutoff: 820,
      filterRes: 5,
      filterEnv: 580,
      vibSpeed: 0.24,
      vibDepth: 0.12,
      vibDelay: 16
    }),
    makeInst(46, {
      name: 'Commando Min7 Arp',
      category: 'Arp',
      color: '#a855f7',
      waveform: WF_PUL,
      pw: 1280,
      pwmSpeed: 2.2,
      pwmDepth: 720,
      attack: 0,
      decay: 6,
      sustain: 8,
      release: 3,
      arpEnabled: true,
      arpSpeed: 1,
      arpSteps: [0, 3, 7, 10]
    }),
    makeInst(47, {
      name: 'Giana Happy Major Arp',
      category: 'Arp',
      color: '#c084fc',
      waveform: WF_PUL,
      pw: 1600,
      attack: 0,
      decay: 5,
      sustain: 7,
      release: 3,
      arpEnabled: true,
      arpSpeed: 1,
      arpSteps: [0, 4, 7, 12]
    }),
    makeInst(48, {
      name: 'Sanxion Shimmer Arp',
      category: 'Arp',
      color: '#e879f9',
      waveform: WF_PUL,
      pw: 540,
      pwmSpeed: 2.8,
      pwmDepth: 340,
      attack: 0,
      decay: 7,
      sustain: 7,
      release: 4,
      filterEnabled: true,
      filterLP: true,
      filterCutoff: 1480,
      filterRes: 5,
      arpEnabled: true,
      arpSpeed: 1,
      arpSteps: [0, 7, 12, 15]
    }),
    makeInst(49, {
      name: 'Wizball Mystical Pad',
      category: 'Arp',
      color: '#a78bfa',
      waveform: WF_SAW,
      attack: 7,
      decay: 9,
      sustain: 10,
      release: 8,
      filterEnabled: true,
      filterLP: true,
      filterBP: true,
      filterCutoff: 640,
      filterRes: 9,
      filterEnv: 540,
      filterSweep: 8
    }),
    makeInst(50, {
      name: 'Turrican Heroic Brass',
      category: 'Arp',
      color: '#f0abfc',
      waveform: WF_SAW,
      attack: 2,
      decay: 6,
      sustain: 10,
      release: 4,
      filterEnabled: true,
      filterLP: true,
      filterCutoff: 720,
      filterRes: 6,
      filterEnv: 920
    }),

    // ================= DRUM KIT 1 (EXTRA): CLASSIC 6581 =================
    makeInst(51, {
      name: '[Classic] SID Handclap',
      category: 'Drums',
      color: '#fb7185',
      waveform: WF_NOI,
      hardRestart: true,
      attack: 0,
      decay: 5,
      sustain: 0,
      release: 3,
      filterEnabled: true,
      filterLP: false,
      filterBP: true,
      filterCutoff: 1280,
      filterRes: 5,
      macro: [
        { wf: WF_NOI, abs: 92 },
        { wf: WF_PUL, abs: 30, pw: 200 },
        { wf: WF_NOI, abs: 90 },
        { wf: WF_NOI, abs: 85 },
        { wf: WF_NOI, abs: 80, gate: false }
      ]
    }),
    makeInst(52, {
      name: '[Classic] SID Crash Cymbal',
      category: 'Drums',
      color: '#fda4af',
      waveform: WF_NOI,
      hardRestart: true,
      attack: 0,
      decay: 10,
      sustain: 0,
      release: 8,
      filterEnabled: true,
      filterLP: false,
      filterBP: true,
      filterHP: true,
      filterCutoff: 1580,
      filterRes: 4,
      filterSweep: -12,
      macro: [
        { wf: WF_NOI, abs: 106 },
        { wf: WF_NOI, abs: 102 },
        { wf: WF_NOI, abs: 98 },
        { wf: WF_NOI, abs: 94 }
      ]
    }),

    // ================= DRUM KIT 2: TURRICAN / HÜLSBECK POWER KIT =================
    makeInst(53, {
      name: '[Turrican] Heavy Action Kick',
      category: 'Drums',
      color: '#f43f5e',
      waveform: WF_TRI,
      hardRestart: true,
      attack: 0,
      decay: 6,
      sustain: 0,
      release: 3,
      filterEnabled: true,
      filterLP: true,
      filterCutoff: 980,
      filterRes: 5,
      macro: [
        { wf: WF_NOI, abs: 72 },
        { wf: WF_SAW, abs: 54 },
        { wf: WF_TRI, abs: 42 },
        { wf: WF_TRI, abs: 33 },
        { wf: WF_TRI, abs: 26 },
        { wf: WF_TRI, abs: 22 },
        { wf: WF_TRI, abs: 19, gate: false }
      ]
    }),
    makeInst(54, {
      name: '[Turrican] Gated Power Snare',
      category: 'Drums',
      color: '#e11d48',
      waveform: WF_NOI,
      hardRestart: true,
      attack: 0,
      decay: 7,
      sustain: 2,
      release: 2,
      filterEnabled: true,
      filterLP: true,
      filterBP: true,
      filterCutoff: 1180,
      filterRes: 5,
      macro: [
        { wf: WF_NOI, abs: 90 },
        { wf: WF_TRI, abs: 52 },
        { wf: WF_NOI, abs: 84 },
        { wf: WF_NOI, abs: 80 },
        { wf: WF_NOI, abs: 76 },
        { wf: WF_NOI, abs: 74 },
        { wf: WF_NOI, abs: 70, gate: false }
      ]
    }),
    makeInst(55, {
      name: '[Turrican] Metal Hi-Hat',
      category: 'Drums',
      color: '#ff4d6d',
      waveform: WF_NOI,
      hardRestart: true,
      attack: 0,
      decay: 3,
      sustain: 0,
      release: 2,
      filterEnabled: true,
      filterLP: false,
      filterHP: true,
      filterCutoff: 1720,
      filterRes: 5,
      macro: [
        { wf: WF_NOI, abs: 110 },
        { wf: WF_PUL, abs: 96, pw: 800 },
        { wf: WF_NOI, abs: 106, gate: false }
      ]
    }),
    makeInst(56, {
      name: '[Turrican] Power Synth Tom',
      category: 'Drums',
      color: '#fb7185',
      waveform: WF_SAW,
      hardRestart: true,
      attack: 0,
      decay: 7,
      sustain: 0,
      release: 4,
      filterEnabled: true,
      filterLP: true,
      filterCutoff: 1040,
      filterRes: 6,
      filterSweep: -28,
      macro: [
        { wf: WF_NOI, semi: 16 },
        { wf: WF_SAW, semi: 12 },
        { wf: WF_TRI, semi: 6 },
        { wf: WF_TRI, semi: 0 },
        { wf: WF_TRI, semi: -6 },
        { wf: WF_TRI, semi: -12, gate: false }
      ]
    }),

    // ================= DRUM KIT 3: LAST NINJA / FUNK KIT =================
    makeInst(57, {
      name: '[Ninja] Tight Funk Kick',
      category: 'Drums',
      color: '#ec4899',
      waveform: WF_TRI,
      hardRestart: true,
      attack: 0,
      decay: 4,
      sustain: 0,
      release: 2,
      macro: [
        { wf: WF_PUL, abs: 58, pw: 1200 },
        { wf: WF_TRI, abs: 44 },
        { wf: WF_TRI, abs: 34 },
        { wf: WF_TRI, abs: 28, gate: false }
      ]
    }),
    makeInst(58, {
      name: '[Ninja] Crisp Rim Snare',
      category: 'Drums',
      color: '#f472b6',
      waveform: WF_NOI,
      hardRestart: true,
      attack: 0,
      decay: 4,
      sustain: 0,
      release: 2,
      filterEnabled: true,
      filterLP: false,
      filterBP: true,
      filterCutoff: 1420,
      filterRes: 7,
      macro: [
        { wf: WF_PUL, abs: 69, pw: 600 },
        { wf: WF_NOI, abs: 92 },
        { wf: WF_NOI, abs: 86 },
        { wf: WF_NOI, abs: 80, gate: false }
      ]
    }),
    makeInst(59, {
      name: '[Ninja] Bamboo Shaker',
      category: 'Drums',
      color: '#f9a8d4',
      waveform: WF_NOI,
      hardRestart: true,
      attack: 1,
      decay: 3,
      sustain: 0,
      release: 2,
      filterEnabled: true,
      filterLP: false,
      filterBP: true,
      filterCutoff: 1620,
      filterRes: 6,
      macro: [
        { wf: WF_NOI, abs: 100 },
        { wf: WF_NOI, abs: 104 },
        { wf: WF_NOI, abs: 98, gate: false }
      ]
    }),
    makeInst(60, {
      name: '[Ninja] Eastern Conga',
      category: 'Drums',
      color: '#db2777',
      waveform: WF_TRI,
      hardRestart: true,
      attack: 0,
      decay: 5,
      sustain: 0,
      release: 3,
      filterEnabled: true,
      filterLP: true,
      filterCutoff: 1120,
      filterRes: 5,
      macro: [
        { wf: WF_NOI, semi: 7 },
        { wf: WF_TRI, semi: 4 },
        { wf: WF_TRI, semi: 1 },
        { wf: WF_TRI, semi: 0 },
        { wf: WF_TRI, semi: -1, gate: false }
      ]
    }),

    // ================= DRUM KIT 4: 8580 ELECTRO / DEMOSCENE KIT =================
    makeInst(61, {
      name: '[8580] Sub 808 Boom Kick',
      category: 'Drums',
      color: '#ff5c8a',
      waveform: WF_TRI,
      hardRestart: true,
      attack: 0,
      decay: 8,
      sustain: 0,
      release: 5,
      macro: [
        { wf: WF_PUL, abs: 56, pw: 2048 },
        { wf: WF_TRI, abs: 42 },
        { wf: WF_TRI, abs: 34 },
        { wf: WF_TRI, abs: 30 },
        { wf: WF_TRI, abs: 28 },
        { wf: WF_TRI, abs: 27 },
        { wf: WF_TRI, abs: 26 }
      ]
    }),
    makeInst(62, {
      name: '[8580] Electro Clap',
      category: 'Drums',
      color: '#ff85a1',
      waveform: WF_NOI,
      hardRestart: true,
      attack: 0,
      decay: 6,
      sustain: 0,
      release: 3,
      filterEnabled: true,
      filterLP: false,
      filterBP: true,
      filterHP: true,
      filterCutoff: 1380,
      filterRes: 6,
      macro: [
        { wf: WF_NOI, abs: 96 },
        { wf: WF_NOI, abs: 94 },
        { wf: WF_PUL, abs: 28, pw: 180 },
        { wf: WF_NOI, abs: 92 },
        { wf: WF_NOI, abs: 88 },
        { wf: WF_NOI, abs: 84, gate: false }
      ]
    }),
    makeInst(63, {
      name: '[8580] RingMod Cowbell',
      category: 'Drums',
      color: '#ff7096',
      waveform: WF_TRI | WF_PUL,
      ringMod: true,
      hardRestart: true,
      pw: 1650,
      attack: 0,
      decay: 5,
      sustain: 0,
      release: 3,
      filterEnabled: true,
      filterLP: false,
      filterBP: true,
      filterCutoff: 1180,
      filterRes: 7,
      macro: [
        { wf: WF_TRI | WF_PUL, abs: 76 },
        { wf: WF_TRI | WF_PUL, abs: 75 },
        { wf: WF_TRI | WF_PUL, abs: 75, gate: false }
      ]
    }),
    makeInst(64, {
      name: '[8580] Synth Zap Perc',
      category: 'Drums',
      color: '#ff99ac',
      waveform: WF_SAW,
      hardRestart: true,
      attack: 0,
      decay: 4,
      sustain: 0,
      release: 2,
      macro: [
        { wf: WF_SAW, abs: 96 },
        { wf: WF_SAW, abs: 84 },
        { wf: WF_SAW, abs: 72 },
        { wf: WF_SAW, abs: 60 },
        { wf: WF_SAW, abs: 48, gate: false }
      ]
    }),

    // ================= CLASSIC C64 GAME FX =================
    makeInst(65, {
      name: 'Boulder Dash Diamond',
      category: 'FX',
      color: '#6ee7b7',
      waveform: WF_PUL,
      pw: 1400,
      attack: 0,
      decay: 6,
      sustain: 0,
      release: 4,
      macro: [
        { wf: WF_PUL, semi: 0 },
        { wf: WF_PUL, semi: 7 },
        { wf: WF_PUL, semi: 12 },
        { wf: WF_PUL, semi: 19 },
        { wf: WF_PUL, semi: 24, gate: false }
      ]
    }),
    makeInst(66, {
      name: 'Giana Jump / Power-Up',
      category: 'FX',
      color: '#86efac',
      waveform: WF_PUL,
      hardRestart: true,
      pw: 1600,
      attack: 0,
      decay: 6,
      sustain: 0,
      release: 3,
      macro: [
        { wf: WF_PUL, semi: -5 },
        { wf: WF_PUL, semi: 0 },
        { wf: WF_PUL, semi: 4 },
        { wf: WF_PUL, semi: 7 },
        { wf: WF_PUL, semi: 11 },
        { wf: WF_PUL, semi: 14 },
        { wf: WF_PUL, semi: 17, gate: false }
      ]
    }),
    makeInst(67, {
      name: 'Katakis Spaceship Laser',
      category: 'FX',
      color: '#22c55e',
      waveform: WF_SAW,
      hardRestart: true,
      attack: 0,
      decay: 6,
      sustain: 0,
      release: 3,
      macro: [
        { wf: WF_NOI, semi: 24 },
        { wf: WF_SAW, semi: 22 },
        { wf: WF_SAW, semi: 16 },
        { wf: WF_SAW, semi: 10 },
        { wf: WF_SAW, semi: 4 },
        { wf: WF_SAW, semi: -4 },
        { wf: WF_SAW, semi: -12, gate: false }
      ]
    }),
    makeInst(68, {
      name: 'Arcade Game Over Fall',
      category: 'FX',
      color: '#10b981',
      waveform: WF_PUL,
      pw: 1024,
      attack: 0,
      decay: 9,
      sustain: 4,
      release: 6,
      vibSpeed: 0.5,
      vibDepth: 0.35,
      vibDelay: 4,
      macro: [
        { wf: WF_PUL, semi: 0 },
        { wf: WF_PUL, semi: 0 },
        { wf: WF_PUL, semi: -1 },
        { wf: WF_PUL, semi: -1 },
        { wf: WF_PUL, semi: -2 },
        { wf: WF_PUL, semi: -2 },
        { wf: WF_PUL, semi: -3 },
        { wf: WF_PUL, semi: -4 }
      ]
    }),
    makeInst(69, {
      name: 'C64 Tape Loader Chirp',
      category: 'FX',
      color: '#14b8a6',
      waveform: WF_PUL,
      ringMod: true,
      pw: 2048,
      attack: 0,
      decay: 5,
      sustain: 2,
      release: 3,
      macro: [
        { wf: WF_PUL, abs: 84 },
        { wf: WF_NOI, abs: 96 },
        { wf: WF_PUL, abs: 79 },
        { wf: WF_PUL, abs: 88 },
        { wf: WF_NOI, abs: 92 },
        { wf: WF_PUL, abs: 84 }
      ],
      macroLoop: 0
    }),
    makeInst(70, {
      name: 'Retro UFO Siren',
      category: 'FX',
      color: '#4ade80',
      waveform: WF_TRI,
      ringMod: true,
      attack: 1,
      decay: 8,
      sustain: 10,
      release: 6,
      vibSpeed: 0.72,
      vibDepth: 0.95,
      vibDelay: 0
    })
  ];

  function clonePresets() {
    return JSON.parse(JSON.stringify(PRESET_BANK));
  }

  /**
   * Merge newly added factory presets into an existing song's instrument list
   * without overwriting any user-edited instruments.
   */
  function mergeMissingFactoryPresets(songInstruments) {
    if (!Array.isArray(songInstruments)) return clonePresets();
    const existingIds = new Set(songInstruments.map((i) => i.id));
    let added = 0;
    for (const preset of PRESET_BANK) {
      if (!existingIds.has(preset.id)) {
        songInstruments.push(JSON.parse(JSON.stringify(preset)));
        added++;
      }
    }
    return { instruments: songInstruments, added };
  }

  globalScope.SID64_PRESETS = {
    PRESET_BANK,
    clonePresets,
    mergeMissingFactoryPresets,
    makeInst
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);


/* ==================== src/song-model.js ==================== */
/**
 * SID64 Studio — Song Data Model, Piano Roll <-> Tracker Sync,
 * Undo/Redo Manager, LocalStorage Persistence, and Standard MIDI Exporter.
 */
(function (globalScope) {
  'use strict';

  const NOTE_NAMES = ['C-', 'C#', 'D-', 'D#', 'E-', 'F-', 'F#', 'G-', 'G#', 'A-', 'A#', 'B-'];
  const NOTE_NAMES_CLEAN = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

  const SCALES = {
    chromatic: { name: 'Chromatisch (Alle)', notes: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] },
    minor:     { name: 'Moll (Natürlich)',   notes: [0, 2, 3, 5, 7, 8, 10] },
    major:     { name: 'Dur (Major)',        notes: [0, 2, 4, 5, 7, 9, 11] },
    pentMinor: { name: 'Moll-Pentatonik',    notes: [0, 3, 5, 7, 10] },
    dorian:    { name: 'Dorisch (Retro)',    notes: [0, 2, 3, 5, 7, 9, 10] },
    harmonic:  { name: 'Harmonisch Moll',    notes: [0, 2, 3, 5, 7, 8, 11] },
    blues:     { name: 'Blues',              notes: [0, 3, 5, 6, 7, 10] }
  };

  function midiToName(midi) {
    if (midi === -1) return '===';
    if (midi == null || midi < 0) return '---';
    const note = NOTE_NAMES[midi % 12];
    const oct = Math.floor(midi / 12) - 1;
    return `${note}${oct}`;
  }

  function nameToMidi(str) {
    if (!str) return null;
    const m = /^([A-Ga-g])([#b-]?)(\d)$/.exec(str.trim());
    if (!m) return null;
    const baseMap = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
    let semi = baseMap[m[1].toUpperCase()];
    if (m[2] === '#') semi += 1;
    else if (m[2] === 'b') semi -= 1;
    const oct = parseInt(m[3], 10);
    return (oct + 1) * 12 + semi;
  }

  function hex2(n) {
    return (n & 0xFF).toString(16).toUpperCase().padStart(2, '0');
  }

  function formatFx(fx) {
    if (!fx || fx.cmd == null) return '---';
    return fx.cmd.toString(16).toUpperCase() + hex2(fx.param || 0);
  }

  function createEmptyPattern(id, length, name) {
    const rows = [];
    for (let i = 0; i < length; i++) {
      rows.push({ note: null, inst: null, vel: 1.0, fx: null });
    }
    return {
      id,
      name: name || `Pattern ${hex2(id)}`,
      rows
    };
  }

  function createBlankSong() {
    const patternLength = 32;
    const patterns = {};
    patterns[0] = createEmptyPattern(0, patternLength, 'Stimme 1 Intro');
    patterns[1] = createEmptyPattern(1, patternLength, 'Stimme 2 Lead');
    patterns[2] = createEmptyPattern(2, patternLength, 'Stimme 3 Drums');
    patterns[3] = createEmptyPattern(3, patternLength, 'Stimme 4 Extra');
    patterns[4] = createEmptyPattern(4, patternLength, 'Stimme 5 Extra');
    patterns[5] = createEmptyPattern(5, patternLength, 'Stimme 6 Extra');

    return {
      version: 1,
      title: 'NEUER C64 SONG',
      author: 'SID ARTIST',
      year: '2026',
      bpm: 128,
      swing: 0.0,
      chipModel: '6581',
      standard: 'PAL',
      dualSid: false,
      patternLength,
      instruments: globalScope.SID64_PRESETS.clonePresets(),
      patterns,
      order: [
        [0, 1, 2, 3, 4, 5]
      ]
    };
  }

  /**
   * Extract Piano Roll note spans from a Pattern's rows.
   * Each span: { start, length, note, inst, vel, fx }
   */
  function patternToSpans(pat) {
    const spans = [];
    if (!pat || !pat.rows) return spans;
    const len = pat.rows.length;
    let active = null;

    for (let i = 0; i < len; i++) {
      const r = pat.rows[i];
      if (r.note === -1) {
        if (active) {
          active.length = Math.max(1, i - active.start);
          spans.push(active);
          active = null;
        }
      } else if (r.note != null && r.note > 0) {
        if (active) {
          active.length = Math.max(1, i - active.start);
          spans.push(active);
        }
        active = {
          start: i,
          length: 1,
          note: r.note,
          inst: r.inst != null ? r.inst : 1,
          vel: r.vel != null ? r.vel : 1.0,
          fx: r.fx ? { cmd: r.fx.cmd, param: r.fx.param } : null
        };
      }
    }
    if (active) {
      active.length = Math.max(1, len - active.start);
      spans.push(active);
    }
    return spans;
  }

  /**
   * Write a Piano Roll note span into a Pattern's rows cleanly (maintaining Tracker sync).
   */
  function putNoteSpan(pat, start, length, midi, inst, vel) {
    if (!pat || !pat.rows) return;
    const maxLen = pat.rows.length;
    const s = Math.max(0, Math.min(maxLen - 1, start | 0));
    const end = Math.min(maxLen, s + Math.max(1, length | 0));

    // Preserve any existing FX on the start row
    const existingFx = pat.rows[s].fx;
    pat.rows[s] = {
      note: midi,
      inst: inst != null ? inst : 1,
      vel: vel != null ? vel : 1.0,
      fx: existingFx || null
    };

    // Clear intervening note-offs or colliding notes inside the span
    for (let i = s + 1; i < end; i++) {
      pat.rows[i].note = null;
      pat.rows[i].inst = null;
    }

    // Place Note-Off marker right after the span if empty
    if (end < maxLen && pat.rows[end].note == null) {
      pat.rows[end].note = -1;
      pat.rows[end].inst = null;
    }
  }

  /**
   * Delete a note span starting at `start` (and clean up its matching Note-Off marker)
   */
  function deleteNoteSpan(pat, start) {
    if (!pat || !pat.rows || !pat.rows[start]) return;
    const maxLen = pat.rows.length;
    pat.rows[start].note = null;
    pat.rows[start].inst = null;
    // Clean up orphaned Note-Off right after this note
    for (let i = start + 1; i < maxLen; i++) {
      if (pat.rows[i].note === -1) {
        pat.rows[i].note = null;
        break;
      }
      if (pat.rows[i].note != null && pat.rows[i].note > 0) {
        break;
      }
    }
  }

  function getNextPatternId(song) {
    let maxId = -1;
    for (const key of Object.keys(song.patterns)) {
      const n = Number(key);
      if (n > maxId) maxId = n;
    }
    return maxId + 1;
  }

  function resizeSongPatterns(song, newLength) {
    song.patternLength = newLength;
    for (const key of Object.keys(song.patterns)) {
      const pat = song.patterns[key];
      while (pat.rows.length < newLength) {
        pat.rows.push({ note: null, inst: null, vel: 1.0, fx: null });
      }
      if (pat.rows.length > newLength) {
        pat.rows.length = newLength;
      }
    }
  }

  /**
   * Undo / Redo Snapshot Stack
   */
  class HistoryManager {
    constructor(limit) {
      this.limit = limit || 50;
      this.undoStack = [];
      this.redoStack = [];
    }

    push(song) {
      this.undoStack.push(JSON.stringify(song));
      if (this.undoStack.length > this.limit) {
        this.undoStack.shift();
      }
      this.redoStack = [];
    }

    undo(currentSong) {
      if (this.undoStack.length === 0) return null;
      this.redoStack.push(JSON.stringify(currentSong));
      return JSON.parse(this.undoStack.pop());
    }

    redo(currentSong) {
      if (this.redoStack.length === 0) return null;
      this.undoStack.push(JSON.stringify(currentSong));
      return JSON.parse(this.redoStack.pop());
    }

    clear() {
      this.undoStack = [];
      this.redoStack = [];
    }
  }

  /**
   * Standard MIDI File (SMF Format 1) Exporter
   * Converts all active SID channels across the entire song order into a clean .mid file!
   */
  function exportSongToMidi(song) {
    const ppqn = 480;
    const ticksPerRow = ppqn / 4; // 16th note = 120 ticks
    const activeCh = song.dualSid ? 6 : 3;

    function vlq(val) {
      const bytes = [];
      let v = val >>> 0;
      bytes.push(v & 0x7F);
      v >>= 7;
      while (v > 0) {
        bytes.unshift((v & 0x7F) | 0x80);
        v >>= 7;
      }
      return bytes;
    }

    function strBytes(s) {
      const arr = [];
      for (let i = 0; i < s.length; i++) arr.push(s.charCodeAt(i) & 0x7F);
      return arr;
    }

    function uint32(v) {
      return [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255];
    }

    function uint16(v) {
      return [(v >>> 8) & 255, v & 255];
    }

    function makeTrack(events) {
      // events: [{ tick, bytes }]
      events.sort((a, b) => a.tick - b.tick);
      const data = [];
      let prevTick = 0;
      for (const ev of events) {
        const delta = Math.max(0, ev.tick - prevTick);
        prevTick = ev.tick;
        data.push(...vlq(delta), ...ev.bytes);
      }
      // End of track
      data.push(0x00, 0xFF, 0x2F, 0x00);
      return [...strBytes('MTrk'), ...uint32(data.length), ...data];
    }

    const tracks = [];

    // Track 0: Tempo & Title Meta Track
    const tempoUsec = Math.round(60000000 / (song.bpm || 128));
    const titleBytes = strBytes(song.title || 'SID64 Song');
    const metaEvents = [
      { tick: 0, bytes: [0xFF, 0x03, titleBytes.length, ...titleBytes] },
      { tick: 0, bytes: [0xFF, 0x51, 0x03, (tempoUsec >> 16) & 255, (tempoUsec >> 8) & 255, tempoUsec & 255] }
    ];
    tracks.push(makeTrack(metaEvents));

    // Channel Tracks
    for (let ch = 0; ch < activeCh; ch++) {
      const events = [];
      const nameB = strBytes(`SID Voice ${ch + 1}`);
      events.push({ tick: 0, bytes: [0xFF, 0x03, nameB.length, ...nameB] });
      // Select chiptune-friendly GM program (80 = Square Lead, 81 = Saw Lead, 38 = Synth Bass)
      const gmProg = ch === 0 ? 38 : (ch === 1 ? 80 : 81);
      events.push({ tick: 0, bytes: [0xC0 | ch, gmProg] });

      let activeNote = null;
      let absRow = 0;
      const patLen = song.patternLength || 32;

      for (let o = 0; o < song.order.length; o++) {
        const patId = song.order[o][ch];
        const pat = patId != null ? song.patterns[patId] : null;
        for (let r = 0; r < patLen; r++) {
          const tick = absRow * ticksPerRow;
          const row = pat && pat.rows[r] ? pat.rows[r] : null;
          if (row) {
            if (row.note === -1 && activeNote != null) {
              events.push({ tick, bytes: [0x80 | ch, activeNote, 0] });
              activeNote = null;
            } else if (row.note != null && row.note > 0) {
              if (activeNote != null) {
                events.push({ tick, bytes: [0x80 | ch, activeNote, 0] });
              }
              const vel = Math.max(1, Math.min(127, Math.round((row.vel != null ? row.vel : 1.0) * 112)));
              events.push({ tick, bytes: [0x90 | ch, row.note & 0x7F, vel] });
              activeNote = row.note & 0x7F;
            }
          }
          absRow++;
        }
      }

      if (activeNote != null) {
        events.push({ tick: absRow * ticksPerRow, bytes: [0x80 | ch, activeNote, 0] });
      }
      tracks.push(makeTrack(events));
    }

    const header = [
      ...strBytes('MThd'),
      ...uint32(6),
      ...uint16(1), // Format 1
      ...uint16(tracks.length),
      ...uint16(ppqn)
    ];

    let totalLen = header.length;
    for (const t of tracks) totalLen += t.length;
    const out = new Uint8Array(totalLen);
    let pos = 0;
    out.set(header, pos); pos += header.length;
    for (const t of tracks) {
      out.set(t, pos); pos += t.length;
    }

    return new Blob([out], { type: 'audio/midi' });
  }

  globalScope.SID64_MODEL = {
    NOTE_NAMES,
    NOTE_NAMES_CLEAN,
    SCALES,
    midiToName,
    nameToMidi,
    hex2,
    formatFx,
    createEmptyPattern,
    createBlankSong,
    patternToSpans,
    putNoteSpan,
    deleteNoteSpan,
    getNextPatternId,
    resizeSongPatterns,
    HistoryManager,
    exportSongToMidi
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);


/* ==================== src/demos.js ==================== */
/**
 * SID64 Studio — 4 Authentic Built-in C64 SID Demo Songs
 * Composed specifically for the MOS 6581/8580 DSP engine!
 */
(function (globalScope) {
  'use strict';

  function buildPattern(id, name, length, entries) {
    const pat = globalScope.SID64_MODEL.createEmptyPattern(id, length, name);
    const nameToMidi = globalScope.SID64_MODEL.nameToMidi;
    for (const e of entries) {
      const [row, noteStr, inst, dur, fx] = e;
      if (row < 0 || row >= length) continue;
      if (noteStr === '===') {
        pat.rows[row].note = -1;
        continue;
      }
      const midi = typeof noteStr === 'number' ? noteStr : nameToMidi(noteStr);
      if (midi != null) {
        pat.rows[row].note = midi;
        pat.rows[row].inst = inst;
        pat.rows[row].vel = 1.0;
        if (fx) pat.rows[row].fx = fx;
        if (dur && row + dur < length && pat.rows[row + dur].note == null) {
          pat.rows[row + dur].note = -1;
        }
      } else if (fx) {
        pat.rows[row].fx = fx;
      }
    }
    return pat;
  }

  /**
   * DEMO 1: CYBER RUNNER 64 (128 BPM, MOS 6581, PAL 50Hz)
   * Classic C64 Action/Shooter anthem: Hubbard PWM Bass, Hülsbeck Power Lead,
   * 50Hz Chiptune Arps + Interleaved Authentic Wavetable SID Drums!
   */
  function createCyberRunner64() {
    const len = 32;
    const patterns = {};

    // Voice 1: Driving Hubbard PWM Bass (A minor -> F -> G -> E)
    const bassA = [];
    const bassSeq1 = ['A2', 'A2', 'A3', 'A2', 'A2', 'A2', 'G2', 'A2', 'F2', 'F2', 'F3', 'F2', 'F2', 'F2', 'G2', 'F2'];
    for (let i = 0; i < 16; i++) bassA.push([i * 2, bassSeq1[i], 1, 2]);
    patterns[0] = buildPattern(0, 'Bass Am-F', len, bassA);

    const bassB = [];
    const bassSeq2 = ['G2', 'G2', 'G3', 'G2', 'G2', 'G2', 'F2', 'G2', 'E2', 'E2', 'E3', 'E2', 'G2', 'G2', 'G#2', 'E2'];
    for (let i = 0; i < 16; i++) bassB.push([i * 2, bassSeq2[i], 1, 2]);
    patterns[1] = buildPattern(1, 'Bass G-E', len, bassB);

    const bassC = [];
    const bassSeq3 = ['D2', 'D3', 'D2', 'D3', 'F2', 'F3', 'F2', 'F3', 'G2', 'G3', 'G2', 'G3', 'E2', 'E3', 'G#2', 'B2'];
    for (let i = 0; i < 16; i++) bassC.push([i * 2, bassSeq3[i], 2, 2]);
    patterns[2] = buildPattern(2, 'Acid Bridge Bass', len, bassC);

    // Voice 2: Heroic C64 Lead & 50Hz Arpeggio
    patterns[3] = buildPattern(3, '50Hz Arp Intro', len, [
      [0, 'A4', 14, 15],
      [16, 'F4', 15, 15]
    ]);
    patterns[4] = buildPattern(4, '50Hz Arp Turn', len, [
      [0, 'G4', 15, 15],
      [16, 'E4', 15, 15]
    ]);
    patterns[5] = buildPattern(5, 'Hero Lead A', len, [
      [0, 'A4', 8, 6],
      [6, 'C5', 8, 2],
      [8, 'E5', 8, 6],
      [14, 'D5', 8, 2],
      [16, 'C5', 8, 4],
      [20, 'A4', 8, 4],
      [24, 'C5', 8, 4],
      [28, 'D5', 8, 4]
    ]);
    patterns[6] = buildPattern(6, 'Hero Lead B', len, [
      [0, 'B4', 8, 6],
      [6, 'D5', 8, 2],
      [8, 'G5', 8, 6],
      [14, 'F5', 8, 2],
      [16, 'E5', 8, 6],
      [22, 'D5', 8, 2],
      [24, 'C5', 8, 4],
      [28, 'B4', 8, 4]
    ]);
    patterns[7] = buildPattern(7, 'Power Chorus', len, [
      [0, 'D5', 7, 4],
      [4, 'E5', 7, 4],
      [8, 'F5', 7, 4],
      [12, 'A5', 7, 4],
      [16, 'G5', 7, 6],
      [22, 'F5', 7, 2],
      [24, 'E5', 7, 4],
      [28, 'G#5', 7, 4]
    ]);

    // Voice 3: Authentic Single-Voice SID Drum + Arp Chops!
    patterns[8] = buildPattern(8, 'SID Beat Basic', len, [
      [0, 'C3', 19, 2], [2, 'C5', 21, 1], [4, 'C4', 20, 2], [6, 'C5', 21, 1],
      [8, 'C3', 19, 2], [10, 'C3', 19, 2], [12, 'C4', 20, 2], [14, 'C5', 22, 2],
      [16, 'C3', 19, 2], [18, 'C5', 21, 1], [20, 'C4', 20, 2], [22, 'C5', 21, 1],
      [24, 'C3', 19, 2], [26, 'C5', 21, 1], [28, 'C4', 20, 2], [30, 'C4', 23, 2]
    ]);
    patterns[9] = buildPattern(9, 'SID Beat + Arp', len, [
      [0, 'C3', 19, 2], [2, 'A3', 14, 2], [4, 'C4', 20, 2], [6, 'A3', 14, 2],
      [8, 'C3', 19, 2], [10, 'A3', 14, 2], [12, 'C4', 20, 2], [14, 'C5', 22, 2],
      [16, 'C3', 19, 2], [18, 'F3', 15, 2], [20, 'C4', 20, 2], [22, 'F3', 15, 2],
      [24, 'C3', 19, 2], [26, 'C3', 19, 2], [28, 'C4', 20, 2], [30, 'G3', 23, 2]
    ]);
    patterns[10] = buildPattern(10, 'SID Fill Drive', len, [
      [0, 'C3', 19, 2], [2, 'G3', 15, 2], [4, 'C4', 20, 2], [6, 'G3', 15, 2],
      [8, 'C3', 19, 2], [10, 'G3', 15, 2], [12, 'C4', 20, 2], [14, 'C5', 21, 1],
      [16, 'C3', 19, 2], [18, 'E3', 15, 2], [20, 'C4', 20, 2], [22, 'C3', 19, 2],
      [24, 'A4', 23, 2], [26, 'F4', 23, 2], [28, 'D4', 23, 2], [30, 'C4', 20, 2]
    ]);

    return {
      version: 1,
      title: 'CYBER RUNNER 64',
      author: 'SID64 DEMO CREW',
      year: '1987',
      bpm: 128,
      swing: 0.0,
      chipModel: '6581',
      standard: 'PAL',
      dualSid: false,
      patternLength: len,
      instruments: globalScope.SID64_PRESETS.clonePresets(),
      patterns,
      order: [
        [0, 3, 8, -1, -1, -1],
        [1, 4, 8, -1, -1, -1],
        [0, 5, 9, -1, -1, -1],
        [1, 6, 10, -1, -1, -1],
        [2, 7, 10, -1, -1, -1],
        [0, 5, 9, -1, -1, -1],
        [1, 6, 10, -1, -1, -1]
      ]
    };
  }

  /**
   * DEMO 2: LAST NINJA SUNSET (104 BPM, MOS 6581, PAL 50Hz)
   * Atmospheric, moody C64 adventure groove with funky bass, flute triangle & RingMod bells.
   */
  function createLastNinjaSunset() {
    const len = 32;
    const patterns = {};

    patterns[0] = buildPattern(0, 'Funk Bass Dm', len, [
      [0, 'D2', 4, 3], [4, 'D2', 4, 2], [6, 'F2', 4, 2], [8, 'A2', 4, 3], [12, 'G2', 4, 2], [14, 'F2', 4, 2],
      [16, 'C2', 4, 3], [20, 'C2', 4, 2], [22, 'E2', 4, 2], [24, 'G2', 4, 3], [28, 'A2', 4, 4]
    ]);
    patterns[1] = buildPattern(1, 'Funk Bass Bb-A', len, [
      [0, 'A#1', 4, 3], [4, 'A#1', 4, 2], [6, 'D2', 4, 2], [8, 'F2', 4, 3], [12, 'E2', 4, 2], [14, 'D2', 4, 2],
      [16, 'A1', 4, 3], [20, 'A1', 4, 2], [22, 'C#2', 4, 2], [24, 'E2', 4, 3], [28, 'G2', 4, 4]
    ]);

    patterns[2] = buildPattern(2, 'Ninja Flute A', len, [
      [0, 'D5', 12, 6], [6, 'F5', 12, 2], [8, 'E5', 12, 4], [12, 'C5', 12, 4],
      [16, 'A4', 12, 6], [22, 'C5', 12, 2], [24, 'D5', 12, 8]
    ]);
    patterns[3] = buildPattern(3, 'Ninja Flute B', len, [
      [0, 'F5', 12, 6], [6, 'G5', 12, 2], [8, 'A5', 12, 6], [14, 'G5', 12, 2],
      [16, 'E5', 12, 6], [22, 'F5', 12, 2], [24, 'E5', 12, 4], [28, 'C#5', 12, 4]
    ]);
    patterns[4] = buildPattern(4, 'RingMod Bells', len, [
      [0, 'D5', 24, 6], [8, 'A5', 24, 6], [16, 'C5', 24, 6], [24, 'G5', 24, 6]
    ]);

    patterns[5] = buildPattern(5, 'Shadow Beat', len, [
      [0, 'C3', 19, 2], [4, 'C5', 21, 1], [6, 'C3', 19, 2], [8, 'C4', 20, 2], [12, 'C5', 21, 1], [14, 'C5', 22, 2],
      [16, 'C3', 19, 2], [20, 'C5', 21, 1], [22, 'C3', 19, 2], [24, 'C4', 20, 2], [28, 'C4', 23, 2], [30, 'A3', 23, 2]
    ]);

    return {
      version: 1,
      title: 'LAST NINJA SUNSET',
      author: 'SID64 DEMO CREW',
      year: '1988',
      bpm: 104,
      swing: 0.14,
      chipModel: '6581',
      standard: 'PAL',
      dualSid: false,
      patternLength: len,
      instruments: globalScope.SID64_PRESETS.clonePresets(),
      patterns,
      order: [
        [0, 4, 5, -1, -1, -1],
        [1, 4, 5, -1, -1, -1],
        [0, 2, 5, -1, -1, -1],
        [1, 3, 5, -1, -1, -1]
      ]
    };
  }

  /**
   * DEMO 3: CRACKTRO OVERDRIVE (142 BPM, MOS 8580, PAL 50Hz)
   * Blazing demoscene cracktro tune with fast arps, slap octave bass, and sync lead!
   */
  function createCracktroOverdrive() {
    const len = 32;
    const patterns = {};

    const b1 = [];
    const seq1 = ['C2','C3','C2','C3','C2','C3','A#1','C2','G#1','G#2','G#1','G#2','A#1','A#2','A#1','A#2'];
    for (let i = 0; i < 16; i++) b1.push([i * 2, seq1[i], 3, 2]);
    patterns[0] = buildPattern(0, 'Octave Bass Cm', len, b1);

    const b2 = [];
    const seq2 = ['F1','F2','F1','F2','G1','G2','G1','G2','G#1','G#2','A#1','A#2','G1','G2','B1','G2'];
    for (let i = 0; i < 16; i++) b2.push([i * 2, seq2[i], 3, 2]);
    patterns[1] = buildPattern(1, 'Octave Bass F-G', len, b2);

    patterns[2] = buildPattern(2, 'Cracktro Lead A', len, [
      [0, 'C5', 7, 3], [3, 'D#5', 7, 3], [6, 'G5', 7, 2], [8, 'F5', 7, 2], [10, 'D#5', 7, 2], [12, 'D5', 7, 4],
      [16, 'C5', 7, 3], [19, 'G#4', 7, 3], [22, 'A#4', 7, 4], [26, 'C5', 7, 2], [28, 'D5', 7, 4]
    ]);
    patterns[3] = buildPattern(3, 'Cracktro Sync B', len, [
      [0, 'F5', 9, 4], [4, 'G5', 9, 4], [8, 'G#5', 9, 4], [12, 'G5', 9, 4],
      [16, 'F5', 9, 3], [19, 'D#5', 9, 3], [22, 'D5', 9, 4], [26, 'G5', 9, 6]
    ]);

    patterns[4] = buildPattern(4, 'Arp+Drum Chops 1', len, [
      [0, 'C3', 19, 2], [2, 'C4', 14, 2], [4, 'C4', 20, 2], [6, 'C4', 14, 2],
      [8, 'C3', 19, 2], [10, 'C4', 14, 2], [12, 'C4', 20, 2], [14, 'C4', 14, 2],
      [16, 'C3', 19, 2], [18, 'G#3', 15, 2], [20, 'C4', 20, 2], [22, 'G#3', 15, 2],
      [24, 'C3', 19, 2], [26, 'A#3', 15, 2], [28, 'C4', 20, 2], [30, 'A#3', 15, 2]
    ]);
    patterns[5] = buildPattern(5, 'Arp+Drum Chops 2', len, [
      [0, 'C3', 19, 2], [2, 'F3', 14, 2], [4, 'C4', 20, 2], [6, 'F3', 14, 2],
      [8, 'C3', 19, 2], [10, 'G3', 14, 2], [12, 'C4', 20, 2], [14, 'G3', 14, 2],
      [16, 'C3', 19, 2], [18, 'G#3', 15, 2], [20, 'A#3', 15, 2], [22, 'C4', 20, 2],
      [24, 'C3', 19, 2], [26, 'G3', 16, 2], [28, 'C4', 20, 2], [30, 'C5', 22, 2]
    ]);

    return {
      version: 1,
      title: 'CRACKTRO OVERDRIVE',
      author: 'SID64 DEMO CREW',
      year: '1991',
      bpm: 142,
      swing: 0.0,
      chipModel: '8580',
      standard: 'PAL',
      dualSid: false,
      patternLength: len,
      instruments: globalScope.SID64_PRESETS.clonePresets(),
      patterns,
      order: [
        [0, 2, 4, -1, -1, -1],
        [1, 3, 5, -1, -1, -1],
        [0, 2, 4, -1, -1, -1],
        [1, 3, 5, -1, -1, -1]
      ]
    };
  }

  /**
   * DEMO 4: SPACE ODYSSEY 8580 (118 BPM, MOS 8580, Dual-SID 6 Voices!)
   * Showcases the Dual-SID 6-Voice expansion with lush PWM strings, acid bass,
   * shimmering arps, crisp square lead, and dedicated drums!
   */
  function createSpaceOdyssey8580() {
    const len = 32;
    const patterns = {};

    // Ch1: Acid Bass
    const b1 = [];
    const bs = ['E2','E2','E3','E2','E2','G2','B2','E2','C2','C2','C3','C2','D2','D2','D3','D2'];
    for (let i = 0; i < 16; i++) b1.push([i * 2, bs[i], 2, 2]);
    patterns[0] = buildPattern(0, 'Acid Bass Em-C-D', len, b1);

    // Ch2: 8580 Square Melody
    patterns[1] = buildPattern(1, 'Space Lead', len, [
      [0, 'E5', 11, 6], [6, 'G5', 11, 2], [8, 'B5', 11, 6], [14, 'A5', 11, 2],
      [16, 'G5', 11, 6], [22, 'E5', 11, 2], [24, 'F#5', 11, 8]
    ]);

    // Ch3: Dedicated SID Kick & Snare
    patterns[2] = buildPattern(2, 'Electro Drums', len, [
      [0, 'C3', 19, 2], [4, 'C4', 20, 2], [8, 'C3', 19, 2], [10, 'C3', 19, 2], [12, 'C4', 20, 2],
      [16, 'C3', 19, 2], [20, 'C4', 20, 2], [24, 'C3', 19, 2], [28, 'C4', 20, 2], [30, 'C3', 19, 2]
    ]);

    // Ch4 (SID2): Dreamy PWM Pad
    patterns[3] = buildPattern(3, 'PWM Pad Em-C-D', len, [
      [0, 'E4', 17, 15], [16, 'C4', 17, 7], [24, 'D4', 17, 7]
    ]);

    // Ch5 (SID2): Sparkling 50Hz Arp
    patterns[4] = buildPattern(4, 'Sparkle Arp', len, [
      [0, 'E4', 14, 15], [16, 'C4', 15, 7], [24, 'D4', 15, 7]
    ]);

    // Ch6 (SID2): Crisp LFSR Hi-Hat Groove
    const hh = [];
    for (let i = 0; i < 32; i += 2) {
      hh.push([i, 'C5', i % 8 === 6 ? 22 : 21, 1]);
    }
    patterns[5] = buildPattern(5, 'LFSR Hats', len, hh);

    return {
      version: 1,
      title: 'SPACE ODYSSEY 8580',
      author: 'SID64 DEMO CREW',
      year: '2026',
      bpm: 118,
      swing: 0.0,
      chipModel: '8580',
      standard: 'PAL',
      dualSid: true,
      patternLength: len,
      instruments: globalScope.SID64_PRESETS.clonePresets(),
      patterns,
      order: [
        [0, -1, 2, 3, 4, 5],
        [0, 1, 2, 3, 4, 5],
        [0, 1, 2, 3, 4, 5]
      ]
    };
  }

  const DEMOS = [
    { id: 'cyber-runner', title: 'CYBER RUNNER 64 (6581 Action)', create: createCyberRunner64 },
    { id: 'last-ninja', title: 'LAST NINJA SUNSET (6581 Funk)', create: createLastNinjaSunset },
    { id: 'cracktro', title: 'CRACKTRO OVERDRIVE (8580 Demo)', create: createCracktroOverdrive },
    { id: 'space-odyssey', title: 'SPACE ODYSSEY (2SID 6-Ch)', create: createSpaceOdyssey8580 }
  ];

  globalScope.SID64_DEMOS = {
    DEMOS,
    createCyberRunner64,
    createLastNinjaSunset,
    createCracktroOverdrive,
    createSpaceOdyssey8580
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);


/* ==================== src/ui-pianoroll.js ==================== */
/**
 * SID64 Studio — HD Canvas Piano Roll & Automation Lane
 * Synchronized 1:1 with the Tracker pattern rows.
 */
(function (globalScope) {
  'use strict';

  const MIN_MIDI = 24; // C1
  const MAX_MIDI = 96; // C7
  const TOTAL_KEYS = MAX_MIDI - MIN_MIDI + 1;
  const ROW_H = 18;
  const STEP_W = 30;
  const BLACK_SET = new Set([1, 3, 6, 8, 10]);
  const VOICE_COLORS = ['#68e8f8', '#f6d365', '#ff6b8b', '#c084fc', '#7ae582', '#fb923c'];

  class PianoRollView {
    constructor(app) {
      this.app = app;
      this.keysCanvas = document.getElementById('canvas-pr-keys');
      this.gridCanvas = document.getElementById('canvas-pr-grid');
      this.laneCanvas = document.getElementById('canvas-pr-lane');
      this.scrollWrap = document.getElementById('pr-scroll-wrap');
      this.laneScroll = document.getElementById('pr-lane-scroll');
      this.laneLabel = document.getElementById('pr-lane-label');

      this.tool = 'draw'; // 'draw' | 'erase'
      this.snap = 1;
      this.showGhosts = true;
      this.scaleKey = 'chromatic';
      this.rootNote = 9; // A
      this.laneMode = 'vel'; // 'vel' | 'cutoff' | 'pw'

      this.dragState = null;
      this.laneDrawing = false;
      this.hoverKeyMidi = -1;
      this.pressedKeyMidi = -1;

      this._initControls();
      this._bindEvents();
      this.resizeCanvases();

      // Default scroll to middle musical range (C3..C6)
      requestAnimationFrame(() => {
        const targetRow = MAX_MIDI - 72; // C5 near top
        this.scrollWrap.scrollTop = Math.max(0, targetRow * ROW_H);
        this.render();
      });
    }

    _initControls() {
      const scaleSel = document.getElementById('pr-scale');
      const rootSel = document.getElementById('pr-root');
      const model = globalScope.SID64_MODEL;

      scaleSel.innerHTML = '';
      for (const [key, sc] of Object.entries(model.SCALES)) {
        const opt = document.createElement('option');
        opt.value = key;
        opt.textContent = sc.name;
        scaleSel.appendChild(opt);
      }

      rootSel.innerHTML = '';
      model.NOTE_NAMES_CLEAN.forEach((n, idx) => {
        const opt = document.createElement('option');
        opt.value = String(idx);
        opt.textContent = n;
        if (idx === this.rootNote) opt.selected = true;
        rootSel.appendChild(opt);
      });

      document.getElementById('pr-tool-draw').addEventListener('click', () => this.setTool('draw'));
      document.getElementById('pr-tool-erase').addEventListener('click', () => this.setTool('erase'));
      scaleSel.addEventListener('change', (e) => { this.scaleKey = e.target.value; this.render(); });
      rootSel.addEventListener('change', (e) => { this.rootNote = Number(e.target.value); this.render(); });
      document.getElementById('pr-snap').addEventListener('change', (e) => { this.snap = Number(e.target.value); });

      const ghostBtn = document.getElementById('pr-ghost-toggle');
      ghostBtn.addEventListener('click', () => {
        this.showGhosts = !this.showGhosts;
        ghostBtn.classList.toggle('active', this.showGhosts);
        this.render();
      });

      document.getElementById('pr-trans-up').addEventListener('click', () => this.transposePattern(1));
      document.getElementById('pr-trans-dn').addEventListener('click', () => this.transposePattern(-1));
      document.getElementById('pr-oct-up').addEventListener('click', () => this.transposePattern(12));
      document.getElementById('pr-oct-dn').addEventListener('click', () => this.transposePattern(-12));
      document.getElementById('pr-clear-pat').addEventListener('click', () => this.clearActivePattern());

      document.getElementById('pr-lane-mode').addEventListener('change', (e) => {
        this.laneMode = e.target.value;
        const labels = { vel: 'AKZENT', cutoff: 'CUTOFF\n7xx', pw: 'PULS\n8xx' };
        this.laneLabel.textContent = labels[this.laneMode] || 'LANE';
        this.renderLane();
      });
    }

    setTool(t) {
      this.tool = t;
      document.getElementById('pr-tool-draw').classList.toggle('active', t === 'draw');
      document.getElementById('pr-tool-erase').classList.toggle('active', t === 'erase');
      this.gridCanvas.style.cursor = t === 'erase' ? 'not-allowed' : 'crosshair';
    }

    resizeCanvases() {
      const patLen = this.app.song ? (this.app.song.patternLength || 32) : 32;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      const gridW = Math.max(this.scrollWrap.clientWidth || 720, patLen * STEP_W + 24);
      const gridH = TOTAL_KEYS * ROW_H;

      this.gridCanvas.style.width = `${gridW}px`;
      this.gridCanvas.style.height = `${gridH}px`;
      this.gridCanvas.width = Math.round(gridW * dpr);
      this.gridCanvas.height = Math.round(gridH * dpr);

      const keysH = this.scrollWrap.clientHeight || 420;
      this.keysCanvas.style.width = '66px';
      this.keysCanvas.style.height = `${keysH}px`;
      this.keysCanvas.width = Math.round(66 * dpr);
      this.keysCanvas.height = Math.round(keysH * dpr);

      const laneH = 72;
      this.laneCanvas.style.width = `${gridW}px`;
      this.laneCanvas.style.height = `${laneH}px`;
      this.laneCanvas.width = Math.round(gridW * dpr);
      this.laneCanvas.height = Math.round(laneH * dpr);
    }

    _bindEvents() {
      this.scrollWrap.addEventListener('scroll', () => {
        this.laneScroll.scrollLeft = this.scrollWrap.scrollLeft;
        this.renderKeys();
      });

      window.addEventListener('resize', () => {
        if (this.app.activeTab === 'pianoroll') {
          this.resizeCanvases();
          this.render();
        }
      });

      // Vertical Piano Keys Audition
      const keyMidiFromEv = (e) => {
        const rect = this.keysCanvas.getBoundingClientRect();
        const y = (e.clientY - rect.top) + this.scrollWrap.scrollTop;
        const row = Math.floor(y / ROW_H);
        return Math.max(MIN_MIDI, Math.min(MAX_MIDI, MAX_MIDI - row));
      };

      this.keysCanvas.addEventListener('pointerdown', (e) => {
        const midi = keyMidiFromEv(e);
        this.pressedKeyMidi = midi;
        this.app.auditionNote(midi);
        this.renderKeys();
      });
      this.keysCanvas.addEventListener('pointermove', (e) => {
        const midi = keyMidiFromEv(e);
        this.hoverKeyMidi = midi;
        if (this.pressedKeyMidi >= 0 && midi !== this.pressedKeyMidi) {
          this.pressedKeyMidi = midi;
          this.app.auditionNote(midi);
        }
        this.renderKeys();
      });
      const releaseKey = () => {
        if (this.pressedKeyMidi >= 0) {
          this.pressedKeyMidi = -1;
          this.app.releaseAudition();
          this.renderKeys();
        }
      };
      this.keysCanvas.addEventListener('pointerup', releaseKey);
      this.keysCanvas.addEventListener('pointerleave', () => {
        this.hoverKeyMidi = -1;
        releaseKey();
      });

      // Main Grid Mouse/Pointer Editing
      this.gridCanvas.addEventListener('contextmenu', (e) => e.preventDefault());

      const gridPosFromEv = (e) => {
        const rect = this.gridCanvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const rawStep = Math.floor(x / STEP_W);
        const step = Math.floor(rawStep / this.snap) * this.snap;
        const midi = Math.max(MIN_MIDI, Math.min(MAX_MIDI, MAX_MIDI - Math.floor(y / ROW_H)));
        return { x, y, rawStep, step, midi };
      };

      this.gridCanvas.addEventListener('pointerdown', (e) => {
        const pat = this.app.ensureActivePattern();
        if (!pat) return;
        const { x, rawStep, step, midi } = gridPosFromEv(e);
        const patLen = pat.rows.length;
        if (rawStep < 0 || rawStep >= patLen) return;

        const spans = globalScope.SID64_MODEL.patternToSpans(pat);
        const hit = spans.find((sp) =>
          sp.note === midi && rawStep >= sp.start && rawStep < sp.start + sp.length
        );

        // Right-click or Erase tool -> delete note
        if (e.button === 2 || this.tool === 'erase') {
          if (hit) {
            this.app.pushUndo();
            globalScope.SID64_MODEL.deleteNoteSpan(pat, hit.start);
            this.app.onSongMutated();
          }
          return;
        }

        if (hit) {
          const noteRightPx = (hit.start + hit.length) * STEP_W;
          const isResize = (noteRightPx - x) <= 10;
          this.app.pushUndo();
          this.dragState = {
            mode: isResize ? 'resize' : 'move',
            origStart: hit.start,
            curStart: hit.start,
            origLen: hit.length,
            curLen: hit.length,
            origMidi: hit.note,
            curMidi: hit.note,
            inst: hit.inst,
            vel: hit.vel,
            grabOffset: rawStep - hit.start
          };
          this.app.auditionNote(hit.note, hit.inst);
        } else {
          // Create new note
          this.app.pushUndo();
          const instId = this.app.selectedInstId;
          const initLen = Math.max(1, this.snap);
          globalScope.SID64_MODEL.putNoteSpan(pat, step, initLen, midi, instId, 1.0);
          this.dragState = {
            mode: 'create',
            curStart: step,
            curLen: initLen,
            curMidi: midi,
            inst: instId,
            vel: 1.0
          };
          this.app.auditionNote(midi, instId);
          this.app.onSongMutated();
        }
        this.gridCanvas.setPointerCapture(e.pointerId);
      });

      this.gridCanvas.addEventListener('pointermove', (e) => {
        if (!this.dragState) return;
        const pat = this.app.getActivePattern();
        if (!pat) return;
        const patLen = pat.rows.length;
        const { rawStep, midi } = gridPosFromEv(e);
        const ds = this.dragState;

        if (ds.mode === 'create' || ds.mode === 'resize') {
          const newLen = Math.max(1, Math.min(patLen - ds.curStart, (rawStep - ds.curStart) + 1));
          const snappedLen = Math.max(1, Math.ceil(newLen / this.snap) * this.snap);
          if (snappedLen !== ds.curLen) {
            globalScope.SID64_MODEL.deleteNoteSpan(pat, ds.curStart);
            ds.curLen = Math.min(patLen - ds.curStart, snappedLen);
            globalScope.SID64_MODEL.putNoteSpan(pat, ds.curStart, ds.curLen, ds.curMidi, ds.inst, ds.vel);
            this.app.onSongMutated(true);
          }
        } else if (ds.mode === 'move') {
          const newStart = Math.max(0, Math.min(patLen - 1, Math.floor((rawStep - ds.grabOffset) / this.snap) * this.snap));
          if (newStart !== ds.curStart || midi !== ds.curMidi) {
            globalScope.SID64_MODEL.deleteNoteSpan(pat, ds.curStart);
            ds.curStart = newStart;
            if (midi !== ds.curMidi) {
              ds.curMidi = midi;
              this.app.auditionNote(midi, ds.inst);
            }
            globalScope.SID64_MODEL.putNoteSpan(pat, ds.curStart, ds.curLen, ds.curMidi, ds.inst, ds.vel);
            this.app.onSongMutated(true);
          }
        }
      });

      const endDrag = () => {
        if (this.dragState) {
          this.dragState = null;
          this.app.releaseAudition();
          this.app.onSongMutated();
        }
      };
      this.gridCanvas.addEventListener('pointerup', endDrag);
      this.gridCanvas.addEventListener('pointercancel', endDrag);

      // Automation Lane Drawing
      const paintLane = (e) => {
        const pat = this.app.ensureActivePattern();
        if (!pat) return;
        const rect = this.laneCanvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const step = Math.floor(x / STEP_W);
        if (step < 0 || step >= pat.rows.length) return;
        const norm = Math.max(0.02, Math.min(1.0, 1.0 - (y / rect.height)));
        const row = pat.rows[step];

        if (this.laneMode === 'vel') {
          row.vel = Math.round(norm * 100) / 100;
        } else if (this.laneMode === 'cutoff') {
          row.fx = { cmd: 0x7, param: Math.round(norm * 255) };
        } else if (this.laneMode === 'pw') {
          row.fx = { cmd: 0x8, param: Math.round(norm * 255) };
        }
        this.app.onSongMutated(true);
      };

      this.laneCanvas.addEventListener('pointerdown', (e) => {
        this.app.pushUndo();
        this.laneDrawing = true;
        paintLane(e);
      });
      this.laneCanvas.addEventListener('pointermove', (e) => {
        if (this.laneDrawing) paintLane(e);
      });
      window.addEventListener('pointerup', () => {
        if (this.laneDrawing) {
          this.laneDrawing = false;
          this.app.onSongMutated();
        }
      });
    }

    transposePattern(delta) {
      const pat = this.app.getActivePattern();
      if (!pat) return;
      this.app.pushUndo();
      for (const r of pat.rows) {
        if (r.note != null && r.note > 0) {
          r.note = Math.max(MIN_MIDI, Math.min(MAX_MIDI, r.note + delta));
        }
      }
      this.app.onSongMutated();
      this.app.showToast(`Pattern um ${delta > 0 ? '+' : ''}${delta} Halbtöne transponiert`);
    }

    clearActivePattern() {
      const pat = this.app.getActivePattern();
      if (!pat) return;
      this.app.pushUndo();
      for (let i = 0; i < pat.rows.length; i++) {
        pat.rows[i] = { note: null, inst: null, vel: 1.0, fx: null };
      }
      this.app.onSongMutated();
      this.app.showToast('Pattern geleert');
    }

    render() {
      this.renderKeys();
      this.renderGrid();
      this.renderLane();
    }

    renderKeys() {
      const canvas = this.keysCanvas;
      const ctx = canvas.getContext('2d');
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.width / dpr;
      const h = canvas.height / dpr;
      const scrollY = this.scrollWrap.scrollTop;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.fillStyle = '#111633';
      ctx.fillRect(0, 0, w, h);

      const startIdx = Math.max(0, Math.floor(scrollY / ROW_H) - 1);
      const endIdx = Math.min(TOTAL_KEYS - 1, Math.ceil((scrollY + h) / ROW_H) + 1);

      for (let idx = startIdx; idx <= endIdx; idx++) {
        const midi = MAX_MIDI - idx;
        const semi = midi % 12;
        const isBlack = BLACK_SET.has(semi);
        const y = idx * ROW_H - scrollY;

        if (midi === this.pressedKeyMidi) {
          ctx.fillStyle = '#68e8f8';
        } else if (midi === this.hoverKeyMidi) {
          ctx.fillStyle = isBlack ? '#38458a' : '#cfd9ff';
        } else {
          ctx.fillStyle = isBlack ? '#1a214a' : '#dce4ff';
        }
        ctx.fillRect(0, y, w, ROW_H - 1);

        if (isBlack) {
          ctx.fillStyle = '#0e132c';
          ctx.fillRect(0, y, w * 0.62, ROW_H - 1);
        }

        if (semi === 0 || midi === this.pressedKeyMidi || midi === this.hoverKeyMidi) {
          ctx.fillStyle = isBlack ? '#a7b4e0' : '#1b2254';
          ctx.font = 'bold 10px ui-monospace, monospace';
          ctx.textBaseline = 'middle';
          const oct = Math.floor(midi / 12) - 1;
          const lbl = globalScope.SID64_MODEL.NOTE_NAMES_CLEAN[semi] + oct;
          ctx.fillText(lbl, w - 26, y + ROW_H / 2);
        }
      }
      ctx.restore();
    }

    renderGrid() {
      const canvas = this.gridCanvas;
      const ctx = canvas.getContext('2d');
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.width / dpr;
      const h = canvas.height / dpr;
      const song = this.app.song;
      if (!song) return;

      const patLen = song.patternLength || 32;
      const scaleNotes = new Set(globalScope.SID64_MODEL.SCALES[this.scaleKey].notes);
      const activeCh = this.app.activeVoice;
      const orderRow = song.order[this.app.selectedOrder] || [];

      ctx.save();
      ctx.scale(dpr, dpr);

      // 1. Horizontal Pitch Rows
      for (let idx = 0; idx < TOTAL_KEYS; idx++) {
        const midi = MAX_MIDI - idx;
        const semi = midi % 12;
        const isBlack = BLACK_SET.has(semi);
        const inScale = scaleNotes.has((semi - this.rootNote + 12) % 12);
        const y = idx * ROW_H;

        if (this.scaleKey !== 'chromatic' && inScale) {
          ctx.fillStyle = isBlack ? '#141b40' : '#18214f';
        } else {
          ctx.fillStyle = isBlack ? '#0b0f26' : '#101634';
        }
        ctx.fillRect(0, y, w, ROW_H);

        ctx.strokeStyle = semi === 0 ? '#313d7a' : '#19214a';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, y + ROW_H - 0.5);
        ctx.lineTo(w, y + ROW_H - 0.5);
        ctx.stroke();
      }

      // 2. Vertical Step / Beat / Bar Lines
      for (let s = 0; s <= patLen; s++) {
        const x = s * STEP_W + 0.5;
        ctx.strokeStyle = (s % 16 === 0) ? '#5565b8' : ((s % 4 === 0) ? '#2f3a75' : '#182047');
        ctx.lineWidth = (s % 16 === 0) ? 1.5 : 1;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }

      // 3. Ghost Notes from other active SID voices
      if (this.showGhosts) {
        const totalCh = song.dualSid ? 6 : 3;
        for (let ch = 0; ch < totalCh; ch++) {
          if (ch === activeCh) continue;
          const pid = orderRow[ch];
          if (pid == null || pid < 0 || !song.patterns[pid]) continue;
          const spans = globalScope.SID64_MODEL.patternToSpans(song.patterns[pid]);
          ctx.fillStyle = VOICE_COLORS[ch % 6];
          ctx.globalAlpha = 0.18;
          for (const sp of spans) {
            if (sp.note < MIN_MIDI || sp.note > MAX_MIDI) continue;
            const y = (MAX_MIDI - sp.note) * ROW_H + 2;
            ctx.fillRect(sp.start * STEP_W + 1, y, sp.length * STEP_W - 2, ROW_H - 4);
          }
        }
        ctx.globalAlpha = 1.0;
      }

      // 4. Active Pattern Notes
      const pat = this.app.getActivePattern();
      if (pat) {
        const spans = globalScope.SID64_MODEL.patternToSpans(pat);
        const voiceColor = VOICE_COLORS[activeCh % 6];

        for (const sp of spans) {
          if (sp.note < MIN_MIDI || sp.note > MAX_MIDI) continue;
          const inst = song.instruments.find((ins) => ins.id === sp.inst);
          const col = (inst && inst.color) || voiceColor;
          const x = sp.start * STEP_W + 1;
          const y = (MAX_MIDI - sp.note) * ROW_H + 1;
          const bw = Math.max(8, sp.length * STEP_W - 2);
          const bh = ROW_H - 2;

          // Rounded note bar
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.roundRect(x, y, bw, bh, 4);
          ctx.fill();

          // Top HD specular highlight
          ctx.fillStyle = 'rgba(255,255,255,0.28)';
          ctx.fillRect(x + 2, y + 1, bw - 4, 3);

          // Resize grip on right edge
          ctx.fillStyle = 'rgba(10,14,34,0.45)';
          ctx.fillRect(x + bw - 4, y + 3, 2, bh - 6);

          // Note label
          if (bw >= 24) {
            ctx.fillStyle = '#090d21';
            ctx.font = 'bold 10px ui-monospace, monospace';
            ctx.textBaseline = 'middle';
            const lbl = globalScope.SID64_MODEL.midiToName(sp.note).replace('-', '');
            ctx.fillText(lbl, x + 5, y + bh / 2 + 0.5);
          }
        }
      }

      // 5. Playhead Line
      if (this.app.isPlaying) {
        const px = this.app.playRow * STEP_W;
        ctx.fillStyle = 'rgba(122, 229, 130, 0.14)';
        ctx.fillRect(px, 0, STEP_W, h);
        ctx.strokeStyle = '#7ae582';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(px + 1, 0);
        ctx.lineTo(px + 1, h);
        ctx.stroke();
      }

      ctx.restore();
    }

    renderLane() {
      const canvas = this.laneCanvas;
      const ctx = canvas.getContext('2d');
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.width / dpr;
      const h = canvas.height / dpr;
      const song = this.app.song;
      if (!song) return;

      const patLen = song.patternLength || 32;
      const pat = this.app.getActivePattern();

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.fillStyle = '#0c1028';
      ctx.fillRect(0, 0, w, h);

      // Step grid
      for (let s = 0; s <= patLen; s++) {
        ctx.strokeStyle = (s % 4 === 0) ? '#2b3670' : '#171f45';
        ctx.beginPath();
        ctx.moveTo(s * STEP_W + 0.5, 0);
        ctx.lineTo(s * STEP_W + 0.5, h);
        ctx.stroke();
      }

      if (pat) {
        for (let s = 0; s < pat.rows.length; s++) {
          const r = pat.rows[s];
          let norm = null;
          let color = '#f6d365';

          if (this.laneMode === 'vel' && r.note != null && r.note > 0) {
            norm = r.vel != null ? r.vel : 1.0;
            color = '#7ae582';
          } else if (this.laneMode === 'cutoff' && r.fx && r.fx.cmd === 0x7) {
            norm = r.fx.param / 255.0;
            color = '#68e8f8';
          } else if (this.laneMode === 'pw' && r.fx && r.fx.cmd === 0x8) {
            norm = r.fx.param / 255.0;
            color = '#c084fc';
          }

          if (norm != null) {
            const barH = Math.max(4, norm * (h - 8));
            const x = s * STEP_W + 5;
            ctx.fillStyle = color;
            ctx.fillRect(x, h - barH - 2, STEP_W - 10, barH);
          }
        }
      }

      if (this.app.isPlaying) {
        ctx.fillStyle = 'rgba(122, 229, 130, 0.2)';
        ctx.fillRect(this.app.playRow * STEP_W, 0, STEP_W, h);
      }

      ctx.restore();
    }
  }

  globalScope.SID64_PIANOROLL = { PianoRollView };
})(typeof globalThis !== 'undefined' ? globalThis : window);


/* ==================== src/ui-tracker.js ==================== */
/**
 * SID64 Studio — Classic C64 Tracker Pattern Editor
 * GoatTracker / SidWizard style grid synchronized 1:1 with the Piano Roll.
 */
(function (globalScope) {
  'use strict';

  const VOICE_COLORS = ['#68e8f8', '#f6d365', '#ff6b8b', '#c084fc', '#7ae582', '#fb923c'];

  class TrackerView {
    constructor(app) {
      this.app = app;
      this.table = document.getElementById('tracker-table');
      this.scrollEl = document.getElementById('tracker-scroll');

      this.cursorRow = 0;
      this.cursorCh = 0;
      this.stepSize = 1;
      this.followPlayhead = true;

      this._bindControls();
    }

    _bindControls() {
      document.getElementById('trk-step').addEventListener('change', (e) => {
        this.stepSize = Number(e.target.value);
      });
      const followBtn = document.getElementById('trk-follow');
      followBtn.addEventListener('click', () => {
        this.followPlayhead = !this.followPlayhead;
        followBtn.classList.toggle('active', this.followPlayhead);
      });
      document.getElementById('trk-noteoff').addEventListener('click', () => this.enterNoteOff());
      document.getElementById('trk-clear-row').addEventListener('click', () => this.clearCell());
    }

    setCursor(ch, row) {
      const song = this.app.song;
      if (!song) return;
      const maxCh = song.dualSid ? 6 : 3;
      const maxRow = song.patternLength || 32;
      this.cursorCh = Math.max(0, Math.min(maxCh - 1, ch));
      this.cursorRow = (row + maxRow) % maxRow;
      if (this.app.activeVoice !== this.cursorCh) {
        this.app.selectVoice(this.cursorCh);
      } else {
        this.render();
      }
    }

    enterNote(midi) {
      this.app.selectVoice(this.cursorCh);
      const pat = this.app.ensureActivePattern();
      if (!pat) return;
      this.app.pushUndo();
      const row = pat.rows[this.cursorRow];
      row.note = midi;
      row.inst = this.app.selectedInstId;
      row.vel = 1.0;
      this.cursorRow = (this.cursorRow + this.stepSize) % pat.rows.length;
      this.app.onSongMutated();
    }

    enterNoteOff() {
      this.app.selectVoice(this.cursorCh);
      const pat = this.app.ensureActivePattern();
      if (!pat) return;
      this.app.pushUndo();
      pat.rows[this.cursorRow].note = -1;
      pat.rows[this.cursorRow].inst = null;
      this.cursorRow = (this.cursorRow + this.stepSize) % pat.rows.length;
      this.app.onSongMutated();
    }

    clearCell() {
      this.app.selectVoice(this.cursorCh);
      const pat = this.app.getActivePattern();
      if (!pat) return;
      this.app.pushUndo();
      pat.rows[this.cursorRow] = { note: null, inst: null, vel: 1.0, fx: null };
      this.app.onSongMutated();
    }

    promptFxEdit(ch, rowIdx) {
      this.app.selectVoice(ch);
      this.cursorCh = ch;
      this.cursorRow = rowIdx;
      const pat = this.app.ensureActivePattern();
      if (!pat) return;
      const cur = globalScope.SID64_MODEL.formatFx(pat.rows[rowIdx].fx);
      const input = window.prompt(
        'SID FX-Befehl (3 Hex-Zeichen, z.B. 037=Moll-Arp, 442=Vibrato, 780=Cutoff, 840=PW, F80=BPM, leer=löschen):',
        cur === '---' ? '' : cur
      );
      if (input === null) return;
      const clean = input.trim().toUpperCase();
      this.app.pushUndo();
      if (!clean) {
        pat.rows[rowIdx].fx = null;
      } else if (/^[0-9A-F]{3}$/.test(clean)) {
        pat.rows[rowIdx].fx = {
          cmd: parseInt(clean[0], 16),
          param: parseInt(clean.slice(1), 16)
        };
      } else {
        this.app.showToast('Ungültiger Hex-FX (z.B. 037 oder 7A0)');
        return;
      }
      this.app.onSongMutated();
    }

    handleKeyDown(e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); this.setCursor(this.cursorCh, this.cursorRow + 1); return true; }
      if (e.key === 'ArrowUp') { e.preventDefault(); this.setCursor(this.cursorCh, this.cursorRow - 1); return true; }
      if (e.key === 'ArrowRight' || e.key === 'Tab') {
        e.preventDefault();
        const maxCh = this.app.song.dualSid ? 6 : 3;
        this.setCursor((this.cursorCh + 1) % maxCh, this.cursorRow);
        return true;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        const maxCh = this.app.song.dualSid ? 6 : 3;
        this.setCursor((this.cursorCh - 1 + maxCh) % maxCh, this.cursorRow);
        return true;
      }
      if (e.key === 'Delete') { e.preventDefault(); this.clearCell(); return true; }
      if (e.key === 'Backspace' || e.key === '1') { e.preventDefault(); this.enterNoteOff(); return true; }
      if (e.key === 'Enter') { e.preventDefault(); this.promptFxEdit(this.cursorCh, this.cursorRow); return true; }
      return false;
    }

    render() {
      const song = this.app.song;
      if (!song) return;
      const model = globalScope.SID64_MODEL;
      const activeChCount = song.dualSid ? 6 : 3;
      const orderRow = song.order[this.app.selectedOrder] || [];
      const patLen = song.patternLength || 32;

      let html = '<thead><tr><th>ROW</th>';
      for (let ch = 0; ch < activeChCount; ch++) {
        const pid = orderRow[ch];
        const patLbl = (pid != null && pid >= 0) ? `PAT ${model.hex2(pid)}` : 'LEER';
        html += `<th style="color:${VOICE_COLORS[ch]}">SID V${ch + 1} · ${patLbl}</th>`;
      }
      html += '</tr></thead><tbody>';

      for (let r = 0; r < patLen; r++) {
        const isPlay = this.app.isPlaying && this.app.playRow === r;
        const classes = [];
        if (r % 4 === 0) classes.push('beat-row');
        if (r % 16 === 0 && r > 0) classes.push('bar-row');
        if (isPlay) classes.push('playing-row');

        html += `<tr class="${classes.join(' ')}" data-row="${r}">`;
        html += `<td class="trk-row-num">${model.hex2(r)}</td>`;

        for (let ch = 0; ch < activeChCount; ch++) {
          const pid = orderRow[ch];
          const pat = (pid != null && pid >= 0) ? song.patterns[pid] : null;
          const cell = (pat && pat.rows[r]) ? pat.rows[r] : { note: null, inst: null, fx: null };

          const noteStr = model.midiToName(cell.note);
          const noteCls = cell.note === -1 ? 'off' : (cell.note == null ? 'empty' : '');
          const instStr = cell.inst != null ? model.hex2(cell.inst) : '..';
          const fxStr = model.formatFx(cell.fx);
          const fxCls = cell.fx ? '' : 'empty';
          const isCur = (this.cursorCh === ch && this.cursorRow === r);

          html += `<td class="${isCur ? 'trk-cell-active' : ''}" data-ch="${ch}" data-row="${r}">` +
            `<span class="trk-note ${noteCls}">${noteStr}</span>` +
            `<span class="trk-inst">${instStr}</span>` +
            `<span class="trk-fx ${fxCls}">${fxStr}</span>` +
            `</td>`;
        }
        html += '</tr>';
      }
      html += '</tbody>';
      this.table.innerHTML = html;

      // Bind click & double-click for FX
      this.table.querySelectorAll('td[data-ch]').forEach((td) => {
        td.addEventListener('click', () => {
          const ch = Number(td.dataset.ch);
          const row = Number(td.dataset.row);
          this.setCursor(ch, row);
        });
        td.addEventListener('dblclick', () => {
          const ch = Number(td.dataset.ch);
          const row = Number(td.dataset.row);
          this.promptFxEdit(ch, row);
        });
      });

      this.updatePlayheadHighlight();
    }

    updatePlayheadHighlight() {
      const prev = this.table.querySelector('tr.playing-row');
      if (prev) prev.classList.remove('playing-row');
      if (!this.app.isPlaying) return;
      const tr = this.table.querySelector(`tr[data-row="${this.app.playRow}"]`);
      if (tr) {
        tr.classList.add('playing-row');
        if (this.followPlayhead && this.app.activeTab === 'tracker') {
          const top = tr.offsetTop - this.scrollEl.clientHeight * 0.42;
          this.scrollEl.scrollTop = Math.max(0, top);
        }
      }
    }
  }

  globalScope.SID64_TRACKER = { TrackerView };
})(typeof globalThis !== 'undefined' ? globalThis : window);


/* ==================== src/ui-synth.js ==================== */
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


/* ==================== src/ui-mixer.js ==================== */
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


/* ==================== src/app.js ==================== */
/**
 * SID64 Studio HD — Main Application Controller
 * Ties together: Audio Engine, Song Arranger, Instrument Bank, Piano Roll,
 * Tracker, Synth Editor, Mixer/Scopes, Virtual Piano, Web MIDI, File/Export & PWA.
 */
(function (globalScope) {
  'use strict';

  const AUTOSAVE_KEY = 'sid64_studio_autosave_v1';
  const VOICE_COLORS = ['#68e8f8', '#f6d365', '#ff6b8b', '#c084fc', '#7ae582', '#fb923c'];

  // Computer Keyboard -> Semitone Offset mappings (DE QWERTZ & US QWERTY)
  const KBD_MAPS = {
    DE: {
      y: 0, s: 1, x: 2, d: 3, c: 4, v: 5, g: 6, b: 7, h: 8, n: 9, j: 10, m: 11,
      q: 12, '2': 13, w: 14, '3': 15, e: 16, r: 17, '5': 18, t: 19, '6': 20, z: 21, '7': 22, u: 23, i: 24
    },
    US: {
      z: 0, s: 1, x: 2, d: 3, c: 4, v: 5, g: 6, b: 7, h: 8, n: 9, j: 10, m: 11,
      q: 12, '2': 13, w: 14, '3': 15, e: 16, r: 17, '5': 18, t: 19, '6': 20, y: 21, '7': 22, u: 23, i: 24
    }
  };

  class SID64App {
    constructor() {
      this.audio = new globalScope.SID64_AUDIO.SID64AudioController();
      this.history = new globalScope.SID64_MODEL.HistoryManager(60);

      this.song = null;
      this.activeTab = 'pianoroll';
      this.activeVoice = 0;
      this.selectedOrder = 0;
      this.selectedInstId = 1;
      this.instCategory = 'ALL';
      this.instSearch = '';

      this.isPlaying = false;
      this.playMode = 'song';
      this.playOrder = 0;
      this.playRow = 0;
      this.recordMode = false;

      this.octave = 4;
      this.kbdLayout = 'DE';
      this.heldKeys = new Set();
      this.deferredInstallPrompt = null;
      this._toastTimer = null;

      // Subviews
      this.pianoRoll = null;
      this.tracker = null;
      this.synthView = null;
      this.mixerView = null;

      this._init();
    }

    _init() {
      this.pianoRoll = new globalScope.SID64_PIANOROLL.PianoRollView(this);
      this.tracker = new globalScope.SID64_TRACKER.TrackerView(this);
      this.synthView = new globalScope.SID64_SYNTH.SynthEditorView(this);
      this.mixerView = new globalScope.SID64_MIXER.MixerView(this);

      this._populateDemoDropdown();
      this._bindHeaderAndSidebar();
      this._bindGlobalShortcuts();
      this._buildVirtualPiano();
      this._initWebMidi();
      this._initPwa();

      // Audio row-change callback for live playhead sync
      this.audio.onRowChange = (order, row, bpm) => {
        this.playOrder = order;
        this.playRow = row;
        if (this.playMode === 'song' && this.selectedOrder !== order) {
          this.selectedOrder = order;
          this.renderArranger();
          this.renderActivePatBadge();
          if (this.activeTab === 'tracker') this.tracker.render();
        }
        this._updateLcd(order, row, bpm);
        if (this.activeTab === 'pianoroll') {
          this.pianoRoll.renderGrid();
          this.pianoRoll.renderLane();
        } else if (this.activeTab === 'tracker') {
          this.tracker.updatePlayheadHighlight();
        }
      };

      // Load saved draft or default awesome Demo 1 ("CYBER RUNNER 64")
      const restored = this._loadAutoDraft();
      if (restored) {
        const merged = globalScope.SID64_PRESETS.mergeMissingFactoryPresets(restored.instruments);
        restored.instruments = merged.instruments;
        this.loadSongObject(restored, false);
        this.showToast(
          merged.added > 0
            ? `Projekt geladen · +${merged.added} neue C64-Sounds & Drum-Kits hinzugefügt!`
            : 'Letztes Projekt automatisch wiederhergestellt'
        );
      } else {
        this.loadSongObject(globalScope.SID64_DEMOS.createCyberRunner64(), false);
      }

      // First user interaction unlocks Web Audio cleanly
      const unlockOnce = async () => {
        await this.audio.init();
        const badge = document.getElementById('audio-engine-badge');
        badge.textContent = this.audio.mode === 'worklet' ? 'SID DSP: Worklet HD' : 'SID DSP: Offline Engine';
        badge.classList.add('ok');
        window.removeEventListener('pointerdown', unlockOnce);
        window.removeEventListener('keydown', unlockOnce);
      };
      window.addEventListener('pointerdown', unlockOnce);
      window.addEventListener('keydown', unlockOnce);
    }

    // ==================== SONG LIFECYCLE ====================
    loadSongObject(songObj, pushToHistory) {
      if (this.isPlaying) this.stop();
      if (pushToHistory && this.song) this.history.push(this.song);
      this.song = songObj;
      this.selectedOrder = 0;
      this.activeVoice = 0;
      this.selectedInstId = (songObj.instruments[0] && songObj.instruments[0].id) || 1;
      this.playOrder = 0;
      this.playRow = 0;

      this.audio.loadSong(this.song);
      this.mixerView.syncAllToAudio();
      this.mixerView.syncSwingFromSong();
      this.pianoRoll.resizeCanvases();
      this.renderAll();
      this.saveAutoDraft();
    }

    pushUndo() {
      if (this.song) this.history.push(this.song);
    }

    undo() {
      const prev = this.history.undo(this.song);
      if (!prev) { this.showToast('Nichts zum Rückgängigmachen'); return; }
      this.song = prev;
      this.audio.loadSong(this.song);
      this.renderAll();
      this.saveAutoDraft();
      this.showToast('Rückgängig gemacht');
    }

    redo() {
      const next = this.history.redo(this.song);
      if (!next) { this.showToast('Nichts zum Wiederholen'); return; }
      this.song = next;
      this.audio.loadSong(this.song);
      this.renderAll();
      this.saveAutoDraft();
      this.showToast('Wiederhergestellt');
    }

    onSongMutated(lightweight) {
      this.audio.loadSong(this.song);
      if (this.activeTab === 'pianoroll') {
        this.pianoRoll.renderGrid();
        this.pianoRoll.renderLane();
      }
      if (!lightweight) {
        if (this.activeTab === 'tracker') this.tracker.render();
        this.renderArranger();
        this.saveAutoDraft();
      }
    }

    getActivePatternId() {
      const row = this.song.order[this.selectedOrder];
      if (!row) return -1;
      return row[this.activeVoice] != null ? row[this.activeVoice] : -1;
    }

    getActivePattern() {
      const pid = this.getActivePatternId();
      return pid >= 0 ? this.song.patterns[pid] : null;
    }

    ensureActivePattern() {
      let pat = this.getActivePattern();
      if (!pat) {
        const newId = globalScope.SID64_MODEL.getNextPatternId(this.song);
        pat = globalScope.SID64_MODEL.createEmptyPattern(newId, this.song.patternLength, `Stimme ${this.activeVoice + 1}`);
        this.song.patterns[newId] = pat;
        this.song.order[this.selectedOrder][this.activeVoice] = newId;
        this.renderArranger();
        this.renderActivePatBadge();
      }
      return pat;
    }

    getSelectedInstrument() {
      if (!this.song) return null;
      return this.song.instruments.find((i) => i.id === this.selectedInstId) || this.song.instruments[0];
    }

    // ==================== PLAYBACK & AUDITION ====================
    async play(mode) {
      this.playMode = mode || 'song';
      this.isPlaying = true;
      this.playOrder = this.selectedOrder;
      this.playRow = 0;

      document.getElementById('btn-play-song').classList.toggle('active', this.playMode === 'song');
      document.getElementById('btn-play-pat').classList.toggle('active', this.playMode === 'pattern');
      document.querySelector('.brand-led').classList.add('playing');

      this.audio.loadSong(this.song);
      this.mixerView.syncAllToAudio();
      await this.audio.play(this.playMode, this.selectedOrder, 0);
    }

    stop() {
      this.isPlaying = false;
      this.audio.stop();
      document.getElementById('btn-play-song').classList.remove('active');
      document.getElementById('btn-play-pat').classList.remove('active');
      document.querySelector('.brand-led').classList.remove('playing');
      this.pianoRoll.renderGrid();
      this.pianoRoll.renderLane();
      this.tracker.updatePlayheadHighlight();
    }

    async auditionNote(midi, instId) {
      const id = instId != null ? instId : this.selectedInstId;
      const inst = this.song.instruments.find((i) => i.id === id) || this.song.instruments[0];
      await this.audio.noteOn(this.activeVoice, midi, inst, 1.0, null);
      this._highlightVirtualKey(midi, true);
    }

    releaseAudition(midi) {
      this.audio.noteOff(this.activeVoice);
      if (midi != null) this._highlightVirtualKey(midi, false);
      else document.querySelectorAll('.vp-white.active, .vp-black.active').forEach((el) => el.classList.remove('active'));
    }

    // ==================== RENDERING ====================
    renderAll() {
      this._renderHeaderState();
      this.renderVoiceSelector();
      this.renderArranger();
      this.renderActivePatBadge();
      this.renderInstrumentList();
      this.pianoRoll.render();
      this.tracker.render();
      this.synthView.render();
      this.mixerView.renderChannels();
      this._updateLcd(this.selectedOrder, this.playRow, this.song.bpm);
    }

    _renderHeaderState() {
      document.getElementById('input-song-title').value = this.song.title || '';
      document.getElementById('input-bpm').value = this.song.bpm || 128;
      document.getElementById('select-patlen').value = String(this.song.patternLength || 32);

      const chipBtn = document.getElementById('btn-chip-model');
      chipBtn.textContent = `MOS ${this.song.chipModel}`;
      chipBtn.className = `hw-pill ${this.song.chipModel === '6581' ? 'active-cyan' : 'active-amber'}`;

      const stdBtn = document.getElementById('btn-clock-std');
      stdBtn.textContent = this.song.standard === 'PAL' ? 'PAL 50Hz' : 'NTSC 60Hz';

      const dualBtn = document.getElementById('btn-dual-sid');
      dualBtn.textContent = this.song.dualSid ? '2SID · 6CH' : '1SID · 3CH';
      dualBtn.className = `hw-pill ${this.song.dualSid ? 'active-purple' : ''}`;
    }

    _updateLcd(order, row, bpm) {
      const m = globalScope.SID64_MODEL;
      const ordTotal = this.song ? this.song.order.length : 1;
      const patLen = this.song ? (this.song.patternLength || 32) : 32;
      document.getElementById('lcd-order').textContent = `${m.hex2(order)}/${m.hex2(ordTotal - 1)}`;
      document.getElementById('lcd-row').textContent = `${m.hex2(row)}/${m.hex2(patLen)}`;
      if (bpm && document.activeElement.id !== 'input-bpm') {
        document.getElementById('input-bpm').value = Math.round(bpm);
      }
    }

    selectVoice(ch) {
      const maxCh = this.song.dualSid ? 6 : 3;
      this.activeVoice = Math.max(0, Math.min(maxCh - 1, ch));
      this.tracker.cursorCh = this.activeVoice;
      this.renderVoiceSelector();
      this.renderArranger();
      this.renderActivePatBadge();
      if (this.activeTab === 'pianoroll') this.pianoRoll.render();
      if (this.activeTab === 'tracker') this.tracker.render();
    }

    renderVoiceSelector() {
      const wrap = document.getElementById('voice-selector');
      const count = this.song.dualSid ? 6 : 3;
      wrap.innerHTML = '';
      for (let ch = 0; ch < count; ch++) {
        const muted = this.mixerView.voiceState[ch].muted;
        const btn = document.createElement('button');
        btn.className = `voice-pill ${ch === this.activeVoice ? 'active' : ''} ${muted ? 'muted' : ''}`;
        btn.style.setProperty('--v-accent', VOICE_COLORS[ch]);
        btn.innerHTML = `<span class="v-dot" style="background:${VOICE_COLORS[ch]}"></span>V${ch + 1}`;
        btn.title = `SID Stimme ${ch + 1} bearbeiten (Rechtsklick: Mute)`;
        btn.addEventListener('click', () => this.selectVoice(ch));
        btn.addEventListener('contextmenu', (e) => {
          e.preventDefault();
          this.mixerView.toggleMute(ch);
        });
        wrap.appendChild(btn);
      }
    }

    renderActivePatBadge() {
      const pid = this.getActivePatternId();
      const badge = document.getElementById('active-pat-badge');
      badge.textContent = pid >= 0
        ? `V${this.activeVoice + 1} · PAT ${globalScope.SID64_MODEL.hex2(pid)}`
        : `V${this.activeVoice + 1} · LEER`;
    }

    renderArranger() {
      const grid = document.getElementById('arranger-grid');
      const count = this.song.dualSid ? 6 : 3;
      const m = globalScope.SID64_MODEL;
      grid.style.setProperty('--ch-count', String(count));

      let html = `<div class="arr-head"><span>#</span>`;
      for (let c = 0; c < count; c++) {
        html += `<span style="color:${VOICE_COLORS[c]}">V${c + 1}</span>`;
      }
      html += `</div>`;

      this.song.order.forEach((row, oIdx) => {
        const cls = ['arr-row'];
        if (oIdx === this.selectedOrder) cls.push('selected-order');
        if (this.isPlaying && oIdx === this.playOrder) cls.push('playing-order');
        html += `<div class="${cls.join(' ')}">`;
        html += `<span class="arr-ord-num" data-ord="${oIdx}" title="Song-Zeile ${m.hex2(oIdx)} auswählen">${m.hex2(oIdx)}</span>`;
        for (let c = 0; c < count; c++) {
          const pid = row[c];
          const isEmpty = pid == null || pid < 0;
          const isAct = (oIdx === this.selectedOrder && c === this.activeVoice);
          html += `<div class="arr-cell ${isEmpty ? 'empty' : ''} ${isAct ? 'active-cell' : ''}" ` +
            `data-ord="${oIdx}" data-ch="${c}" title="Klick: Auswählen · Mausrad / Rechtsklick: Pattern wechseln">` +
            `${isEmpty ? '--' : m.hex2(pid)}</div>`;
        }
        html += `</div>`;
      });

      grid.innerHTML = html;

      grid.querySelectorAll('.arr-ord-num').forEach((el) => {
        el.addEventListener('click', () => {
          this.selectedOrder = Number(el.dataset.ord);
          this.renderArranger();
          this.renderActivePatBadge();
          this.pianoRoll.render();
          this.tracker.render();
        });
      });

      grid.querySelectorAll('.arr-cell').forEach((cell) => {
        const oIdx = Number(cell.dataset.ord);
        const ch = Number(cell.dataset.ch);

        cell.addEventListener('click', () => {
          this.selectedOrder = oIdx;
          this.selectVoice(ch);
        });

        // Right-click or Wheel cycles pattern ID cleanly
        const cyclePat = (delta) => {
          this.pushUndo();
          const ids = [-1, ...Object.keys(this.song.patterns).map(Number).sort((a, b) => a - b)];
          const cur = this.song.order[oIdx][ch] != null ? this.song.order[oIdx][ch] : -1;
          const idx = Math.max(0, ids.indexOf(cur));
          const next = ids[(idx + delta + ids.length) % ids.length];
          this.song.order[oIdx][ch] = next;
          this.selectedOrder = oIdx;
          this.activeVoice = ch;
          this.onSongMutated();
          this.renderActivePatBadge();
        };

        cell.addEventListener('contextmenu', (e) => {
          e.preventDefault();
          cyclePat(1);
        });
        cell.addEventListener('wheel', (e) => {
          e.preventDefault();
          cyclePat(e.deltaY > 0 ? -1 : 1);
        }, { passive: false });
      });
    }

    renderInstrumentList() {
      const list = document.getElementById('inst-list');
      const m = globalScope.SID64_MODEL;
      const insts = this.song.instruments || [];
      document.getElementById('inst-count').textContent = String(insts.length);

      const wfLabel = (wf) => {
        const parts = [];
        if (wf & 0x10) parts.push('T');
        if (wf & 0x20) parts.push('S');
        if (wf & 0x40) parts.push('P');
        if (wf & 0x80) parts.push('N');
        return parts.join('+') || 'P';
      };

      const q = (this.instSearch || '').trim().toLowerCase();
      const filtered = insts.filter((i) => {
        if (this.instCategory !== 'ALL' && i.category !== this.instCategory) return false;
        if (q && !i.name.toLowerCase().includes(q) && !(i.category || '').toLowerCase().includes(q)) return false;
        return true;
      });

      list.innerHTML = '';
      filtered.forEach((ins) => {
        const item = document.createElement('div');
        item.className = `inst-item ${ins.id === this.selectedInstId ? 'selected' : ''}`;
        item.innerHTML = `
          <span class="inst-dot" style="background:${ins.color || '#68e8f8'}"></span>
          <span class="inst-num">${m.hex2(ins.id)}</span>
          <span class="inst-name">${ins.name}</span>
          <span class="inst-wf-tag">${wfLabel(ins.waveform)}</span>
          <button class="inst-play-btn" title="Sound vorhören">▶</button>
        `;
        item.addEventListener('click', (e) => {
          if (e.target.closest('.inst-play-btn')) return;
          this.selectInstrument(ins.id);
        });
        item.addEventListener('dblclick', () => {
          this.selectInstrument(ins.id);
          this.switchTab('synth');
        });
        const pBtn = item.querySelector('.inst-play-btn');
        pBtn.addEventListener('pointerdown', (e) => {
          e.stopPropagation();
          this.selectInstrument(ins.id);
          const previewMidi = ins.category === 'Bass' ? 45 : (ins.category === 'Drums' ? 48 : 60);
          this.auditionNote(previewMidi, ins.id);
        });
        pBtn.addEventListener('pointerup', () => this.releaseAudition());
        pBtn.addEventListener('pointerleave', () => this.releaseAudition());

        list.appendChild(item);
      });

      const active = this.getSelectedInstrument();
      if (active) {
        document.getElementById('lbl-active-inst').textContent = `${m.hex2(active.id)} · ${active.name}`;
      }
    }

    selectInstrument(id) {
      this.selectedInstId = id;
      this.renderInstrumentList();
      this.synthView.render();
    }

    switchTab(tab) {
      this.activeTab = tab;
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
      document.querySelectorAll('.editor-view').forEach((v) => v.classList.toggle('active', v.id === `view-${tab}`));

      if (tab === 'pianoroll') {
        this.pianoRoll.resizeCanvases();
        this.pianoRoll.render();
      } else if (tab === 'tracker') {
        this.tracker.render();
      } else if (tab === 'synth') {
        this.synthView.render();
      } else if (tab === 'mixer') {
        this.mixerView.renderChannels();
      }
    }

    // ==================== BIND UI CONTROLS ====================
    _populateDemoDropdown() {
      const sel = document.getElementById('select-demo');
      globalScope.SID64_DEMOS.DEMOS.forEach((d) => {
        const opt = document.createElement('option');
        opt.value = d.id;
        opt.textContent = `♫ ${d.title}`;
        sel.appendChild(opt);
      });
      sel.addEventListener('change', () => {
        const d = globalScope.SID64_DEMOS.DEMOS.find((x) => x.id === sel.value);
        if (d) {
          this.loadSongObject(d.create(), true);
          this.showToast(`Demo geladen: ${d.title}`);
        }
        sel.value = '';
      });
    }

    _bindHeaderAndSidebar() {
      // Tabs
      document.querySelectorAll('.tab-btn').forEach((btn) => {
        btn.addEventListener('click', () => this.switchTab(btn.dataset.tab));
      });

      // Song Title
      document.getElementById('input-song-title').addEventListener('input', (e) => {
        this.song.title = e.target.value;
        this.saveAutoDraft();
      });

      // Transport
      document.getElementById('btn-play-song').addEventListener('click', () => this.play('song'));
      document.getElementById('btn-play-pat').addEventListener('click', () => this.play('pattern'));
      document.getElementById('btn-stop').addEventListener('click', () => this.stop());
      document.getElementById('btn-record').addEventListener('click', () => {
        this.recordMode = !this.recordMode;
        document.getElementById('btn-record').classList.toggle('active', this.recordMode);
        this.showToast(this.recordMode ? 'Step-Aufnahme AKTIV (Tastatur / MIDI)' : 'Step-Aufnahme AUS');
      });

      // BPM & Pattern Length
      document.getElementById('input-bpm').addEventListener('change', (e) => {
        const v = Math.max(40, Math.min(240, Number(e.target.value) || 128));
        this.song.bpm = v;
        e.target.value = v;
        this.audio.setConfig({ bpm: v });
        this.saveAutoDraft();
      });

      document.getElementById('select-patlen').addEventListener('change', (e) => {
        const newLen = Number(e.target.value);
        this.pushUndo();
        globalScope.SID64_MODEL.resizeSongPatterns(this.song, newLen);
        this.audio.loadSong(this.song);
        this.pianoRoll.resizeCanvases();
        this.renderAll();
        this.showToast(`Pattern-Länge auf ${newLen} Steps gesetzt`);
      });

      // C64 Hardware Switches
      document.getElementById('btn-chip-model').addEventListener('click', () => {
        this.song.chipModel = this.song.chipModel === '6581' ? '8580' : '6581';
        this.audio.setConfig({ chipModel: this.song.chipModel });
        this._renderHeaderState();
        this.saveAutoDraft();
        this.showToast(this.song.chipModel === '6581'
          ? 'MOS 6581 (Warm, analoger Brotkasten-Sound)'
          : 'MOS 8580 (Klar, brillanter C64C-Sound)');
      });

      document.getElementById('btn-clock-std').addEventListener('click', () => {
        this.song.standard = this.song.standard === 'PAL' ? 'NTSC' : 'PAL';
        this.audio.setConfig({ standard: this.song.standard });
        this._renderHeaderState();
        this.saveAutoDraft();
        this.showToast(`SID Takt: ${this.song.standard === 'PAL' ? 'PAL 50Hz' : 'NTSC 60Hz'}`);
      });

      document.getElementById('btn-dual-sid').addEventListener('click', () => {
        this.pushUndo();
        this.song.dualSid = !this.song.dualSid;
        // Ensure every order row has 6 slots
        this.song.order.forEach((row) => {
          while (row.length < 6) row.push(-1);
        });
        this.audio.loadSong(this.song);
        if (!this.song.dualSid && this.activeVoice >= 3) this.activeVoice = 0;
        this.renderAll();
        this.saveAutoDraft();
        this.showToast(this.song.dualSid ? 'Dual-SID aktiv (6 Stimmen!)' : 'Original 1SID Modus (3 Stimmen)');
      });

      // Undo / Redo
      document.getElementById('btn-undo').addEventListener('click', () => this.undo());
      document.getElementById('btn-redo').addEventListener('click', () => this.redo());

      // CRT Mode & Keyboard Layout & Help
      document.getElementById('btn-crt-toggle').addEventListener('click', (e) => {
        const on = document.body.classList.toggle('crt-mode');
        e.target.classList.toggle('active', on);
      });
      document.getElementById('btn-kbd-layout').addEventListener('click', (e) => {
        this.kbdLayout = this.kbdLayout === 'DE' ? 'US' : 'DE';
        e.target.textContent = this.kbdLayout;
        this._buildVirtualPiano();
        this.showToast(`Tastaturlayout: ${this.kbdLayout === 'DE' ? 'Deutsch (QWERTZ)' : 'US (QWERTY)'}`);
      });

      // Modals
      document.getElementById('btn-help').addEventListener('click', () => {
        document.getElementById('modal-help').classList.remove('hidden');
      });
      document.getElementById('btn-song-info').addEventListener('click', () => {
        document.getElementById('meta-title').value = this.song.title || '';
        document.getElementById('meta-author').value = this.song.author || '';
        document.getElementById('meta-year').value = this.song.year || '';
        document.getElementById('modal-info').classList.remove('hidden');
      });
      document.getElementById('btn-save-meta').addEventListener('click', () => {
        this.song.title = document.getElementById('meta-title').value.trim() || 'UNTITLED';
        this.song.author = document.getElementById('meta-author').value.trim() || 'SID ARTIST';
        this.song.year = document.getElementById('meta-year').value.trim() || '2026';
        this._renderHeaderState();
        this.saveAutoDraft();
        document.getElementById('modal-info').classList.add('hidden');
        this.showToast('Song-Infos gespeichert');
      });
      document.querySelectorAll('.modal-close').forEach((btn) => {
        btn.addEventListener('click', () => document.getElementById(btn.dataset.close).classList.add('hidden'));
      });
      document.querySelectorAll('.modal-backdrop').forEach((bd) => {
        bd.addEventListener('click', (e) => {
          if (e.target === bd) bd.classList.add('hidden');
        });
      });

      // Project Actions (New, Open, Save, Export WAV, Export MIDI)
      document.getElementById('btn-new-song').addEventListener('click', () => {
        if (confirm('Neuen leeren C64-Song starten? (Du kannst vorher mit „Speichern“ sichern)')) {
          this.loadSongObject(globalScope.SID64_MODEL.createBlankSong(), true);
          this.showToast('Neuer leerer Song erstellt');
        }
      });
      document.getElementById('btn-save-song').addEventListener('click', () => this.saveProjectFile());
      document.getElementById('btn-open-song').addEventListener('click', () => {
        document.getElementById('file-open-input').click();
      });
      document.getElementById('file-open-input').addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const parsed = JSON.parse(reader.result);
            if (!parsed || !parsed.patterns || !parsed.order) throw new Error('Ungültiges Format');
            const merged = globalScope.SID64_PRESETS.mergeMissingFactoryPresets(parsed.instruments);
            parsed.instruments = merged.instruments;
            this.loadSongObject(parsed, true);
            this.showToast(`Projekt geladen: ${parsed.title || file.name}`);
          } catch (err) {
            this.showToast('Fehler beim Laden der Datei!');
          }
        };
        reader.readAsText(file);
        e.target.value = '';
      });
      document.getElementById('btn-export-wav').addEventListener('click', () => this.exportWav());
      document.getElementById('btn-export-midi').addEventListener('click', () => this.exportMidi());

      // Arranger Row & Pattern Buttons
      document.getElementById('btn-order-add').addEventListener('click', () => {
        this.pushUndo();
        this.song.order.splice(this.selectedOrder + 1, 0, [-1, -1, -1, -1, -1, -1]);
        this.selectedOrder++;
        this.onSongMutated();
      });
      document.getElementById('btn-order-dup').addEventListener('click', () => {
        this.pushUndo();
        const copy = [...this.song.order[this.selectedOrder]];
        this.song.order.splice(this.selectedOrder + 1, 0, copy);
        this.selectedOrder++;
        this.onSongMutated();
      });
      document.getElementById('btn-order-del').addEventListener('click', () => {
        if (this.song.order.length <= 1) return;
        this.pushUndo();
        this.song.order.splice(this.selectedOrder, 1);
        this.selectedOrder = Math.max(0, Math.min(this.selectedOrder, this.song.order.length - 1));
        this.onSongMutated();
      });
      document.getElementById('btn-pat-new').addEventListener('click', () => {
        this.pushUndo();
        const nid = globalScope.SID64_MODEL.getNextPatternId(this.song);
        this.song.patterns[nid] = globalScope.SID64_MODEL.createEmptyPattern(nid, this.song.patternLength, `Pat ${globalScope.SID64_MODEL.hex2(nid)}`);
        this.song.order[this.selectedOrder][this.activeVoice] = nid;
        this.onSongMutated();
        this.renderActivePatBadge();
        this.showToast(`Neues Pattern ${globalScope.SID64_MODEL.hex2(nid)} erstellt`);
      });
      document.getElementById('btn-pat-clone').addEventListener('click', () => {
        const cur = this.getActivePattern();
        if (!cur) return;
        this.pushUndo();
        const nid = globalScope.SID64_MODEL.getNextPatternId(this.song);
        const clone = JSON.parse(JSON.stringify(cur));
        clone.id = nid;
        clone.name = `${cur.name} (Kopie)`;
        this.song.patterns[nid] = clone;
        this.song.order[this.selectedOrder][this.activeVoice] = nid;
        this.onSongMutated();
        this.renderActivePatBadge();
        this.showToast(`Pattern als ${globalScope.SID64_MODEL.hex2(nid)} geklont`);
      });

      // Instrument Bank Search, Filter & Add/Duplicate
      document.getElementById('inst-search').addEventListener('input', (e) => {
        this.instSearch = e.target.value;
        this.renderInstrumentList();
      });
      document.querySelectorAll('#inst-cat-filter .cat-pill').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.instCategory = btn.dataset.cat;
          document.querySelectorAll('#inst-cat-filter .cat-pill').forEach((b) => b.classList.toggle('active', b === btn));
          this.renderInstrumentList();
        });
      });
      document.getElementById('btn-inst-add').addEventListener('click', () => {
        this.pushUndo();
        const maxId = this.song.instruments.reduce((acc, i) => Math.max(acc, i.id), 0);
        const neu = globalScope.SID64_PRESETS.makeInst(maxId + 1, {
          name: `Eigener SID ${maxId + 1}`,
          category: 'Lead',
          color: VOICE_COLORS[(maxId + 1) % 6]
        });
        this.song.instruments.push(neu);
        this.audio.updateInstruments(this.song.instruments);
        this.selectInstrument(neu.id);
        this.switchTab('synth');
        this.saveAutoDraft();
      });
      document.getElementById('btn-inst-dup').addEventListener('click', () => {
        const cur = this.getSelectedInstrument();
        if (!cur) return;
        this.pushUndo();
        const maxId = this.song.instruments.reduce((acc, i) => Math.max(acc, i.id), 0);
        const copy = JSON.parse(JSON.stringify(cur));
        copy.id = maxId + 1;
        copy.name = `${cur.name} II`;
        this.song.instruments.push(copy);
        this.audio.updateInstruments(this.song.instruments);
        this.selectInstrument(copy.id);
        this.saveAutoDraft();
      });

      // Virtual Keyboard Dock Toggle & Octave
      document.getElementById('btn-toggle-kbd').addEventListener('click', (e) => {
        const dock = document.getElementById('keyboard-dock');
        const collapsed = dock.classList.toggle('collapsed');
        e.target.textContent = collapsed ? '▲ Tastatur anzeigen' : '▼ Tastatur ausblenden';
        this.pianoRoll.resizeCanvases();
        this.pianoRoll.render();
      });
      document.getElementById('btn-oct-down').addEventListener('click', () => {
        this.octave = Math.max(1, this.octave - 1);
        document.getElementById('lbl-octave').textContent = String(this.octave);
        this._buildVirtualPiano();
      });
      document.getElementById('btn-oct-up').addEventListener('click', () => {
        this.octave = Math.min(6, this.octave + 1);
        document.getElementById('lbl-octave').textContent = String(this.octave);
        this._buildVirtualPiano();
      });
    }

    // ==================== VIRTUAL KEYBOARD & SHORTCUTS ====================
    _buildVirtualPiano() {
      const container = document.getElementById('virtual-piano');
      container.innerHTML = '';
      const startMidi = (this.octave + 1) * 12; // C of current octave
      const totalOctaves = 3;
      const blackOffsets = new Set([1, 3, 6, 8, 10]);

      // Reverse lookup keyboard shortcut hint
      const map = KBD_MAPS[this.kbdLayout];
      const semiToKey = {};
      for (const [k, s] of Object.entries(map)) {
        semiToKey[s] = k.toUpperCase();
      }

      const whites = [];
      for (let i = 0; i <= totalOctaves * 12; i++) {
        const midi = startMidi + i;
        if (!blackOffsets.has(midi % 12)) {
          whites.push({ midi, semi: i });
        }
      }

      const whiteCount = whites.length;
      whites.forEach((w, idx) => {
        const el = document.createElement('div');
        el.className = 'vp-white';
        el.dataset.midi = String(w.midi);
        const noteLbl = (w.midi % 12 === 0) ? `C${Math.floor(w.midi / 12) - 1}` : '';
        const kHint = semiToKey[w.semi] || '';
        el.innerHTML = `<span>${kHint}</span><span style="opacity:.6">${noteLbl}</span>`;
        this._bindVirtualKeyEvents(el, w.midi);
        container.appendChild(el);

        // Place black key right after if applicable
        const nextMidi = w.midi + 1;
        if (blackOffsets.has(nextMidi % 12) && idx < whiteCount - 1) {
          const bk = document.createElement('div');
          bk.className = 'vp-black';
          bk.dataset.midi = String(nextMidi);
          const leftPct = ((idx + 0.68) / whiteCount) * 100;
          bk.style.left = `calc(${leftPct}% + 4px)`;
          bk.textContent = semiToKey[w.semi + 1] || '';
          this._bindVirtualKeyEvents(bk, nextMidi);
          container.appendChild(bk);
        }
      });
    }

    _bindVirtualKeyEvents(el, midi) {
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.triggerInputNote(midi);
      });
      const up = () => this.releaseAudition(midi);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointerleave', up);
    }

    _highlightVirtualKey(midi, on) {
      const el = document.querySelector(`#virtual-piano [data-midi="${midi}"]`);
      if (el) el.classList.toggle('active', on);
    }

    triggerInputNote(midi) {
      this.auditionNote(midi);
      if (this.activeTab === 'tracker' || this.recordMode) {
        this.tracker.enterNote(midi);
      }
    }

    _bindGlobalShortcuts() {
      window.addEventListener('keydown', (e) => {
        if (globalScope.SID64_AUTH && globalScope.SID64_AUTH.isLocked()) {
          if (e.key === 'Escape') {
            const pm = document.getElementById('modal-privacy');
            if (pm) pm.classList.add('hidden');
          }
          return;
        }
        const tag = (e.target && e.target.tagName) || '';
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

        if (e.key === 'F1') {
          e.preventDefault();
          document.getElementById('modal-help').classList.toggle('hidden');
          return;
        }
        if (e.key === 'Escape') {
          document.querySelectorAll('.modal-backdrop').forEach((m) => m.classList.add('hidden'));
          if (this.isPlaying) this.stop();
          return;
        }
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
          e.preventDefault(); this.undo(); return;
        }
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
          e.preventDefault(); this.redo(); return;
        }
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
          e.preventDefault(); this.saveProjectFile(); return;
        }
        if (e.altKey && ['1', '2', '3', '4'].includes(e.key)) {
          e.preventDefault();
          const tabs = ['pianoroll', 'tracker', 'synth', 'mixer'];
          this.switchTab(tabs[Number(e.key) - 1]);
          return;
        }
        if (e.code === 'Space') {
          e.preventDefault();
          if (this.isPlaying) this.stop();
          else this.play(e.shiftKey ? 'pattern' : 'song');
          return;
        }
        if (e.key === 'F3') {
          e.preventDefault();
          document.getElementById('btn-oct-down').click();
          return;
        }
        if (e.key === 'F4') {
          e.preventDefault();
          document.getElementById('btn-oct-up').click();
          return;
        }

        // Tracker navigation
        if (this.activeTab === 'tracker') {
          if (this.tracker.handleKeyDown(e)) return;
        }

        // Musical computer keyboard input
        if (!e.ctrlKey && !e.metaKey && !e.altKey) {
          const k = e.key.toLowerCase();
          const map = KBD_MAPS[this.kbdLayout];
          if (map[k] != null && !this.heldKeys.has(k)) {
            e.preventDefault();
            this.heldKeys.add(k);
            const midi = (this.octave + 1) * 12 + map[k];
            this.triggerInputNote(midi);
          }
        }
      });

      window.addEventListener('keyup', (e) => {
        const k = e.key.toLowerCase();
        if (this.heldKeys.has(k)) {
          this.heldKeys.delete(k);
          const map = KBD_MAPS[this.kbdLayout];
          if (map[k] != null) {
            const midi = (this.octave + 1) * 12 + map[k];
            this.releaseAudition(midi);
          }
        }
      });
    }

    // ==================== WEB MIDI (CHROMEBOOK USB MIDI) ====================
    _initWebMidi() {
      const badge = document.getElementById('midi-status');
      if (!navigator.requestMIDIAccess) {
        badge.textContent = 'MIDI: N/A';
        return;
      }
      navigator.requestMIDIAccess().then((access) => {
        const attach = () => {
          let count = 0;
          for (const input of access.inputs.values()) {
            count++;
            input.onmidimessage = (msg) => {
              const [status, data1, data2] = msg.data;
              const cmd = status & 0xF0;
              if (cmd === 0x90 && data2 > 0) {
                this.triggerInputNote(data1);
              } else if (cmd === 0x80 || (cmd === 0x90 && data2 === 0)) {
                this.releaseAudition(data1);
              }
            };
          }
          badge.textContent = count > 0 ? `MIDI: ${count} Gerät(e)` : 'MIDI: Bereit';
          badge.classList.toggle('ok', count > 0);
        };
        attach();
        access.onstatechange = attach;
      }).catch(() => {
        badge.textContent = 'MIDI: Aus';
      });
    }

    // ==================== FILE SAVE, WAV & MIDI EXPORT ====================
    _downloadBlob(blob, filename) {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    }

    _safeFilename(ext) {
      const base = (this.song.title || 'sid64-song')
        .toLowerCase()
        .replace(/[^a-z0-9äöüß_-]+/gi, '-')
        .replace(/^-+|-+$/g, '') || 'sid64-song';
      return `${base}.${ext}`;
    }

    async saveProjectFile() {
      const json = JSON.stringify(this.song, null, 2);
      const fname = this._safeFilename('sid64.json');

      if (window.showSaveFilePicker) {
        try {
          const handle = await window.showSaveFilePicker({
            suggestedName: fname,
            types: [{ description: 'SID64 Studio Projekt', accept: { 'application/json': ['.sid64', '.json'] } }]
          });
          const writable = await handle.createWritable();
          await writable.write(json);
          await writable.close();
          this.showToast(`Gespeichert: ${handle.name}`);
          return;
        } catch (err) {
          if (err && err.name === 'AbortError') return;
        }
      }
      this._downloadBlob(new Blob([json], { type: 'application/json' }), fname);
      this.showToast(`Projekt heruntergeladen: ${fname}`);
    }

    exportWav() {
      this.showToast('Rendere HD WAV-Audio über SID DSP Engine…');
      setTimeout(() => {
        try {
          const blob = this.audio.renderSongToWav(this.song, this.mixerView.getMixerConfig(), 1);
          const fname = this._safeFilename('wav');
          this._downloadBlob(blob, fname);
          this.showToast(`HD WAV exportiert: ${fname}`);
        } catch (err) {
          console.error(err);
          this.showToast('Fehler beim WAV-Export!');
        }
      }, 40);
    }

    exportMidi() {
      try {
        const blob = globalScope.SID64_MODEL.exportSongToMidi(this.song);
        const fname = this._safeFilename('mid');
        this._downloadBlob(blob, fname);
        this.showToast(`MIDI exportiert: ${fname}`);
      } catch (err) {
        console.error(err);
        this.showToast('Fehler beim MIDI-Export!');
      }
    }

    // ==================== AUTOSAVE & CHROMEBOOK PWA ====================
    saveAutoDraft() {
      try {
        localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(this.song));
        const st = document.getElementById('autosave-status');
        if (st) st.textContent = 'GESPEICHERT · READY.';
      } catch (_) {}
    }

    _loadAutoDraft() {
      try {
        const raw = localStorage.getItem(AUTOSAVE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        return (parsed && parsed.patterns && parsed.order && parsed.instruments) ? parsed : null;
      } catch (_) {
        return null;
      }
    }

    _initPwa() {
      if ('serviceWorker' in navigator && location.protocol !== 'file:') {
        navigator.serviceWorker.register('./sw.js').catch(() => {});
      }

      const installBtn = document.getElementById('btn-install-pwa');
      window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        this.deferredInstallPrompt = e;
        installBtn.classList.remove('hidden');
      });

      installBtn.addEventListener('click', async () => {
        if (!this.deferredInstallPrompt) return;
        this.deferredInstallPrompt.prompt();
        const choice = await this.deferredInstallPrompt.userChoice;
        if (choice.outcome === 'accepted') {
          this.showToast('SID64 Studio wird als Chromebook-App installiert!');
        }
        this.deferredInstallPrompt = null;
        installBtn.classList.add('hidden');
      });

      // ChromeOS File Handling API (open .sid64 files directly from Chromebook Files app)
      if ('launchQueue' in window) {
        window.launchQueue.setConsumer(async (launchParams) => {
          if (!launchParams.files || !launchParams.files.length) return;
          try {
            const file = await launchParams.files[0].getFile();
            const text = await file.text();
            const parsed = JSON.parse(text);
            if (parsed && parsed.patterns && parsed.order) {
              this.loadSongObject(parsed, true);
              this.showToast(`Geöffnet: ${file.name}`);
            }
          } catch (_) {}
        });
      }
    }

    showToast(msg) {
      const el = document.getElementById('toast');
      el.textContent = msg;
      el.classList.remove('hidden');
      clearTimeout(this._toastTimer);
      this._toastTimer = setTimeout(() => el.classList.add('hidden'), 2800);
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    globalScope.sid64App = new SID64App();
  });
})(typeof globalThis !== 'undefined' ? globalThis : window);

