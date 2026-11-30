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
