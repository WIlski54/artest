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
