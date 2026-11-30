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

test('Standard: verdeckter Würfel bleibt 1,2 s stehen (Finger auf dem Marker)', () => {
  const t = new WuerfelTracker();
  const pos = [1, 2, -35];
  t.update([messung(0, { rot: EINHEIT, pos })], 0);
  const waehrend = t.update([], 1100);
  assert.equal(waehrend.sichtbar, true);
  nahe(waehrend.position, pos, 1e-9);
  assert.equal(t.update([], 1300).sichtbar, false);
});
