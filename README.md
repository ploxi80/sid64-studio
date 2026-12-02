# SID64 Studio HD — C64 SID Musikprogramm für Chromebooks

Ein vollständiges, eigenständiges **Commodore 64 SID Musikstudio** im modernen HD-Design, speziell für **Chromebooks (ChromeOS)** entwickelt.

## Highlights & Features

- **Echte MOS 6581 & MOS 8580 SID Audio-Engine**:
  - 24-Bit Phasenakkumulator (2× intern übersampelt für glasklaren HD-Klang ohne lästiges Aliasing)
  - Alle originalen SID-Wellenformen (**Triangle, Sawtooth, Pulse mit 12-Bit PWM, echter 23-Bit LFSR Noise**) sowie **Kombinationswellenformen**, **Ring-Modulation** und **Hard Sync**
  - Originalgetreue **16-stufige SID Hardware-ADSR-Hüllkurve**
  - **Multimode-Filter (LP / BP / HP)** pro Instrument und als **Master SID Chip Filter** mit umschaltbarer **6581 (warm/analog)** & **8580 (klar/brillant)** Charakteristik
  - **50Hz PAL / 60Hz NTSC Frame-Engine** für echte C64 Chiptune-Arpeggios und Frame-für-Frame **Wavetable-Drums** (Kick, Snare, Hi-Hat auf einer einzigen SID-Stimme!)
  - **1SID (3 Stimmen authentisch)** & **2SID (6 Stimmen Dual-SID)** umschaltbar
- **26 klassische C64-Sounds von damals** (Hubbard PWM Bass, 6581 Acid Bass, Hülsbeck Power Lead, Galway Sync Lead, 50Hz Chiptune Arps, SID Punch Kick, Crisp Snare, LFSR Hi-Hats, RingMod Bells, Retro FX) + voller **SID Synthesizer Designer**
- **HD Piano Roll & C64 Tracker 100% synchron**:
  - **Piano Roll**: Noten zeichnen, verschieben, verlängern, Tonleiter-Hilfe, Ghost-Notes anderer Stimmen, Transponieren und Automations-Spur (Akzent, Filter Cutoff `7xx`, Pulsbreite `8xx`)
  - **Tracker**: Klassisches GoatTracker/SidWizard-Raster mit Hex-FX (`0xy` Arp, `1/2xx` Slide, `3xx` Porta, `4xy` Vibrato, `7xx` Filter, `8xx` PW, `Cxx` Vol, `Fxx` BPM)
  - **Song Arranger / Orderlist**: Patterns frei auf Stimmen und Takte verteilen, klonen, neu anlegen
- **Mixer & Live HD Oszilloskope**: Einzel-Oszilloskop pro Stimme, Master-Oszilloskop, Mute/Solo/Filter-Routing, 100% C64-MONO-Schalter, Retro Stereo Echo & Swing
- **4 fertige C64 Demo-Songs** direkt spielbereit (*CYBER RUNNER 64*, *LAST NINJA SUNSET*, *CRACKTRO OVERDRIVE*, *SPACE ODYSSEY 8580*)
- **Chromebook-Ready**:
  - **Installierbare ChromeOS-App (PWA)** mit Offline-Support & App-Icon im Regal
  - Spielbar über **Chromebook-Tastatur** (DE QWERTZ & US QWERTY), **Touchscreen-Klaviatur** und **USB-MIDI-Keyboards**
  - **HD WAV Audio-Export** (16-Bit 44.1 kHz Stereo), **Standard-MIDI-Export (.mid)**, Projekt speichern/laden (`.sid64.json`) und automatische Sicherung

## Starten auf dem Chromebook

### Option 1: Als echte native Chromebook-App (Empfohlen — PWA)
Im Linux-Terminal auf dem Chromebook:
```bash
chmod +x start-chromebook.sh
./start-chromebook.sh
```
Danach in Chrome **`http://localhost:6464`** öffnen und oben rechts in der Adressleiste (oder in der App-Leiste) auf **„App installieren“** klicken. Danach startet **SID64 Studio** wie eine native App direkt aus dem Chromebook-App-Launcher — auch komplett offline!

### Option 2: Direkt offline öffnen (ohne Terminal)
Öffne einfach `index.html` direkt aus der Chromebook **Dateien-App** in Chrome. Dank des eingebauten Offline-Fallback-Audio-Modus funktioniert die gesamte SID-Engine auch ohne lokalen Server.

## Entwicklung / Neu-Bündeln
Falls du Module unter `src/` bearbeitest, bündle einfach neu mit:
```bash
node build.mjs
```
