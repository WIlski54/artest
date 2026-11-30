import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bereiteObjektVor, skalierung } from '../js/objekt-daten.js';

const anker = {
  punkte: {
    stirnbein: { netz: 'stirnbein', position: [0, 18, 5], normale: [0, 1, 0] },
    scheitelbein_r: { netz: 'scheitelbein_r', position: [-6, 15, 0], normale: [-1, 0, 0] },
    augenhoehle: { netz: 'keilbein', position: [-2, 10, 4], normale: [0, 0, 1] },
    bereich_hirn: { netz: 'stirnbein', position: [0, 18, 5], normale: [0, 1, 0] },
  },
  achsen: { kiefergelenk: [[4, 7.5, 0.7], [-4, 7.5, 0.8]] },
};

function objekt(extra = {}) {
  return {
    titel: 'Schädel',
    gruppen: { hirn: 'Hirnschädel' },
    teile: [
      { id: 'stirnbein', name: 'Stirnbein', gruppe: 'hirn' },
      { id: 'scheitelbein', name: 'Scheitelbein', gruppe: 'hirn', netze: ['scheitelbein_r', 'scheitelbein_l'] },
      { id: 'unterkiefer', name: 'Unterkiefer' },
    ],
    punkte: [{ id: 'augenhoehle', name: 'Augenhöhle' }, { id: 'ohne_anker', name: 'Fehlt' }],
    ...extra,
  };
}

test('Standardwerte', () => {
  const o = bereiteObjektVor({ titel: 'X' });
  assert.equal(o.groesse, 1.2);
  assert.equal(o.sockel, null);
  assert.equal(o.modell, 'modell.glb');
  assert.deepEqual(o.schritte.map((s) => s.titel), ['Überblick']);
});

test('Teile ohne netze bekommen ihr eigenes Netz; netzZuTeil deckt alle Netze ab', () => {
  const o = bereiteObjektVor(objekt(), anker);
  assert.deepEqual(o.netzZuTeil, {
    stirnbein: 'stirnbein', scheitelbein_r: 'scheitelbein', scheitelbein_l: 'scheitelbein', unterkiefer: 'unterkiefer',
  });
});

test('Etiketten nur für Netze und Punkte mit Anker', () => {
  const o = bereiteObjektVor(objekt(), anker);
  assert.deepEqual(o.etiketten.map((e) => [e.id, e.bezug, e.text]), [
    ['stirnbein', 'stirnbein', 'Stirnbein'],
    ['scheitelbein_r', 'scheitelbein', 'Scheitelbein'],
    ['augenhoehle', 'augenhoehle', 'Augenhöhle'],
  ]);
  assert.equal(o.etiketten[2].netz, 'keilbein');
});

test('eintraege enthält Teile und Punkte', () => {
  const o = bereiteObjektVor(objekt(), anker);
  assert.equal(o.eintraege.scheitelbein.name, 'Scheitelbein');
  assert.equal(o.eintraege.augenhoehle.art, 'punkt');
});

test('Fehler: Netz gehört zu zwei Teilen', () => {
  const o = objekt();
  o.teile.push({ id: 'doppelt', name: 'Doppelt', netze: ['stirnbein'] });
  assert.throws(() => bereiteObjektVor(o, anker), /stirnbein.*zwei Teilen/);
});

test('Fehler: unbekannte Gruppe in Teil und Schritt', () => {
  const o = objekt();
  o.teile[2].gruppe = 'gibtsnicht';
  assert.throws(() => bereiteObjektVor(o, anker), /unbekannte Gruppe „gibtsnicht“/);
  assert.throws(() => bereiteObjektVor(objekt({ schritte: [{ titel: 'A', faerben: { nix: '#fff' } }] }), anker), /Schritt 1.*unbekannte Gruppe „nix“/);
});

test('Fehler: Schritt mit fehlender Achse, fehlendem Netz oder Bereich-Punkt', () => {
  assert.throws(() => bereiteObjektVor(objekt({ schritte: [{ titel: 'A', drehen: { netze: ['unterkiefer'], achse: 'weg', winkel: 20 } }] }), anker), /Achse „weg“/);
  assert.throws(() => bereiteObjektVor(objekt({ schritte: [{ titel: 'A', drehen: { netze: ['kinn'], achse: 'kiefergelenk', winkel: 20 } }] }), anker), /Netz „kinn“/);
  assert.throws(() => bereiteObjektVor(objekt({ schritte: [{ titel: 'A', bereiche: [{ text: 'X', punkt: 'nirgends' }] }] }), anker), /Punkt „nirgends“/);
});

test('gültige Schritte bleiben erhalten', () => {
  const o = bereiteObjektVor(objekt({
    schritte: [
      { titel: 'Überblick' },
      { titel: 'Farben', faerben: { hirn: '#e0a040' }, bereiche: [{ text: 'Hirnschädel', punkt: 'bereich_hirn' }] },
      { titel: 'Auseinander', explosion: 0.6 },
      { titel: 'Kiefer', drehen: { netze: ['unterkiefer'], achse: 'kiefergelenk', winkel: 25 } },
    ],
  }), anker);
  assert.equal(o.schritte.length, 4);
  assert.deepEqual(o.achsen.kiefergelenk, anker.achsen.kiefergelenk);
});

test('skalierung: Länge in Würfelkanten', () => {
  assert.ok(Math.abs(skalierung(20, 1.4, 6) - 0.42) < 1e-12);
});
