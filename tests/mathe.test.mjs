import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nahe } from './hilfen.mjs';
import {
  EINHEIT, matMul, matTrans, matVec, rotX, rotY, rotZ,
  quatAusMatrix, matrixAusQuat, quatWinkel, quatMittel, vecMittel, konvexeHuelle,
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

test('konvexeHuelle: Quadrat mit Innenpunkt, gegen den Uhrzeigersinn', () => {
  const h = konvexeHuelle([[0, 0], [2, 0], [1, 1], [2, 2], [0, 2], [1, 0]]);
  nahe(h, [[0, 0], [2, 0], [2, 2], [0, 2]]);
});

test('konvexeHuelle: projizierter Würfel hat höchstens 6 Ecken', () => {
  const punkte = [];
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) {
    // schräg gedrehter Würfel, einfach auf xy projiziert
    const a = x * 0.8 + z * 0.6, b = y * 0.9 + (-x * 0.6 + z * 0.8) * 0.3;
    punkte.push([a, b]);
  }
  const h = konvexeHuelle(punkte);
  assert.ok(h.length >= 4 && h.length <= 6, `Ecken: ${h.length}`);
});
