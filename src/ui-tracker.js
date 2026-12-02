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
