import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nahe } from './hilfen.mjs';
import { EINHEIT, matMul, rotX, rotY } from '../js/mathe.js';
import { markerLageAusWuerfel } from '../js/wuerfel-geometrie.js';
import { KANDIDATEN, uneinigkeit, besterFaktor, BrennweitenKalibrierung } from '../js/brennweite.js';

test('Kandidaten von 0,7 bis 1,6', () => {
  nahe(KANDIDATEN[0], 0.7);
  nahe(KANDIDATEN[KANDIDATEN.length - 1], 1.6);
});

test('uneinigkeit: gleiche Würfellagen → 0, verdrehte → größer', () => {
  const w = { rot: EINHEIT, pos: [0, 0, -30] };
  assert.equal(uneinigkeit([w, w]), 0);
  const v = { rot: rotY(10), pos: [0, 0, -30] };
  nahe(uneinigkeit([w, v]), 10, 1e-6);
  assert.equal(uneinigkeit([w]), null);
});

test('besterFaktor: Minimum mit Feinabstimmung zwischen den Stützstellen', () => {
  const ks = [1.0, 1.1, 1.2, 1.3];
  const kosten = ks.map((k) => (k - 1.13) ** 2);
  nahe(besterFaktor(ks, kosten), 1.13, 1e-9);
  // Minimum am Rand: kein Ausreißen über den Bereich hinaus
  nahe(besterFaktor(ks, [1, 2, 3, 4]), 1.0);
});

// Künstliche Kamera: Die Würfellagen aus verschiedenen Seiten stimmen nur bei Faktor 1,25 überein.
function poseFuer(wahr) {
  return (marker, breite, hoehe, faktor) => {
    const fehler = (faktor - wahr) * 40; // Grad Verdrehung, je Seite unterschiedlich
    const w = { rot: matMul(rotY(fehler * (marker.id % 2 ? 1 : -1)), rotX(fehler * 0.5 * (marker.id > 2 ? 1 : -1))), pos: [0, 0, -30 * faktor] };
    return markerLageAusWuerfel(marker.id, w);
  };
}

function probe(ids) {
  return { breite: 480, hoehe: 360, marker: ids.map((id) => ({ id, ecken: [] })) };
}

test('Kalibrierung findet den wahren Faktor', () => {
  const k = new BrennweitenKalibrierung({ poseFuer: poseFuer(1.25), minProben: 6, abstandMs: 0 });
  for (let i = 0; i < 8; i++) k.sammle(probe([i % 6, (i + 1) % 6]), i * 100);
  k.sammle(probe([0]), 900); // eine Seite allein zählt nicht
  assert.equal(k.proben.length, 8);
  let ergebnis = null;
  for (let i = 0; i < KANDIDATEN.length + 1 && !ergebnis; i++) ergebnis = k.schritt();
  assert.ok(ergebnis, 'nach einer Runde liegt ein Ergebnis vor');
  nahe(ergebnis, 1.25, 0.02);
});

test('Kalibrierung wartet auf genug Proben und glättet später', () => {
  const k = new BrennweitenKalibrierung({ poseFuer: poseFuer(1.4), minProben: 6, abstandMs: 0, start: 1.0, bekannt: true });
  for (let i = 0; i < 3; i++) k.sammle(probe([0, 1]), i);
  assert.equal(k.schritt(), null);
  for (let i = 3; i < 8; i++) k.sammle(probe([i % 6, (i + 2) % 6]), i);
  let e = null;
  for (let i = 0; i < KANDIDATEN.length + 1 && !e; i++) e = k.schritt();
  // gespeicherter Startwert 1,0 wird nur teilweise Richtung 1,4 verschoben
  assert.ok(e > 1.0 && e < 1.4, `geglättet: ${e}`);
});
