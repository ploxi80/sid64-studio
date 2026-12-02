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
