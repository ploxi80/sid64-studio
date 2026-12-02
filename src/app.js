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
