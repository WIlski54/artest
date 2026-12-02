// Erzeugt eine künstliche Hand im MediaPipe-Format – für Node-Tests und zum Ausprobieren im Browser:
// await import('./tests/kunst-hand.mjs').then(m => handLabor.verarbeite(m.kunstErgebnis([{ pinch: true }])))

// Rechte Hand, Handfläche zur Kamera, Finger nach oben. Weltpunkte in Metern (y nach unten).
const GRUND = [
  [0, 0], // 0 Handgelenk
  [0.025, -0.02], [0.045, -0.04], [0.06, -0.06], [0.07, -0.08], // Daumen 1–4
  [0.025, -0.09], [0.027, -0.125], [0.028, -0.15], [0.03, -0.17], // Zeigefinger 5–8
  [0, -0.095], [0, -0.13], [0, -0.16], [0, -0.18], // Mittelfinger 9–12
  [-0.02, -0.09], [-0.022, -0.122], [-0.023, -0.148], [-0.024, -0.165], // Ringfinger 13–16
  [-0.038, -0.08], [-0.042, -0.105], [-0.044, -0.122], [-0.045, -0.136], // Kleiner Finger 17–20
];

// x, y: Handgelenk im Bild (0…1); winkel: Drehung in der Bildebene (Bogenmaß);
// kippen: Drehung um die Hochachse (Bogenmaß); skala: Bildhöhen pro Meter.
export function kunstHand({ x = 0.5, y = 0.7, pinch = false, winkel = 0, kippen = 0, skala = 2, seitenverhaeltnis = 4 / 3 } = {}) {
  const roh = GRUND.map(([px, py]) => ({ x: px, y: py, z: 0 }));
  if (pinch) {
    const spitze = roh[8];
    roh[4] = { x: spitze.x + 0.008, y: spitze.y + 0.006, z: 0 };
    roh[3] = { x: spitze.x + 0.025, y: spitze.y + 0.02, z: 0 };
  }
  const c = Math.cos(winkel), s = Math.sin(winkel);
  const ck = Math.cos(kippen), sk = Math.sin(kippen);
  const welt = roh.map((p) => {
    const rx = p.x * c - p.y * s;
    const ry = p.x * s + p.y * c;
    return { x: rx * ck + p.z * sk, y: ry, z: -rx * sk + p.z * ck };
  });
  const bild = welt.map((p) => ({ x: x + (p.x * skala) / seitenverhaeltnis, y: y + p.y * skala, z: p.z }));
  return { bild, welt };
}

// Ergebnis wie HandLandmarker.detectForVideo für mehrere Hände.
export function kunstErgebnis(haende) {
  const erzeugt = haende.map((h) => kunstHand(h));
  return {
    landmarks: erzeugt.map((h) => h.bild),
    worldLandmarks: erzeugt.map((h) => h.welt),
    handedness: erzeugt.map(() => [{ score: 0.99, index: 0, categoryName: 'Right', displayName: 'Right' }]),
  };
}
