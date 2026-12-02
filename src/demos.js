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
