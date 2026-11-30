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
