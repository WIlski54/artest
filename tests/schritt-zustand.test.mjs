import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nahe } from './hilfen.mjs';
import { hexZuRgb, zustandFuer, mische, sanft } from '../js/schritt-zustand.js';

test('hexZuRgb', () => {
  nahe(hexZuRgb('#ff8000'), [1, 128 / 255, 0]);
});

test('Überblick: nichts gefärbt, nicht auseinander, nichts gedreht', () => {
  assert.deepEqual(zustandFuer({ titel: 'Überblick' }), { farben: {}, explosion: 0, drehungen: {} });
});

test('Färben, Explosion, Drehen', () => {
  const z = zustandFuer({
    titel: 'x', faerben: { hirn: '#ff0000' }, explosion: 0.6,
    drehen: { netze: ['unterkiefer', 'zaehne_unten'], achse: 'kiefergelenk', winkel: 25 },
  });
  assert.deepEqual(z.farben, { hirn: [1, 0, 0, 1] });
  assert.equal(z.explosion, 0.6);
  assert.deepEqual(z.drehungen, {
    unterkiefer: { achse: 'kiefergelenk', winkel: 25 },
    zaehne_unten: { achse: 'kiefergelenk', winkel: 25 },
  });
});

test('mische: Anfang, Mitte, Ende', () => {
  const a = zustandFuer({ titel: 'a' });
  const b = zustandFuer({ titel: 'b', faerben: { hirn: '#ff0000' }, explosion: 0.6, drehen: { netze: ['uk'], achse: 'k', winkel: 20 } });
  assert.deepEqual(mische(a, b, 0), { farben: { hirn: [1, 0, 0, 0] }, explosion: 0, drehungen: { uk: { achse: 'k', winkel: 0 } } });
  const m = mische(a, b, 0.5);
  nahe(m.farben.hirn, [1, 0, 0, 0.5]);
  nahe(m.explosion, 0.3);
  nahe(m.drehungen.uk.winkel, 10);
  assert.deepEqual(mische(a, b, 1), b);
});

test('mische zurück zum Überblick lässt Farbe und Drehung auslaufen', () => {
  const b = zustandFuer({ titel: 'b', faerben: { hirn: '#00ff00' }, drehen: { netze: ['uk'], achse: 'k', winkel: 20 } });
  const z = mische(b, zustandFuer({ titel: 'a' }), 1);
  assert.deepEqual(z.farben, { hirn: [0, 1, 0, 0] });
  assert.deepEqual(z.drehungen, { uk: { achse: 'k', winkel: 0 } });
});

test('sanft: 0 → 0, 0,5 → 0,5, 1 → 1, dazwischen weich', () => {
  assert.equal(sanft(0), 0);
  assert.equal(sanft(0.5), 0.5);
  assert.equal(sanft(1), 1);
  assert.ok(sanft(0.1) < 0.1);
});
