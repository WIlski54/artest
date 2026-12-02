// node --test "labor/hand/tests/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pinchMass, PinchFilter, greifPunkt, handGroesse, handBasis, HandZuordnung, naechsterGriff } from '../js/gesten.js';
import { kunstHand } from './kunst-hand.mjs';

const nah = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ≉ ${b}`);
const skalar = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

test('Pinch-Maß unterscheidet geschlossene und offene Hand', () => {
  assert.ok(pinchMass(kunstHand({ pinch: true }).welt) < 0.2);
  assert.ok(pinchMass(kunstHand({ pinch: false }).welt) > 0.8);
});

test('Pinch-Maß hängt nicht von der Handgröße ab', () => {
  const klein = kunstHand({ pinch: false }).welt;
  const gross = klein.map((p) => ({ x: p.x * 1.4, y: p.y * 1.4, z: p.z * 1.4 }));
  nah(pinchMass(klein), pinchMass(gross));
});

test('PinchFilter schließt sofort und öffnet erst nach zwei offenen Bildern', () => {
  const f = new PinchFilter();
  assert.equal(f.aktualisiere(0.9), false);
  assert.equal(f.aktualisiere(0.2), true);
  assert.equal(f.aktualisiere(0.42), true); // zwischen den Grenzen: bleibt zu
  assert.equal(f.aktualisiere(0.8), true); // erstes offenes Bild
  assert.equal(f.aktualisiere(0.2), true); // Zähler zurück
  assert.equal(f.aktualisiere(0.8), true);
  assert.equal(f.aktualisiere(0.8), false);
});

test('Greifpunkt liegt zwischen Daumen und Zeigefinger', () => {
  const { bild } = kunstHand({ pinch: true });
  const g = greifPunkt(bild);
  nah(g.x, (bild[4].x + bild[8].x) / 2);
  nah(g.y, (bild[4].y + bild[8].y) / 2);
});

test('Handgröße wächst mit der Nähe und bleibt bei Drehung in der Bildebene gleich', () => {
  const fern = handGroesse(kunstHand({ skala: 1 }).bild, 4 / 3);
  const nahDran = handGroesse(kunstHand({ skala: 2 }).bild, 4 / 3);
  nah(nahDran / fern, 2, 1e-9);
  nah(handGroesse(kunstHand({ skala: 2, winkel: 0.7 }).bild, 4 / 3), nahDran, 1e-9);
});

test('Hand-Achsenkreuz ist orthonormal und folgt der Drehung', () => {
  const b0 = handBasis(kunstHand().welt);
  for (const v of [b0.x, b0.y, b0.z]) nah(skalar(v, v), 1);
  nah(skalar(b0.x, b0.y), 0);
  nah(skalar(b0.x, b0.z), 0);
  const b1 = handBasis(kunstHand({ winkel: 0.5 }).welt);
  nah(Math.acos(skalar(b0.x, b1.x)), 0.5);
  nah(Math.acos(skalar(b0.y, b1.y)), 0.5);
  nah(skalar(b0.z, b1.z), 1); // Drehung in der Bildebene lässt die Flächennormale stehen
  const b2 = handBasis(kunstHand({ kippen: 0.4 }).welt);
  nah(Math.acos(Math.min(1, skalar(b0.z, b2.z))), 0.4);
});

test('HandZuordnung behält Kennungen, auch wenn die Reihenfolge wechselt', () => {
  const z = new HandZuordnung();
  const [a, b] = z.ordne([{ x: 0.2, y: 0.5 }, { x: 0.8, y: 0.5 }], 0);
  assert.notEqual(a, b);
  assert.deepEqual(z.ordne([{ x: 0.79, y: 0.52 }, { x: 0.22, y: 0.5 }], 66), [b, a]);
});

test('HandZuordnung gibt nach kurzem Aussetzer dieselbe, nach langem eine neue Kennung', () => {
  const z = new HandZuordnung({ haltMs: 400 });
  const [a] = z.ordne([{ x: 0.5, y: 0.5 }], 0);
  z.ordne([], 100);
  assert.deepEqual(z.ordne([{ x: 0.52, y: 0.5 }], 300), [a]);
  z.ordne([], 400);
  const [c] = z.ordne([{ x: 0.52, y: 0.5 }], 1000);
  assert.notEqual(c, a);
});

const FREI = { modus: 'frei', ids: [], verlorenSeit: null };

test('Greifen nur mit Pinch nahe am Objekt', () => {
  assert.equal(naechsterGriff(FREI, [{ id: 1, pinch: true, nah: false }], 0).zustand.modus, 'frei');
  assert.equal(naechsterGriff(FREI, [{ id: 1, pinch: false, nah: true }], 0).zustand.modus, 'frei');
  const r = naechsterGriff(FREI, [{ id: 1, pinch: true, nah: true }], 0);
  assert.deepEqual(r.zustand.ids, [1]);
  assert.equal(r.neuAnsetzen, true);
});

test('Gegriffen bleibt gegriffen, auch weit weg vom Objekt; Öffnen lässt los', () => {
  const eins = { modus: 'eins', ids: [1], verlorenSeit: null };
  const r = naechsterGriff(eins, [{ id: 1, pinch: true, nah: false }], 10);
  assert.equal(r.zustand.modus, 'eins');
  assert.equal(r.neuAnsetzen, false);
  assert.equal(naechsterGriff(eins, [{ id: 1, pinch: false, nah: true }], 20).zustand.modus, 'frei');
});

test('Zweite greifende Hand startet den Zoom, Loslassen einer Hand kehrt zurück', () => {
  const eins = { modus: 'eins', ids: [1], verlorenSeit: null };
  const zwei = naechsterGriff(eins, [{ id: 1, pinch: true }, { id: 2, pinch: true }], 0);
  assert.deepEqual(zwei.zustand, { modus: 'zwei', ids: [1, 2], verlorenSeit: null });
  assert.equal(zwei.neuAnsetzen, true);
  const ohneZoom = naechsterGriff(eins, [{ id: 1, pinch: true }, { id: 2, pinch: true }], 0, { zweiHaende: false });
  assert.equal(ohneZoom.zustand.modus, 'eins');
  const zurueck = naechsterGriff(zwei.zustand, [{ id: 1, pinch: false }, { id: 2, pinch: true }], 10);
  assert.deepEqual(zurueck.zustand.ids, [2]);
  assert.equal(zurueck.neuAnsetzen, true);
});

test('Kurz verschwundene Hand hält das Objekt fest, lange verschwundene lässt los', () => {
  const eins = { modus: 'eins', ids: [1], verlorenSeit: null };
  const weg = naechsterGriff(eins, [], 100);
  assert.equal(weg.zustand.modus, 'eins');
  assert.equal(weg.zustand.verlorenSeit, 100);
  const wieder = naechsterGriff(weg.zustand, [{ id: 1, pinch: true }], 300);
  assert.equal(wieder.zustand.modus, 'eins');
  assert.equal(wieder.neuAnsetzen, true);
  const zuLange = naechsterGriff(naechsterGriff(weg.zustand, [], 300).zustand, [], 600);
  assert.equal(zuLange.zustand.modus, 'frei');
});
