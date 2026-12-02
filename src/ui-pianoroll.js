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
