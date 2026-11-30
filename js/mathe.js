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

// Konvexe Hülle von 2D-Punkten [[x,y], …] (Andrew's Monotone Chain), gegen den Uhrzeigersinn,
// ohne Punkte auf geraden Kanten.
export function konvexeHuelle(punkte) {
  const p = punkte.map((q) => [q[0], q[1]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const kreuz = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const unten = [];
  for (const q of p) {
    while (unten.length >= 2 && kreuz(unten[unten.length - 2], unten[unten.length - 1], q) <= 0) unten.pop();
    unten.push(q);
  }
  const oben = [];
  for (const q of p.slice().reverse()) {
    while (oben.length >= 2 && kreuz(oben[oben.length - 2], oben[oben.length - 1], q) <= 0) oben.pop();
    oben.push(q);
  }
  return unten.slice(0, -1).concat(oben.slice(0, -1));
}
