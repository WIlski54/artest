# Labor: Handverfolgung

Machbarkeitstest: Läuft Handverfolgung im Browser auf älteren Schul-iPads flüssig genug, um ein 3D-Objekt zu greifen?

- Seite: https://wilski54.github.io/artest/labor/hand/
- Daumen + Zeigefinger zusammen (Pinch) am Molekül = greifen; Hand bewegen/drehen = Molekül folgt; Finger öffnen = loslassen.
- Mit „2 Hände (Zoom)“: zweite Hand pincht dazu → Abstand der Hände ändert die Größe.
- Oben links: Bilder/s (Darstellung), Erkennungen/s, Rechenzeit je Erkennung, Pinch-Maß (unter 0,35 = zu, über 0,5 = offen).
- „Leistung“: Größe des Erkennungsbilds, Erkennungen pro Sekunde, GPU/CPU, 1 oder 2 Hände, vor/zurück über Handgröße. Wird im Browser gemerkt.

## Dateien

- `js/gesten.js` – reine Gestenlogik (Pinch mit Hysterese, Hand-Achsenkreuz, Handzuordnung, Greif-Zustand), ohne DOM
- `js/haupt.js` – Kamera, Erkennung, Three.js, Anzeige
- `js/molekuel.js` – Wassermolekül
- `tests/` – `node --test "labor/hand/tests/*.test.mjs"`; `kunst-hand.mjs` erzeugt künstliche Hände.
  Im Browser ohne echte Hand: `handLabor.steuerung.erkennungPausiert = true`, dann
  `const m = await import('./tests/kunst-hand.mjs'); handLabor.verarbeite(m.kunstErgebnis([{ x: 0.45, y: 0.83, pinch: true }]))`

## Lokal testen

`tools/server.mjs` kennt den Typ `.wasm` noch nicht; MediaPipe fällt dann mit einer Konsolenmeldung auf langsameres Laden zurück, funktioniert aber. GitHub Pages liefert `.wasm` richtig aus.

## Bibliotheken

- `lib/mediapipe/` – `@mediapipe/tasks-vision` 1.2.3 von npm (Apache-2.0, https://github.com/google-ai-edge/mediapipe/blob/master/LICENSE): `vision_bundle.mjs` (nur Zeile mit `sourceMappingURL` entfernt) und `wasm/vision_wasm_internal.{js,wasm}`.
- `lib/modell/hand_landmarker.task` – MediaPipe Hand Landmarker, float16, Version 1 (Apache-2.0), von https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task, SHA-256 `fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1`.
- Three.js aus `../../lib/three/`.
