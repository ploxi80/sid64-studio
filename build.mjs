#!/usr/bin/env node
/**
 * SID64 Studio — Zero-Dependency Bundler
 * Concatenates modular src/*.js files in exact dependency order into app.bundle.js
 * so SID64 Studio runs seamlessly both as a Chromebook PWA (http/https)
 * AND directly offline via file:// from the Chromebook Files app!
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const ORDER = [
  'src/auth-splash.js',
  'src/sid-dsp.js',
  'src/audio-engine.js',
  'src/presets.js',
  'src/song-model.js',
  'src/demos.js',
  'src/ui-pianoroll.js',
  'src/ui-tracker.js',
  'src/ui-synth.js',
  'src/ui-mixer.js',
  'src/app.js'
];

let out = '/* SID64 Studio HD — Generated Bundle (Do not edit directly; edit src/*.js and run node build.mjs) */\n';
for (const rel of ORDER) {
  const full = path.join(ROOT, rel);
  const src = fs.readFileSync(full, 'utf8');
  out += `\n/* ==================== ${rel} ==================== */\n`;
  out += src + '\n';
}

fs.writeFileSync(path.join(ROOT, 'app.bundle.js'), out, 'utf8');
console.log(`Bundled ${ORDER.length} modules -> app.bundle.js (${(out.length / 1024).toFixed(1)} KB)`);
