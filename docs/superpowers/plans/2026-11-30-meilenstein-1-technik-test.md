# AR-Würfel Meilenstein 1 (Technik-Test) – Umsetzungsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ein gedruckter 6-cm-Papierwürfel mit sechs ArUco-Markern wird von der iPad-Kamera erkannt, und ein Testobjekt (Würfelumriss, Achsenkreuz, Häuschen) sitzt stabil darauf – veröffentlicht auf GitHub Pages.

**Architecture:** Statische Seiten ohne Build. js-aruco2 (klassische Skripte, Globale `AR`, `POS`) findet Marker und berechnet pro Marker die Lage (POSIT). Reine ES-Module (`mathe.js`, `wuerfel-geometrie.js`, `glaettung.js`, `wuerfel-tracker.js`) rechnen daraus eine geglättete Würfel-Lage; sie sind mit `node --test` getestet. Three.js zeichnet über dem Kamerabild.

**Tech Stack:** HTML/CSS/JS (ES-Module, Import-Map), js-aruco2 2.0.0, three 0.170.0, Node 25 (nur Tests und lokaler Server), GitHub Pages.

Spezifikation: `docs/superpowers/specs/2026-11-30-ar-wuerfel-design.md`

---

## Koordinaten-Vereinbarungen (für alle Aufgaben verbindlich)

- Einheit überall: **Zentimeter**.
- **Three-Koordinaten** (Kamera): x nach rechts, y nach oben, z zum Betrachter (die Kamera schaut in −z).
- **POSIT-Koordinaten** (js-aruco2): x nach rechts, y nach oben, z vom Betrachter weg. Umrechnung: `R3 = S·R·S`, `t3 = S·t` mit `S = diag(1, 1, −1)`.
- **Marker-Lage** `{ rot, pos }`: `rot` ist eine 3×3-Matrix (Zeilen), Spalte 3 = Markernormale (zeigt aus der Würfelseite heraus); `pos` = Markermitte.
- **Würfel**: Ursprung in der Würfelmitte. Seiten (alle Marker im Kreuznetz aufrecht gedruckt):

| ID | Seite | Normale | `rot` der Seite |
|---|---|---|---|
| 0 | vorne | +Z | Einheit |
| 1 | rechts | +X | `rotY(90)` |
| 2 | hinten | −Z | `rotY(180)` |
| 3 | links | −X | `rotY(-90)` |
| 4 | oben | +Y | `rotX(-90)` |
| 5 | unten | −Y | `rotX(90)` |

- Kreuznetz (Spalte, Zeile): links (0,1), vorne (1,1), rechts (2,1), hinten (3,1), oben (1,0), unten (1,2).

## Dateien

| Datei | Verantwortung |
|---|---|
| `package.json` | `"type": "module"`, Test-Skript |
| `.nojekyll` | GitHub Pages ohne Jekyll |
| `tools/server.mjs` | Lokaler statischer Server zum Testen |
| `lib/aruco/{cv,svd,posit1,aruco}.js`, `lib/aruco/LICENSE.txt` | js-aruco2 (unverändert kopiert) |
| `lib/three/three.module.min.js`, `lib/three/LICENSE` | Three.js |
| `js/mathe.js` | Matrix-/Quaternion-Helfer |
| `js/wuerfel-geometrie.js` | Maße, Seitenzuordnung, Umrechnung Marker ↔ Würfel |
| `js/glaettung.js` | One-Euro-Filter |
| `js/wuerfel-tracker.js` | Zusammenführen, Glätten, Überbrücken |
| `js/erkennung.js` | Bild verkleinern, Marker + POSIT (Browser) |
| `js/kamera.js` | Rückkamera starten, Fehler übersetzen |
| `js/buehne.js` | Three.js-Szene über dem Video |
| `js/testobjekt.js` | Testobjekt für Meilenstein 1 |
| `js/ar.js`, `ar.html`, `css/ar.css` | AR-Seite inkl. Prüfmodus |
| `wuerfel-vorlage.html` | Druckvorlage (Faltnetz + Einzelmarker) |
| `index.html` | Einstiegsseite (Galerie folgt in Meilenstein 3) |
| `tests/hilfen.mjs`, `tests/*.test.mjs` | Node-Tests |
| `tests/erkennung-test.html` | Browser-Test der Erkennung mit künstlichem Marker |

Nicht in Meilenstein 1 (kommt in Meilenstein 2): Objekt-Format/-Lader, Beschriftungen, Infokarten, Schritte, 3D-Ersatzansicht, automatische Qualitätsstufe, Schatten, Tipps nach 10 s ohne Würfel.

Alle Befehle laufen in der Git-Bash im Ordner `D:\KI Projekte\Augmented Reality Ideen\artest`.

---

### Task 1: Grundgerüst und lokaler Server

**Files:**
- Create: `package.json`, `.nojekyll`, `.gitignore`, `tools/server.mjs`
- Create: `D:\KI Projekte\Augmented Reality Ideen\.claude\launch.json` (außerhalb des Repos, für die Browser-Vorschau)

- [ ] **Step 1: Dateien anlegen**

`package.json`:
```json
{
  "name": "ar-wuerfel",
  "private": true,
  "type": "module",
  "scripts": {
    "test": "node --test \"tests/*.test.mjs\"",
    "start": "node tools/server.mjs 8080"
  }
}
```

`.nojekyll`: leere Datei.

`.gitignore`:
```
node_modules/
*.tgz
```

`tools/server.mjs`:
```js
// Kleiner statischer Server nur für lokale Tests: node tools/server.mjs 8080
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const wurzel = normalize(fileURLToPath(new URL('..', import.meta.url)));
const port = Number(process.argv[2] || 8080);
const typen = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.glb': 'model/gltf-binary',
  '.md': 'text/plain; charset=utf-8',
};

createServer(async (req, res) => {
  let pfad = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (pfad.endsWith('/')) pfad += 'index.html';
  const datei = normalize(join(wurzel, pfad));
  if (!datei.startsWith(wurzel)) {
    res.writeHead(403).end();
    return;
  }
  try {
    const inhalt = await readFile(datei);
    res.writeHead(200, { 'Content-Type': typen[extname(datei)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(inhalt);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Nicht gefunden: ' + pfad);
  }
}).listen(port, '127.0.0.1', () => console.log(`AR-Würfel läuft auf http://localhost:${port}/`));
```

`D:\KI Projekte\Augmented Reality Ideen\.claude\launch.json`:
```json
{
  "version": "0.0.1",
  "configurations": [
    { "name": "ar-wuerfel", "runtimeExecutable": "node", "runtimeArgs": ["artest/tools/server.mjs", "8080"], "port": 8080 }
  ]
}
```

- [ ] **Step 2: Prüfen, dass der Test-Runner läuft**

Run: `mkdir -p tests && node --test "tests/*.test.mjs"`
Expected: läuft ohne Fehler durch (0 Tests).

- [ ] **Step 3: Commit**

```bash
git add package.json .nojekyll .gitignore tools/server.mjs
git commit -m "Grundgerüst: package.json, lokaler Server"
```

---

### Task 2: Bibliotheken einbinden

**Files:**
- Create: `lib/aruco/cv.js`, `lib/aruco/svd.js`, `lib/aruco/posit1.js`, `lib/aruco/aruco.js`, `lib/aruco/LICENSE.txt`
- Create: `lib/three/three.module.min.js`, `lib/three/LICENSE`

- [ ] **Step 1: Pakete holen und kopieren**

```bash
TMP=$(mktemp -d)
(cd "$TMP" && npm pack js-aruco2@2.0.0 three@0.170.0 --silent && mkdir a t && tar -xzf js-aruco2-2.0.0.tgz -C a && tar -xzf three-0.170.0.tgz -C t)
mkdir -p lib/aruco lib/three
cp "$TMP"/a/package/src/{cv,svd,posit1,aruco}.js lib/aruco/
cp "$TMP"/a/package/LICENSE.txt lib/aruco/LICENSE.txt
cp "$TMP"/t/package/build/three.module.min.js lib/three/
cp "$TMP"/t/package/LICENSE lib/three/LICENSE
ls -la lib/aruco lib/three
```
Expected: vier `.js`-Dateien plus Lizenz in `lib/aruco`, `three.module.min.js` (ca. 650–700 KB) plus Lizenz in `lib/three`.

- [ ] **Step 2: Commit**

```bash
git add lib
git commit -m "Bibliotheken: js-aruco2 2.0.0 und three 0.170.0"
```

---

### Task 3: `mathe.js` (TDD)

**Files:**
- Create: `tests/hilfen.mjs`, `tests/mathe.test.mjs`, `js/mathe.js`

- [ ] **Step 1: Testhilfe und fehlschlagende Tests schreiben**

`tests/hilfen.mjs`:
```js
import assert from 'node:assert/strict';

// Vergleicht Zahlen oder (verschachtelte) Arrays mit Toleranz.
export function nahe(ist, soll, eps = 1e-6, pfad = 'wert') {
  if (Array.isArray(soll)) {
    assert.ok(Array.isArray(ist), `${pfad}: kein Array`);
    assert.equal(ist.length, soll.length, `${pfad}: Länge`);
    soll.forEach((s, i) => nahe(ist[i], s, eps, `${pfad}[${i}]`));
    return;
  }
  assert.ok(Math.abs(ist - soll) <= eps, `${pfad}: ${ist} ≠ ${soll} (±${eps})`);
}
```

`tests/mathe.test.mjs`:
```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nahe } from './hilfen.mjs';
import {
  EINHEIT, matMul, matTrans, matVec, rotX, rotY, rotZ,
  quatAusMatrix, matrixAusQuat, quatWinkel, quatMittel, vecMittel,
} from '../js/mathe.js';

test('rotY(90) und rotY(-90) heben sich auf', () => {
  nahe(matMul(rotY(90), rotY(-90)), EINHEIT);
});

test('Drehrichtungen der Seiten', () => {
  nahe(matVec(rotY(90), [0, 0, 1]), [1, 0, 0]);
  nahe(matVec(rotY(90), [1, 0, 0]), [0, 0, -1]);
  nahe(matVec(rotX(-90), [0, 0, 1]), [0, 1, 0]);
  nahe(matVec(rotX(90), [0, 0, 1]), [0, -1, 0]);
  nahe(matVec(rotZ(90), [1, 0, 0]), [0, 1, 0]);
});

test('Transponierte einer Drehung ist ihre Umkehrung', () => {
  const m = matMul(rotX(30), rotZ(70));
  nahe(matMul(m, matTrans(m)), EINHEIT);
});

test('Quaternion hin und zurück', () => {
  for (const m of [EINHEIT, matMul(rotX(30), matMul(rotY(-50), rotZ(120))), rotY(180), rotX(180), rotZ(180)]) {
    nahe(matrixAusQuat(quatAusMatrix(m)), m, 1e-9);
  }
});

test('quatWinkel misst den Drehwinkel', () => {
  nahe(quatWinkel(quatAusMatrix(EINHEIT), quatAusMatrix(rotZ(90))), Math.PI / 2);
});

test('quatMittel liegt in der Mitte, auch bei umgedrehtem Vorzeichen', () => {
  const a = quatAusMatrix(rotZ(10));
  const b = quatAusMatrix(rotZ(30));
  const soll = quatAusMatrix(rotZ(20));
  assert.ok(quatWinkel(quatMittel([{ q: a, w: 1 }, { q: b, w: 1 }]), soll) < 1e-6);
  const bNeg = b.map((c) => -c);
  assert.ok(quatWinkel(quatMittel([{ q: a, w: 1 }, { q: bNeg, w: 1 }]), soll) < 1e-6);
});

test('vecMittel gewichtet', () => {
  nahe(vecMittel([{ v: [0, 0, 0], w: 1 }, { v: [4, 8, 12], w: 3 }]), [3, 6, 9]);
});
```

- [ ] **Step 2: Tests laufen lassen, sie müssen fehlschlagen**

Run: `node --test "tests/*.test.mjs"`
Expected: FAIL – `Cannot find module '.../js/mathe.js'`.

- [ ] **Step 3: Implementierung**

`js/mathe.js`:
```js
// Kleine Vektor-, Matrix- und Quaternion-Helfer ohne Abhängigkeiten.
// Matrizen: 3×3 als Zeilen [[a,b,c],[d,e,f],[g,h,i]]. Vektoren: [x,y,z]. Quaternionen: [x,y,z,w].

export const EINHEIT = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

export function matMul(a, b) {
  return a.map((z) => [0, 1, 2].map((j) => z[0] * b[0][j] + z[1] * b[1][j] + z[2] * b[2][j]));
}

export function matTrans(a) {
  return [0, 1, 2].map((i) => [a[0][i], a[1][i], a[2][i]]);
}

export function matVec(a, v) {
  return a.map((z) => z[0] * v[0] + z[1] * v[1] + z[2] * v[2]);
}

function bogen(grad) {
  return (grad * Math.PI) / 180;
}

export function rotX(grad) {
  const c = Math.cos(bogen(grad)), s = Math.sin(bogen(grad));
  return [[1, 0, 0], [0, c, -s], [0, s, c]];
}

export function rotY(grad) {
  const c = Math.cos(bogen(grad)), s = Math.sin(bogen(grad));
  return [[c, 0, s], [0, 1, 0], [-s, 0, c]];
}

export function rotZ(grad) {
  const c = Math.cos(bogen(grad)), s = Math.sin(bogen(grad));
  return [[c, -s, 0], [s, c, 0], [0, 0, 1]];
}

export function quatNorm(q) {
  const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
  return q.map((c) => c / l);
}

export function quatDot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
}

// Drehwinkel zwischen zwei Lagen in Bogenmaß (0 … π).
export function quatWinkel(a, b) {
  return 2 * Math.acos(Math.min(1, Math.abs(quatDot(quatNorm(a), quatNorm(b)))));
}

export function quatAusMatrix(m) {
  const [[m00, m01, m02], [m10, m11, m12], [m20, m21, m22]] = m;
  const spur = m00 + m11 + m22;
  if (spur > 0) {
    const s = Math.sqrt(spur + 1) * 2;
    return quatNorm([(m21 - m12) / s, (m02 - m20) / s, (m10 - m01) / s, 0.25 * s]);
  }
  if (m00 > m11 && m00 > m22) {
    const s = Math.sqrt(1 + m00 - m11 - m22) * 2;
    return quatNorm([0.25 * s, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s]);
  }
  if (m11 > m22) {
    const s = Math.sqrt(1 + m11 - m00 - m22) * 2;
    return quatNorm([(m01 + m10) / s, 0.25 * s, (m12 + m21) / s, (m02 - m20) / s]);
  }
  const s = Math.sqrt(1 + m22 - m00 - m11) * 2;
  return quatNorm([(m02 + m20) / s, (m12 + m21) / s, 0.25 * s, (m10 - m01) / s]);
}

export function matrixAusQuat(q) {
  const [x, y, z, w] = quatNorm(q);
  return [
    [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
    [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
    [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)],
  ];
}

// Gewichteter Mittelwert von Quaternionen [{ q, w }]; Vorzeichen werden am ersten ausgerichtet.
export function quatMittel(liste) {
  const ref = liste[0].q;
  const summe = [0, 0, 0, 0];
  for (const { q, w } of liste) {
    const f = quatDot(q, ref) < 0 ? -w : w;
    for (let i = 0; i < 4; i++) summe[i] += f * q[i];
  }
  return quatNorm(summe);
}

// Gewichteter Mittelwert von Vektoren [{ v, w }].
export function vecMittel(liste) {
  const summe = [0, 0, 0];
  let gewicht = 0;
  for (const { v, w } of liste) {
    for (let i = 0; i < 3; i++) summe[i] += w * v[i];
    gewicht += w;
  }
  return summe.map((c) => c / gewicht);
}
```

- [ ] **Step 4: Tests laufen lassen**

Run: `node --test "tests/*.test.mjs"`
Expected: PASS (7 Tests).

- [ ] **Step 5: Commit**

```bash
git add js/mathe.js tests/hilfen.mjs tests/mathe.test.mjs
git commit -m "mathe.js: Matrix- und Quaternion-Helfer mit Tests"
```

---

### Task 4: `wuerfel-geometrie.js` (TDD)

**Files:**
- Create: `tests/wuerfel-geometrie.test.mjs`, `js/wuerfel-geometrie.js`

- [ ] **Step 1: Fehlschlagende Tests**

`tests/wuerfel-geometrie.test.mjs`:
```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nahe } from './hilfen.mjs';
import { EINHEIT, matMul, matVec, rotX, rotY, rotZ } from '../js/mathe.js';
import {
  KANTE_CM, MARKER_CM, SEITEN, markerLageAusPosit, wuerfelLageAusMarker, markerLageAusWuerfel,
} from '../js/wuerfel-geometrie.js';

test('Maße: 6 cm Kante, 4,8 cm Marker', () => {
  assert.equal(KANTE_CM, 6);
  assert.equal(MARKER_CM, 4.8);
});

test('Seitennormalen zeigen nach außen', () => {
  const soll = { 0: [0, 0, 1], 1: [1, 0, 0], 2: [0, 0, -1], 3: [-1, 0, 0], 4: [0, 1, 0], 5: [0, -1, 0] };
  for (const id of Object.keys(soll)) nahe(matVec(SEITEN[id].rot, [0, 0, 1]), soll[id]);
});

test('Marker sitzen 3 cm von der Würfelmitte entfernt', () => {
  const w = { rot: EINHEIT, pos: [0, 0, 0] };
  nahe(markerLageAusWuerfel(4, w).pos, [0, 3, 0]);
  nahe(markerLageAusWuerfel(1, w).pos, [3, 0, 0]);
});

test('Jede Seite ergibt aus ihrer Marker-Lage dieselbe Würfel-Lage', () => {
  const wuerfel = { rot: matMul(rotY(35), matMul(rotX(-20), rotZ(10))), pos: [2, -3, -40] };
  for (let id = 0; id < 6; id++) {
    const zurueck = wuerfelLageAusMarker(id, markerLageAusWuerfel(id, wuerfel));
    nahe(zurueck.rot, wuerfel.rot, 1e-9);
    nahe(zurueck.pos, wuerfel.pos, 1e-9);
  }
});

test('Unbekannte Marker-ID ergibt null', () => {
  assert.equal(wuerfelLageAusMarker(17, { rot: EINHEIT, pos: [0, 0, -30] }), null);
});

test('POSIT-Umrechnung spiegelt z', () => {
  const a = markerLageAusPosit(EINHEIT, [1, 2, 30]);
  nahe(a.rot, EINHEIT);
  nahe(a.pos, [1, 2, -30]);
  nahe(markerLageAusPosit(rotX(20), [0, 0, 10]).rot, rotX(-20));
  nahe(markerLageAusPosit(rotZ(40), [0, 0, 10]).rot, rotZ(40));
});
```

- [ ] **Step 2: Fehlschlag prüfen**

Run: `node --test "tests/*.test.mjs"`
Expected: FAIL – `Cannot find module '.../js/wuerfel-geometrie.js'`.

- [ ] **Step 3: Implementierung**

`js/wuerfel-geometrie.js`:
```js
// Maße des Papierwürfels und Umrechnung zwischen Marker-Lage und Würfel-Lage.
// Koordinaten: Three.js-Kamera (x rechts, y oben, z zum Betrachter), Einheit cm.
import { EINHEIT, matMul, matTrans, matVec, rotX, rotY } from './mathe.js';

export const KANTE_CM = 6;
export const MARKER_CM = 4.8; // schwarzes Quadrat des Markers (8 von 10 Rastereinheiten)

// Lage jeder Seite relativ zum Würfel: Spalte 3 = Normale nach außen.
// Alle Marker sind im Kreuznetz aufrecht gedruckt (siehe wuerfel-vorlage.html).
export const SEITEN = {
  0: { name: 'vorne', rot: EINHEIT },
  1: { name: 'rechts', rot: rotY(90) },
  2: { name: 'hinten', rot: rotY(180) },
  3: { name: 'links', rot: rotY(-90) },
  4: { name: 'oben', rot: rotX(-90) },
  5: { name: 'unten', rot: rotX(90) },
};

const S = [[1, 0, 0], [0, 1, 0], [0, 0, -1]];

// js-aruco2/POSIT (z vom Betrachter weg) → Three-Koordinaten.
export function markerLageAusPosit(rotation, translation) {
  return {
    rot: matMul(matMul(S, rotation), S),
    pos: [translation[0], translation[1], -translation[2]],
  };
}

export function wuerfelLageAusMarker(id, marker) {
  const seite = SEITEN[id];
  if (!seite) return null;
  const rot = matMul(marker.rot, matTrans(seite.rot));
  const h = KANTE_CM / 2;
  const normale = [marker.rot[0][2], marker.rot[1][2], marker.rot[2][2]];
  return { rot, pos: marker.pos.map((p, i) => p - h * normale[i]) };
}

// Umkehrung (für Tests): wo liegt der Marker einer Seite, wenn der Würfel so liegt?
export function markerLageAusWuerfel(id, wuerfel) {
  const seite = SEITEN[id];
  const versatz = matVec(wuerfel.rot, matVec(seite.rot, [0, 0, KANTE_CM / 2]));
  return { rot: matMul(wuerfel.rot, seite.rot), pos: wuerfel.pos.map((p, i) => p + versatz[i]) };
}
```

- [ ] **Step 4: Tests**

Run: `node --test "tests/*.test.mjs"`
Expected: PASS (alle bisherigen + 6 neue).

- [ ] **Step 5: Commit**

```bash
git add js/wuerfel-geometrie.js tests/wuerfel-geometrie.test.mjs
git commit -m "wuerfel-geometrie.js: Seiten, Maße, Umrechnung Marker/Würfel"
```

---

### Task 5: `glaettung.js` (TDD)

**Files:**
- Create: `tests/glaettung.test.mjs`, `js/glaettung.js`

- [ ] **Step 1: Fehlschlagende Tests**

`tests/glaettung.test.mjs`:
```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OneEuro } from '../js/glaettung.js';

const DT = 1000 / 30;

function varianz(werte) {
  const m = werte.reduce((a, b) => a + b, 0) / werte.length;
  return werte.reduce((a, b) => a + (b - m) ** 2, 0) / werte.length;
}

test('Erster Wert wird unverändert durchgereicht', () => {
  const f = new OneEuro({ minCutoff: 1, beta: 0.05 });
  assert.deepEqual(f.filter([3, 4, 5], 0), [3, 4, 5]);
});

test('beruhigt Zittern', () => {
  const f = new OneEuro({ minCutoff: 1, beta: 0.05 });
  const ein = [], aus = [];
  for (let i = 0; i < 60; i++) {
    const v = 10 + (i % 2 ? 1 : -1);
    ein.push(v);
    aus.push(f.filter([v], i * DT)[0]);
  }
  assert.ok(varianz(aus.slice(30)) < 0.25 * varianz(ein.slice(30)));
});

test('folgt einem Sprung innerhalb einer halben Sekunde', () => {
  const f = new OneEuro({ minCutoff: 1, beta: 0.05 });
  for (let i = 0; i < 10; i++) f.filter([0], i * DT);
  let wert = 0;
  for (let i = 10; i < 25; i++) wert = f.filter([10], i * DT)[0];
  assert.ok(wert > 9, `Wert nach 0,5 s: ${wert}`);
});

test('reset vergisst den Verlauf', () => {
  const f = new OneEuro();
  f.filter([0], 0);
  f.reset();
  assert.deepEqual(f.filter([7], 10), [7]);
});
```

- [ ] **Step 2: Fehlschlag prüfen**

Run: `node --test "tests/*.test.mjs"`
Expected: FAIL – Modul fehlt.

- [ ] **Step 3: Implementierung**

`js/glaettung.js`:
```js
// One-Euro-Filter (Casiez u. a. 2012): glättet stark bei Ruhe, wenig bei schneller Bewegung.
function alpha(cutoff, dt) {
  const tau = 1 / (2 * Math.PI * cutoff);
  return 1 / (1 + tau / dt);
}

export class OneEuro {
  constructor({ minCutoff = 1.0, beta = 0.0, dCutoff = 1.0 } = {}) {
    this.minCutoff = minCutoff;
    this.beta = beta;
    this.dCutoff = dCutoff;
    this.reset();
  }

  reset() {
    this.x = null;
    this.dx = null;
    this.t = null;
  }

  // werte: Zahlen-Array, tMs: Zeit in Millisekunden. Gibt die geglätteten Werte zurück.
  filter(werte, tMs) {
    if (this.x === null) {
      this.x = werte.slice();
      this.dx = werte.map(() => 0);
      this.t = tMs;
      return this.x.slice();
    }
    const dt = Math.max((tMs - this.t) / 1000, 1e-3);
    this.t = tMs;
    const aD = alpha(this.dCutoff, dt);
    this.dx = werte.map((v, i) => this.dx[i] + aD * ((v - this.x[i]) / dt - this.dx[i]));
    this.x = werte.map((v, i) => {
      const a = alpha(this.minCutoff + this.beta * Math.abs(this.dx[i]), dt);
      return this.x[i] + a * (v - this.x[i]);
    });
    return this.x.slice();
  }
}
```

- [ ] **Step 4: Tests**

Run: `node --test "tests/*.test.mjs"`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add js/glaettung.js tests/glaettung.test.mjs
git commit -m "glaettung.js: One-Euro-Filter mit Tests"
```

---

### Task 6: `wuerfel-tracker.js` (TDD)

**Files:**
- Create: `tests/wuerfel-tracker.test.mjs`, `js/wuerfel-tracker.js`

Eingabe von `update(messungen, zeitMs)`: Array von `{ id, flaeche, best: { rot, pos, fehler }, alternativ: { rot, pos, fehler } | null }` (Marker-Lagen in Three-Koordinaten, `fehler` in Pixeln, `flaeche` in Pixel²).
Ausgabe: `{ sichtbar: true, position: [x,y,z], quaternion: [x,y,z,w], seiten }` oder `{ sichtbar: false, seiten: 0 }`.

- [ ] **Step 1: Fehlschlagende Tests**

`tests/wuerfel-tracker.test.mjs`:
```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nahe } from './hilfen.mjs';
import { EINHEIT, matMul, rotX, rotY, quatAusMatrix, quatWinkel } from '../js/mathe.js';
import { markerLageAusWuerfel } from '../js/wuerfel-geometrie.js';
import { WuerfelTracker } from '../js/wuerfel-tracker.js';

function messung(id, wuerfel, flaeche = 1000, fehler = 1) {
  return { id, flaeche, best: { ...markerLageAusWuerfel(id, wuerfel), fehler }, alternativ: null };
}

test('eine Seite liefert die Würfel-Lage', () => {
  const wuerfel = { rot: matMul(rotY(30), rotX(20)), pos: [2, -3, -40] };
  const t = new WuerfelTracker();
  const lage = t.update([messung(1, wuerfel)], 0);
  assert.equal(lage.sichtbar, true);
  assert.equal(lage.seiten, 1);
  nahe(lage.position, wuerfel.pos, 1e-9);
  assert.ok(quatWinkel(lage.quaternion, quatAusMatrix(wuerfel.rot)) < 1e-6);
});

test('zwei Seiten werden gemittelt', () => {
  const t = new WuerfelTracker();
  const lage = t.update([
    messung(0, { rot: EINHEIT, pos: [0, 0, -40] }, 100),
    messung(4, { rot: EINHEIT, pos: [1, 0, -40] }, 100),
  ], 0);
  assert.equal(lage.seiten, 2);
  nahe(lage.position, [0.5, 0, -40], 1e-9);
});

test('kurze Aussetzer werden überbrückt, lange nicht', () => {
  const t = new WuerfelTracker({ haltezeitMs: 300 });
  t.update([messung(0, { rot: EINHEIT, pos: [0, 0, -40] })], 0);
  assert.equal(t.update([], 200).sichtbar, true);
  assert.equal(t.update([], 400).sichtbar, false);
});

test('unbekannte Marker werden ignoriert', () => {
  const t = new WuerfelTracker();
  const m = messung(0, { rot: EINHEIT, pos: [0, 0, -40] });
  m.id = 17;
  assert.equal(t.update([m], 0).sichtbar, false);
});

test('bei Mehrdeutigkeit gewinnt die Lage, die zur vorherigen passt', () => {
  const t = new WuerfelTracker();
  const richtig = { rot: EINHEIT, pos: [0, 0, -40] };
  t.update([messung(0, richtig)], 0);
  const falsch = { rot: rotY(150), pos: [0, 0, -40] };
  const m = messung(0, falsch, 1000, 1.0);
  m.alternativ = { ...markerLageAusWuerfel(0, richtig), fehler: 1.2 };
  const lage = t.update([m], 33);
  assert.ok(quatWinkel(lage.quaternion, quatAusMatrix(EINHEIT)) < (10 * Math.PI) / 180);
});
```

- [ ] **Step 2: Fehlschlag prüfen**

Run: `node --test "tests/*.test.mjs"`
Expected: FAIL – Modul fehlt.

- [ ] **Step 3: Implementierung**

`js/wuerfel-tracker.js`:
```js
// Fügt die Marker-Lagen aller sichtbaren Seiten zu einer geglätteten Würfel-Lage zusammen.
import { quatAusMatrix, quatDot, quatMittel, quatNorm, quatWinkel, vecMittel } from './mathe.js';
import { wuerfelLageAusMarker } from './wuerfel-geometrie.js';
import { OneEuro } from './glaettung.js';

export class WuerfelTracker {
  constructor({
    haltezeitMs = 300,
    positionFilter = { minCutoff: 1.0, beta: 0.05 },
    drehFilter = { minCutoff: 1.0, beta: 0.5 },
  } = {}) {
    this.haltezeitMs = haltezeitMs;
    this.posFilter = new OneEuro(positionFilter);
    this.quatFilter = new OneEuro(drehFilter);
    this.letzte = null;
    this.zuletztGesehen = -Infinity;
  }

  update(messungen, zeitMs) {
    const kandidaten = [];
    for (const m of messungen) {
      const w = wuerfelLageAusMarker(m.id, this.waehleLage(m));
      if (!w) continue;
      kandidaten.push({ q: quatAusMatrix(w.rot), pos: w.pos, gewicht: Math.max(m.flaeche, 1) });
    }

    if (kandidaten.length === 0) {
      if (this.letzte && zeitMs - this.zuletztGesehen <= this.haltezeitMs) {
        return { sichtbar: true, ...this.letzte, seiten: 0 };
      }
      this.zuruecksetzen();
      return { sichtbar: false, seiten: 0 };
    }

    let q = quatMittel(kandidaten.map((k) => ({ q: k.q, w: k.gewicht })));
    const pos = vecMittel(kandidaten.map((k) => ({ v: k.pos, w: k.gewicht })));
    if (this.letzte && quatDot(q, this.letzte.quaternion) < 0) q = q.map((c) => -c);

    this.letzte = {
      position: this.posFilter.filter(pos, zeitMs),
      quaternion: quatNorm(this.quatFilter.filter(q, zeitMs)),
    };
    this.zuletztGesehen = zeitMs;
    return { sichtbar: true, ...this.letzte, seiten: kandidaten.length };
  }

  // POSIT liefert bei flachen Markern zwei mögliche Lagen. Nimm die, die zur letzten Würfel-Lage passt,
  // solange ihr Fehler nicht deutlich größer ist.
  waehleLage(m) {
    if (!m.alternativ || !this.letzte) return m.best;
    if (m.alternativ.fehler < 0 || m.alternativ.fehler > 3 * Math.max(m.best.fehler, 0.5)) return m.best;
    const wb = wuerfelLageAusMarker(m.id, m.best);
    const wa = wuerfelLageAusMarker(m.id, m.alternativ);
    if (!wb || !wa) return m.best;
    const db = quatWinkel(quatAusMatrix(wb.rot), this.letzte.quaternion);
    const da = quatWinkel(quatAusMatrix(wa.rot), this.letzte.quaternion);
    return da < db ? m.alternativ : m.best;
  }

  zuruecksetzen() {
    this.posFilter.reset();
    this.quatFilter.reset();
    this.letzte = null;
    this.zuletztGesehen = -Infinity;
  }
}
```

- [ ] **Step 4: Tests**

Run: `node --test "tests/*.test.mjs"`
Expected: PASS (alle).

- [ ] **Step 5: Commit**

```bash
git add js/wuerfel-tracker.js tests/wuerfel-tracker.test.mjs
git commit -m "wuerfel-tracker.js: Seiten zusammenführen, glätten, überbrücken"
```

---

### Task 7: `erkennung.js` mit Browser-Test

**Files:**
- Create: `js/erkennung.js`, `tests/erkennung-test.html`

- [ ] **Step 1: Browser-Test schreiben**

`tests/erkennung-test.html` (zeichnet einen künstlichen Marker 0 auf ein 640×480-Canvas und prüft Erkennung und Umrechnung):
```html
<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<title>Erkennungstest</title>
<script src="../lib/aruco/cv.js"></script>
<script src="../lib/aruco/svd.js"></script>
<script src="../lib/aruco/posit1.js"></script>
<script src="../lib/aruco/aruco.js"></script>
</head>
<body>
<pre id="aus">läuft …</pre>
<script type="module">
import { Erkennung } from '../js/erkennung.js';
import { EINHEIT, quatAusMatrix, quatWinkel, rotZ } from '../js/mathe.js';

const zeilen = [];
function pruefe(name, ok, info = '') {
  zeilen.push((ok ? 'PASS ' : 'FAIL ') + name + (info ? ' – ' + info : ''));
}
function winkelGrad(rot, soll) {
  return (quatWinkel(quatAusMatrix(rot), quatAusMatrix(soll)) * 180) / Math.PI;
}
async function markerBild(id) {
  const svg = new AR.Dictionary('ARUCO_MIP_36h12').generateSVG(id);
  const img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  await img.decode();
  return img;
}
function szene(img, drehungGrad) {
  const c = document.createElement('canvas');
  c.width = 640; c.height = 480;
  const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, 640, 480);
  x.imageSmoothingEnabled = false;
  x.translate(320, 240);
  x.rotate((drehungGrad * Math.PI) / 180); // positiv = im Uhrzeigersinn auf dem Bildschirm
  x.drawImage(img, -100, -100, 200, 200);
  return c;
}

const erk = new Erkennung({ breite: 480 });
const img = await markerBild(0);

let r = erk.analysiere(szene(img, 0));
pruefe('frontal: genau ein Marker mit ID 0', r.marker.length === 1 && r.marker[0].id === 0, JSON.stringify(r.marker.map((m) => m.id)));
if (r.marker[0]) {
  const m = r.marker[0];
  const w = winkelGrad(m.best.rot, EINHEIT);
  pruefe('frontal: Drehung ≈ 0°', w < 5, w.toFixed(1) + '°');
  // Marker 120 px breit im 480-px-Bild, Brennweite 480 px → 480 · 4,8 / 120 = 19,2 cm
  pruefe('frontal: z ≈ −19,2 cm', Math.abs(m.best.pos[2] + 19.2) < 1, m.best.pos.map((v) => v.toFixed(2)).join(', '));
  pruefe('frontal: mittig', Math.abs(m.best.pos[0]) < 0.5 && Math.abs(m.best.pos[1]) < 0.5);
}

r = erk.analysiere(szene(img, 90));
if (r.marker[0]) {
  const w = winkelGrad(r.marker[0].best.rot, rotZ(-90));
  pruefe('90° im Uhrzeigersinn: Drehung um z ≈ −90°', w < 5, w.toFixed(1) + '°');
} else {
  pruefe('90° im Uhrzeigersinn: Marker gefunden', false);
}

document.getElementById('aus').textContent = zeilen.join('\n');
document.title = zeilen.every((z) => z.startsWith('PASS')) ? 'OK' : 'FEHLER';
</script>
</body>
</html>
```

- [ ] **Step 2: Test im Browser öffnen – muss fehlschlagen**

Server starten (Browser-Vorschau `preview_start` mit Name `ar-wuerfel`, oder `npm start`) und `http://localhost:8080/tests/erkennung-test.html` öffnen.
Expected: Fehler in der Konsole „Failed to fetch dynamically imported module … erkennung.js“ / Seite bleibt bei „läuft …“.

- [ ] **Step 3: Implementierung**

`js/erkennung.js`:
```js
// Findet die Würfel-Marker in einem Bild und berechnet für jeden die Lage (Three-Koordinaten, cm).
// Benötigt die klassischen Skripte lib/aruco/{cv,svd,posit1,aruco}.js (Globale AR und POS).
import { MARKER_CM, markerLageAusPosit } from './wuerfel-geometrie.js';

const MAX_ID = 5;

function quelleMasse(q) {
  return { w: q.videoWidth || q.naturalWidth || q.width, h: q.videoHeight || q.naturalHeight || q.height };
}

function polygonFlaeche(p) {
  let a = 0;
  for (let i = 0; i < p.length; i++) {
    const j = (i + 1) % p.length;
    a += p[i].x * p[j].y - p[j].x * p[i].y;
  }
  return Math.abs(a) / 2;
}

export class Erkennung {
  constructor({ breite = 480 } = {}) {
    this.breite = breite;
    this.canvas = document.createElement('canvas');
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
    this.detector = new AR.Detector({ dictionaryName: 'ARUCO_MIP_36h12' });
    this.brennweiteFaktor = 1.0; // Brennweite in Pixeln = Faktor · Bildbreite
    this.posit = null;
  }

  get brennweitePx() {
    return this.brennweiteFaktor * this.canvas.width;
  }

  setzeBrennweiteFaktor(f) {
    this.brennweiteFaktor = f;
    this.posit = null;
  }

  // quelle: <video>, <canvas> oder <img>. Gibt { marker, breite, hoehe } zurück; Ecken in Bildpixeln.
  analysiere(quelle) {
    const { w: qw, h: qh } = quelleMasse(quelle);
    if (!qw || !qh) return { marker: [], breite: 0, hoehe: 0 };
    const w = Math.min(this.breite, qw);
    const h = Math.round((qh * w) / qw);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
      this.posit = null;
    }
    if (!this.posit) this.posit = new POS.Posit(MARKER_CM, this.brennweitePx);

    this.ctx.drawImage(quelle, 0, 0, w, h);
    const gefunden = this.detector.detect(this.ctx.getImageData(0, 0, w, h));

    const marker = [];
    for (const m of gefunden) {
      if (m.id > MAX_ID) continue;
      const ecken = m.corners.map((c) => ({ x: c.x - w / 2, y: h / 2 - c.y }));
      const pose = this.posit.pose(ecken);
      if (!(pose.bestError >= 0)) continue;
      marker.push({
        id: m.id,
        ecken: m.corners,
        flaeche: polygonFlaeche(m.corners),
        best: { ...markerLageAusPosit(pose.bestRotation, pose.bestTranslation), fehler: pose.bestError },
        alternativ: pose.alternativeError >= 0
          ? { ...markerLageAusPosit(pose.alternativeRotation, pose.alternativeTranslation), fehler: pose.alternativeError }
          : null,
      });
    }
    return { marker, breite: w, hoehe: h };
  }
}
```

- [ ] **Step 4: Browser-Test erneut laden**

Expected: Seitentitel „OK“, alle Zeilen beginnen mit `PASS`. Falls „Drehung ≈ 0°“ oder „z ≈ −90°“ fehlschlägt, ist die Achsenumrechnung falsch: Ergebnisse notieren und `markerLageAusPosit` (Task 4) anhand der gemessenen Matrix korrigieren, Node-Tests anpassen und erneut prüfen.

- [ ] **Step 5: Commit**

```bash
git add js/erkennung.js tests/erkennung-test.html
git commit -m "erkennung.js: Marker + POSIT, Browser-Test mit künstlichem Marker"
```

---

### Task 8: Druckvorlage `wuerfel-vorlage.html`

**Files:**
- Create: `wuerfel-vorlage.html`

Seite 1: Kreuznetz mit Laschen (A4 quer). Seite 2: dieselben sechs Quadrate einzeln zum Ausschneiden. Maße in mm; die SVGs sind im Druck genau 297 × 210 mm.

- [ ] **Step 1: Seite schreiben**

`wuerfel-vorlage.html`:
```html
<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>AR-Würfel – Druckvorlage</title>
<style>
  @page { size: A4 landscape; margin: 0; }
  html, body { margin: 0; background: #e9edf2; font-family: system-ui, -apple-system, sans-serif; color: #1b232d; }
  .leiste { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; padding: 16px; }
  .leiste button { font: 600 1rem system-ui; padding: 10px 18px; border: 0; border-radius: 8px; background: #2f81f7; color: #fff; }
  .seite { display: block; width: calc(100% - 32px); max-width: 1100px; height: auto; margin: 0 auto 24px; background: #fff; box-shadow: 0 2px 10px rgba(0,0,0,.15); }
  @media print {
    html, body { background: #fff; }
    .leiste { display: none; }
    .seite { width: 297mm; height: 210mm; max-width: none; margin: 0; box-shadow: none; break-after: page; }
  }
</style>
<script src="lib/aruco/cv.js"></script>
<script src="lib/aruco/aruco.js"></script>
</head>
<body>
<div class="leiste">
  <button type="button" id="drucken">Drucken</button>
  <span>In Originalgröße (100 %) drucken, nicht „an Seite anpassen“. Danach das Kontrollmaß nachmessen: genau 5 cm.</span>
</div>
<svg class="seite" id="seite1" viewBox="0 0 297 210" xmlns="http://www.w3.org/2000/svg"></svg>
<svg class="seite" id="seite2" viewBox="0 0 297 210" xmlns="http://www.w3.org/2000/svg"></svg>
<script type="module">
import { KANTE_CM, SEITEN } from './js/wuerfel-geometrie.js';

const K = KANTE_CM * 10; // Kante in mm
const LASCHE = 9;        // Laschentiefe in mm
const woerterbuch = new AR.Dictionary('ARUCO_MIP_36h12');

// Lage im Kreuznetz (Spalte sp, Zeile z) – passend zu SEITEN in wuerfel-geometrie.js.
const NETZ = { 3: [0, 1], 0: [1, 1], 1: [2, 1], 2: [3, 1], 4: [1, 0], 5: [1, 2] };
// Laschen: [Marker-ID, Kante] mit Kanten n/o/s/w (oben/rechts/unten/links auf dem Papier).
const LASCHEN = [[3, 'n'], [1, 'n'], [2, 'n'], [3, 's'], [1, 's'], [2, 's'], [2, 'o']];
const NACHBAR = { n: [0, -1], o: [1, 0], s: [0, 1], w: [-1, 0] };

function kante(x, y, r) {
  return { n: [x, y, x + K, y], o: [x + K, y, x + K, y + K], s: [x + K, y + K, x, y + K], w: [x, y + K, x, y] }[r];
}

function lasche([x1, y1, x2, y2], r) {
  const [nx, ny] = NACHBAR[r];
  const ux = Math.sign(x2 - x1), uy = Math.sign(y2 - y1);
  const p = [
    [x1, y1],
    [x1 + nx * LASCHE + ux * LASCHE, y1 + ny * LASCHE + uy * LASCHE],
    [x2 + nx * LASCHE - ux * LASCHE, y2 + ny * LASCHE - uy * LASCHE],
    [x2, y2],
  ];
  const mx = (x1 + x2) / 2 + nx * LASCHE / 2, my = (y1 + y2) / 2 + ny * LASCHE / 2 + 1;
  return `<polygon points="${p.map((q) => q.join(',')).join(' ')}" fill="#eef1f4" stroke="#000" stroke-width="0.3"/>` +
    `<text x="${mx}" y="${my}" font-size="2.6" text-anchor="middle" fill="#667">kleben</text>`;
}

function netz(ox, oy, mitLaschen) {
  let s = '';
  const besetzt = new Set(Object.values(NETZ).map(([a, b]) => a + ',' + b));
  for (const [id, [sp, z]] of Object.entries(NETZ)) {
    const x = ox + sp * K, y = oy + z * K;
    s += woerterbuch.generateSVG(Number(id)).replace('<svg ', `<svg x="${x}" y="${y}" width="${K}" height="${K}" `);
    s += `<text x="${x + K - 2}" y="${y + K - 1.8}" font-size="2.2" text-anchor="end" fill="#999">${id} ${SEITEN[id].name}</text>`;
    for (const r of ['n', 'o', 's', 'w']) {
      const [dx, dz] = NACHBAR[r];
      const hatLasche = LASCHEN.some(([lid, lr]) => lid === Number(id) && lr === r);
      const falz = mitLaschen && (besetzt.has(sp + dx + ',' + (z + dz)) || hatLasche);
      const [x1, y1, x2, y2] = kante(x, y, r);
      s += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${falz ? '#777' : '#000'}" stroke-width="0.3"${falz ? ' stroke-dasharray="2 1.5"' : ''}/>`;
      if (mitLaschen && hatLasche) s += lasche([x1, y1, x2, y2], r);
    }
  }
  return s;
}

function texte(x, y, zeilen) {
  return zeilen.map(([t, g], i) => `<text x="${x}" y="${y + i * 6}" font-size="${g}" fill="#1b232d" font-family="system-ui, sans-serif">${t}</text>`).join('');
}

function kontrollmass(x, y) {
  return `<line x1="${x}" y1="${y}" x2="${x + 50}" y2="${y}" stroke="#000" stroke-width="0.4"/>` +
    `<line x1="${x}" y1="${y - 2}" x2="${x}" y2="${y + 2}" stroke="#000" stroke-width="0.4"/>` +
    `<line x1="${x + 50}" y1="${y - 2}" x2="${x + 50}" y2="${y + 2}" stroke="#000" stroke-width="0.4"/>` +
    `<text x="${x}" y="${y + 6}" font-size="3.2" font-family="system-ui, sans-serif">Kontrollmaß: genau 5 cm</text>`;
}

// Seite 1: Faltnetz
const ox1 = (297 - (4 * K + LASCHE)) / 2, oy1 = (210 - 3 * K) / 2;
document.getElementById('seite1').innerHTML =
  netz(ox1, oy1, true) +
  texte(ox1 + 2 * K + 2, oy1 + 8, [
    ['AR-Würfel · Faltvorlage', 6],
    ['In Originalgröße (100 %) drucken, mattes Papier/Karton.', 3.2],
    ['Außen ausschneiden, gestrichelt falten,', 3.2],
    ['Laschen innen festkleben.', 3.2],
  ]) +
  kontrollmass(ox1 + 2 * K + 4, oy1 + 2 * K + 26);

// Seite 2: Einzelmarker für einen fertigen 6-cm-Würfel
const ox2 = (297 - 4 * K) / 2, oy2 = (210 - 3 * K) / 2;
document.getElementById('seite2').innerHTML =
  netz(ox2, oy2, false) +
  texte(ox2 + 2 * K + 2, oy2 + 8, [
    ['AR-Würfel · Einzelne Marker (6-cm-Würfel)', 4.6],
    ['Quadrate ausschneiden und so aufkleben, wie sie', 3.2],
    ['im Kreuz liegen: Kanten, die sich im Kreuz', 3.2],
    ['berühren, berühren sich auch auf dem Würfel.', 3.2],
  ]) +
  kontrollmass(ox2 + 2 * K + 4, oy2 + 2 * K + 26);

document.getElementById('drucken').addEventListener('click', () => window.print());
</script>
</body>
</html>
```

- [ ] **Step 2: Im Browser prüfen**

`http://localhost:8080/wuerfel-vorlage.html` öffnen. In der Konsole ausführen:
```js
[document.querySelectorAll('#seite1 svg').length, document.querySelectorAll('#seite2 svg').length, document.querySelectorAll('#seite1 polygon').length]
```
Expected: `[6, 6, 7]`, keine Konsolenfehler. Screenshot ansehen: Kreuz mit Marker 4 oben, 3-0-1-2 in der Mitte, 5 unten, sieben Laschen; Text und Kontrollmaß rechts in den freien Bereichen, nichts überlappt.

- [ ] **Step 3: Commit**

```bash
git add wuerfel-vorlage.html
git commit -m "Druckvorlage: Faltnetz mit Laschen und Einzelmarker"
```

---

### Task 9: Kamera, Bühne, Testobjekt, AR-Seite mit Prüfmodus

**Files:**
- Create: `js/kamera.js`, `js/buehne.js`, `js/testobjekt.js`, `js/ar.js`, `ar.html`, `css/ar.css`

- [ ] **Step 1: `js/kamera.js`**

```js
// Startet die Rückkamera und übersetzt Fehler in verständliche Meldungen.
export class KameraFehler extends Error {
  constructor(art, meldung) {
    super(meldung);
    this.art = art; // 'unsicher' | 'keine-api' | 'verweigert' | 'keine-kamera' | 'unbekannt'
  }
}

export async function starteKamera(video) {
  if (!window.isSecureContext) throw new KameraFehler('unsicher', 'Die Seite muss über https:// geöffnet werden.');
  if (!navigator.mediaDevices?.getUserMedia) throw new KameraFehler('keine-api', 'Dieser Browser kann die Kamera nicht verwenden.');
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
    });
    video.setAttribute('playsinline', '');
    video.muted = true;
    video.srcObject = stream;
    await video.play();
    return stream;
  } catch (e) {
    if (e.name === 'NotAllowedError') throw new KameraFehler('verweigert', 'Der Kamerazugriff wurde nicht erlaubt.');
    if (e.name === 'NotFoundError' || e.name === 'OverconstrainedError') throw new KameraFehler('keine-kamera', 'Es wurde keine Kamera gefunden.');
    throw new KameraFehler('unbekannt', `Die Kamera konnte nicht gestartet werden (${e.name}).`);
  }
}
```

- [ ] **Step 2: `js/buehne.js`**

```js
// Three.js-Szene, deren Kamera zur Erkennung passt. Einheit: cm. Der Anker ist die Würfelmitte.
import * as THREE from 'three';

export class Buehne {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.setPixelRatio(1);
    this.szene = new THREE.Scene();
    this.kamera = new THREE.PerspectiveCamera(50, 4 / 3, 1, 2000);
    this.anker = new THREE.Group();
    this.anker.visible = false;
    this.szene.add(this.anker);
    this.szene.add(new THREE.HemisphereLight(0xffffff, 0x404858, 1.0));
    const sonne = new THREE.DirectionalLight(0xffffff, 2.0);
    sonne.position.set(30, 60, 40);
    this.szene.add(sonne);
    this.einblendung = 0;
  }

  // bildBreite/-Hoehe und brennweitePx beziehen sich auf das Erkennungsbild;
  // anzeigeBreite/-Hoehe ist die CSS-Größe der AR-Fläche. Das Canvas wird wie das Video mit object-fit: cover gezeigt.
  anpassen({ bildBreite, bildHoehe, brennweitePx, anzeigeBreite, anzeigeHoehe }) {
    this.kamera.fov = (2 * Math.atan(bildHoehe / 2 / brennweitePx) * 180) / Math.PI;
    this.kamera.aspect = bildBreite / bildHoehe;
    this.kamera.updateProjectionMatrix();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const abdeckung = Math.max(anzeigeBreite / bildBreite, anzeigeHoehe / bildHoehe);
    const w = Math.round(bildBreite * abdeckung * dpr);
    const h = Math.round(bildHoehe * abdeckung * dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) this.renderer.setSize(w, h, false);
  }

  // lage: Ergebnis von WuerfelTracker.update. Blendet über ca. 150 ms ein bzw. aus.
  zeigeLage(lage, dtMs) {
    if (lage.sichtbar) {
      this.anker.position.fromArray(lage.position);
      this.anker.quaternion.fromArray(lage.quaternion);
    }
    const ziel = lage.sichtbar ? 1 : 0;
    this.einblendung += (ziel - this.einblendung) * Math.min(1, dtMs / 150);
    if (Math.abs(ziel - this.einblendung) < 0.01) this.einblendung = ziel;
    this.anker.visible = this.einblendung > 0;
    const s = Math.max(this.einblendung, 0.001);
    this.anker.scale.set(s, s, s);
  }

  render() {
    this.renderer.render(this.szene, this.kamera);
  }
}
```

- [ ] **Step 3: `js/testobjekt.js`**

```js
// Testobjekt für Meilenstein 1: Würfelumriss (türkis), Achsen (x rot, y grün, z blau)
// und ein Häuschen auf der Oberseite, dessen Tür zur Seite 0 (vorne) zeigt.
import * as THREE from 'three';

export function baueTestobjekt(kanteCm) {
  const k = kanteCm;
  const gruppe = new THREE.Group();

  gruppe.add(new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(k, k, k)),
    new THREE.LineBasicMaterial({ color: 0x00e5ff }),
  ));
  gruppe.add(new THREE.AxesHelper(k));

  const haus = new THREE.Group();
  const wand = new THREE.Mesh(new THREE.BoxGeometry(k * 0.6, k * 0.45, k * 0.6), new THREE.MeshStandardMaterial({ color: 0xf2e6c9 }));
  wand.position.y = k * 0.225;
  const dach = new THREE.Mesh(new THREE.ConeGeometry(k * 0.52, k * 0.35, 4), new THREE.MeshStandardMaterial({ color: 0xc0392b, flatShading: true }));
  dach.position.y = k * 0.45 + k * 0.175;
  dach.rotation.y = Math.PI / 4;
  const tuer = new THREE.Mesh(new THREE.BoxGeometry(k * 0.12, k * 0.22, k * 0.05), new THREE.MeshStandardMaterial({ color: 0x5b3a1e }));
  tuer.position.set(0, k * 0.11, k * 0.3);
  haus.add(wand, dach, tuer);
  haus.position.y = k / 2;
  gruppe.add(haus);

  return gruppe;
}
```

- [ ] **Step 4: `css/ar.css`**

```css
html, body { margin: 0; height: 100%; background: #0d1117; color: #e6edf3; font-family: system-ui, -apple-system, sans-serif; }
[hidden] { display: none !important; }
.start { min-height: 100%; box-sizing: border-box; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16px; padding: 24px; text-align: center; }
.start h1 { margin: 0; font-size: 2rem; }
.start p { margin: 0; color: #9da7b3; max-width: 32rem; }
#start-knopf { font: 600 1.25rem system-ui, sans-serif; min-height: 44px; padding: 16px 32px; border: 0; border-radius: 12px; background: #2f81f7; color: #fff; }
#start-knopf:disabled { opacity: .6; }
.start .fehler { color: #ff7b72; }
.start a { color: #8cb4ff; }
.ar { position: fixed; inset: 0; overflow: hidden; background: #000; }
.ar video, .ar canvas { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.hinweis { position: absolute; left: 50%; bottom: calc(24px + env(safe-area-inset-bottom, 0px)); transform: translateX(-50%); padding: 12px 20px; border-radius: 999px; background: rgba(0, 0, 0, .6); font-size: 1.1rem; white-space: nowrap; pointer-events: none; transition: opacity .3s; }
.hinweis.weg { opacity: 0; }
.debug-panel { position: absolute; top: calc(8px + env(safe-area-inset-top, 0px)); left: calc(8px + env(safe-area-inset-left, 0px)); display: flex; flex-direction: column; gap: 6px; padding: 8px 12px; border-radius: 8px; background: rgba(0, 0, 0, .65); font: 13px/1.4 ui-monospace, Menlo, monospace; }
.debug-panel input { vertical-align: middle; }
```

- [ ] **Step 5: `ar.html`**

```html
<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>AR-Würfel</title>
<link rel="stylesheet" href="css/ar.css">
<script type="importmap">{ "imports": { "three": "./lib/three/three.module.min.js" } }</script>
<script src="lib/aruco/cv.js"></script>
<script src="lib/aruco/svd.js"></script>
<script src="lib/aruco/posit1.js"></script>
<script src="lib/aruco/aruco.js"></script>
<script type="module" src="js/ar.js"></script>
</head>
<body>
<section id="start" class="start">
  <h1>AR-Würfel</h1>
  <p>Technik-Test: Würfelumriss, Achsenkreuz und Häuschen</p>
  <button id="start-knopf" type="button">AR starten</button>
  <p id="start-fehler" class="fehler" hidden></p>
  <p><a href="wuerfel-vorlage.html">Würfel-Vorlage drucken</a></p>
</section>
<section id="ar" class="ar" hidden>
  <video id="video" playsinline muted></video>
  <canvas id="buehne"></canvas>
  <canvas id="debug-ebene" hidden></canvas>
  <div id="hinweis" class="hinweis">Halte den Würfel ins Bild</div>
  <div id="debug-panel" class="debug-panel" hidden>
    <div id="debug-text">–</div>
    <label>Brennweite <input id="brennweite" type="range" min="0.6" max="1.6" step="0.02" value="1"> <span id="brennweite-wert">1.00</span></label>
  </div>
</section>
</body>
</html>
```

- [ ] **Step 6: `js/ar.js`**

```js
// Verdrahtet Kamera → Erkennung → Tracker → Bühne für ar.html. Prüfmodus mit ?debug=1.
import { starteKamera } from './kamera.js';
import { Erkennung } from './erkennung.js';
import { WuerfelTracker } from './wuerfel-tracker.js';
import { Buehne } from './buehne.js';
import { baueTestobjekt } from './testobjekt.js';
import { KANTE_CM } from './wuerfel-geometrie.js';

const $ = (id) => document.getElementById(id);
const DEBUG = new URLSearchParams(location.search).get('debug') === '1';
const ERKENNUNG_ABSTAND_MS = 33;
const SPEICHER_BRENNWEITE = 'ar-wuerfel-brennweite';

const video = $('video');
const erkennung = new Erkennung({ breite: 480 });
const tracker = new WuerfelTracker();
let buehne = null;
let lage = { sichtbar: false, seiten: 0 };
let letzteErkennung = 0;
let letzterFrame = 0;
let zuletztMarker = [];
let fps = 0, fpsZaehler = 0, fpsStart = 0;

function leseBrennweite() {
  try {
    const v = parseFloat(localStorage.getItem(SPEICHER_BRENNWEITE));
    return v >= 0.6 && v <= 1.6 ? v : 1;
  } catch {
    return 1;
  }
}

function speichereBrennweite(v) {
  try { localStorage.setItem(SPEICHER_BRENNWEITE, String(v)); } catch { /* egal */ }
}

function anpassen() {
  if (!buehne || !erkennung.canvas.width) return;
  const r = $('ar').getBoundingClientRect();
  buehne.anpassen({
    bildBreite: erkennung.canvas.width,
    bildHoehe: erkennung.canvas.height,
    brennweitePx: erkennung.brennweitePx,
    anzeigeBreite: r.width,
    anzeigeHoehe: r.height,
  });
}

function zeichneDebug(ergebnis) {
  const c = $('debug-ebene');
  if (c.width !== ergebnis.breite || c.height !== ergebnis.hoehe) {
    c.width = ergebnis.breite;
    c.height = ergebnis.hoehe;
  }
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#3fb950';
  ctx.fillStyle = '#3fb950';
  ctx.font = 'bold 16px system-ui';
  for (const m of ergebnis.marker) {
    ctx.beginPath();
    m.ecken.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
    ctx.stroke();
    ctx.fillText(String(m.id), m.ecken[0].x + 4, m.ecken[0].y + 16);
  }
}

function schleife(t) {
  requestAnimationFrame(schleife);
  const dt = letzterFrame ? t - letzterFrame : 16;
  letzterFrame = t;

  if (t - letzteErkennung >= ERKENNUNG_ABSTAND_MS && video.readyState >= 2) {
    letzteErkennung = t;
    const breiteVorher = erkennung.canvas.width;
    const hoeheVorher = erkennung.canvas.height;
    const ergebnis = erkennung.analysiere(video);
    if (erkennung.canvas.width !== breiteVorher || erkennung.canvas.height !== hoeheVorher) anpassen();
    lage = tracker.update(ergebnis.marker, t);
    zuletztMarker = ergebnis.marker;
    if (DEBUG) zeichneDebug(ergebnis);
  }

  buehne.zeigeLage(lage, dt);
  buehne.render();
  $('hinweis').classList.toggle('weg', lage.sichtbar);

  fpsZaehler++;
  if (t - fpsStart >= 1000) {
    fps = fpsZaehler;
    fpsZaehler = 0;
    fpsStart = t;
  }
  if (DEBUG) {
    $('debug-text').textContent =
      `${fps} Bilder/s · Seiten: ${lage.seiten} · Marker: ${zuletztMarker.map((m) => m.id).join(',') || '–'} · ` +
      `Bild ${erkennung.canvas.width}×${erkennung.canvas.height}`;
  }
}

function richtePruefmodusEin() {
  $('debug-panel').hidden = false;
  $('debug-ebene').hidden = false;
  const regler = $('brennweite');
  regler.value = String(erkennung.brennweiteFaktor);
  $('brennweite-wert').textContent = erkennung.brennweiteFaktor.toFixed(2);
  regler.addEventListener('input', () => {
    const v = Number(regler.value);
    erkennung.setzeBrennweiteFaktor(v);
    speichereBrennweite(v);
    $('brennweite-wert').textContent = v.toFixed(2);
    anpassen();
  });
}

$('start-knopf').addEventListener('click', async () => {
  $('start-knopf').disabled = true;
  $('start-fehler').hidden = true;
  $('ar').hidden = false; // Video muss sichtbar sein, damit iOS es abspielt
  try {
    await starteKamera(video);
  } catch (e) {
    $('ar').hidden = true;
    $('start-fehler').textContent = e.message + (e.art === 'verweigert'
      ? ' Erlaube die Kamera unter Einstellungen › Apps › Safari › Kamera und lade die Seite neu.'
      : '');
    $('start-fehler').hidden = false;
    $('start-knopf').disabled = false;
    return;
  }
  $('start').hidden = true;
  buehne = new Buehne($('buehne'));
  buehne.anker.add(baueTestobjekt(KANTE_CM));
  erkennung.setzeBrennweiteFaktor(leseBrennweite());
  if (DEBUG) richtePruefmodusEin();
  window.addEventListener('resize', anpassen);
  requestAnimationFrame(schleife);
});
```

- [ ] **Step 7: Im Browser prüfen (ohne echte Kamera)**

`http://localhost:8080/ar.html?debug=1` öffnen.
Expected: Startseite sichtbar, keine Konsolenfehler beim Laden (Import-Map, Three, js-aruco2 laden). Auf „AR starten“ klicken: In der Browser-Vorschau gibt es meist keine Kamera – erwartet ist dann die Meldung „Es wurde keine Kamera gefunden.“ oder „Der Kamerazugriff wurde nicht erlaubt.“ unter dem Knopf, kein Absturz. Gibt es eine (virtuelle) Kamera: AR-Fläche mit Hinweis „Halte den Würfel ins Bild“ und Prüfmodus-Panel mit Bildern/s.

Zusätzlich die Erkennung am Video simulieren, falls keine Kamera da ist: in der Konsole
```js
document.querySelector('#ar').hidden = false
```
muss die AR-Fläche zeigen, ohne Fehler (nur schwarzes Bild).

- [ ] **Step 8: Node-Tests erneut**

Run: `node --test "tests/*.test.mjs"`
Expected: PASS (nichts kaputtgegangen).

- [ ] **Step 9: Commit**

```bash
git add js/kamera.js js/buehne.js js/testobjekt.js js/ar.js ar.html css/ar.css
git commit -m "AR-Seite mit Testobjekt und Prüfmodus"
```

---

### Task 10: Einstiegsseite, Veröffentlichung auf GitHub Pages

**Files:**
- Create: `index.html`, `README.md`

- [ ] **Step 1: `index.html`**

```html
<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>AR-Würfel</title>
<link rel="stylesheet" href="css/ar.css">
<style>
  .liste { display: flex; flex-direction: column; gap: 12px; width: min(100%, 26rem); }
  .liste a { display: block; padding: 16px 20px; border-radius: 12px; background: #161b22; border: 1px solid #30363d; color: #e6edf3; text-decoration: none; text-align: left; }
  .liste a strong { display: block; font-size: 1.1rem; }
  .liste a span { color: #9da7b3; font-size: .95rem; }
</style>
</head>
<body>
<main class="start">
  <h1>AR-Würfel</h1>
  <p>Meilenstein 1: Technik-Test. Die Galerie mit Unterrichtsobjekten folgt.</p>
  <nav class="liste">
    <a href="ar.html"><strong>AR starten</strong><span>Testobjekt auf dem Würfel</span></a>
    <a href="ar.html?debug=1"><strong>AR im Prüfmodus</strong><span>Erkannte Marker, Bilder pro Sekunde, Brennweite</span></a>
    <a href="wuerfel-vorlage.html"><strong>Würfel-Vorlage drucken</strong><span>Faltnetz 6 cm und Einzelmarker</span></a>
  </nav>
</main>
</body>
</html>
```

`README.md`:
```markdown
# AR-Würfel

Web-App für Schul-iPads: Ein gedruckter 6-cm-Würfel mit ArUco-Markern wird über die Kamera erkannt, und ein 3D-Objekt sitzt darauf.

- App: https://wilski54.github.io/artest/
- Entwurf: docs/superpowers/specs/2026-11-30-ar-wuerfel-design.md
- Tests: `npm test` · Lokaler Server: `npm start` (http://localhost:8080)

Bibliotheken: js-aruco2 2.0.0 (MIT), three.js 0.170.0 (MIT), siehe `lib/*/LICENSE*`.
```

- [ ] **Step 2: Lokal prüfen**

`http://localhost:8080/` öffnen. Expected: drei Links, alle funktionieren.

- [ ] **Step 3: Commit und Push**

```bash
git add index.html README.md
git commit -m "Einstiegsseite und README"
git push -u origin main
```
Expected: Push auf `main` erfolgreich.

- [ ] **Step 4: GitHub Pages einschalten**

```bash
gh api -X POST repos/WIlski54/artest/pages -f "source[branch]=main" -f "source[path]=/"
```
Expected: JSON mit `"html_url": "https://wilski54.github.io/artest/"`. (Falls Pages schon aktiv ist: HTTP 409 – dann ist nichts zu tun.)

- [ ] **Step 5: Veröffentlichung prüfen**

Nach 1–2 Minuten:
```bash
gh api repos/WIlski54/artest/pages/builds/latest --jq .status
curl -s -o /dev/null -w "%{http_code}\n" https://wilski54.github.io/artest/ar.html
```
Expected: `built` und `200`. Danach `https://wilski54.github.io/artest/tests/erkennung-test.html` im Browser öffnen → Titel „OK“.

---

### Task 11: Abnahme auf den iPads (Stephan)

Keine Code-Änderung. Checkliste für Stephan:

- [ ] Druckvorlage drucken (100 %, matt/Karton), Kontrollmaß messen: 5 cm.
- [ ] Würfel falten und kleben.
- [ ] Auf einem **älteren** iPad (6./7. Generation) `https://wilski54.github.io/artest/ar.html?debug=1` öffnen, „AR starten“, Kamera erlauben.
- [ ] Würfel in 20–50 cm Abstand halten und langsam drehen. Prüfen:
  - Türkiser Umriss liegt genau auf den Würfelkanten (sonst Brennweiten-Regler verschieben, bis er passt, Wert notieren).
  - Häuschen steht auf der Seite „4 oben“, die Tür zeigt zur Seite „0 vorne“.
  - Objekt bleibt beim Drehen über Kanten hinweg ruhig (kein Springen/Zittern).
  - Anzeige „Bilder/s“ notieren.
- [ ] Dasselbe auf einem **neueren** iPad.
- [ ] Rückmeldung an Claude: Bilder/s je Gerät, passender Brennweitenwert, Auffälligkeiten (Zittern, Umklappen, Aussetzer bei bestimmtem Licht).
