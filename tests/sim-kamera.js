// Nur für Tests im Browser: ersetzt die Kamera durch einen virtuellen, sich drehenden Würfel mit den
// sechs Markern. Einbinden per Konsole: await import('./tests/sim-kamera.js').then(m => m.starteSimulation())
import * as THREE from 'three';
import { SEITEN } from '../js/wuerfel-geometrie.js';

export async function starteSimulation({ breite = 640, hoehe = 480, abstandCm = 38, kanteCm = 6, brennweiteFaktor = 1 } = {}) {
  const dict = new AR.Dictionary('ARUCO_MIP_36h12');
  const sc = document.createElement('canvas');
  sc.width = breite;
  sc.height = hoehe;
  const r = new THREE.WebGLRenderer({ canvas: sc });
  const szene = new THREE.Scene();
  const bg = document.createElement('canvas');
  bg.width = bg.height = 64;
  const bx = bg.getContext('2d');
  const verlauf = bx.createLinearGradient(0, 0, 64, 64);
  verlauf.addColorStop(0, '#cdb991');
  verlauf.addColorStop(1, '#71839c');
  bx.fillStyle = verlauf;
  bx.fillRect(0, 0, 64, 64);
  bx.fillStyle = '#4a6b4f';
  bx.fillRect(0, 48, 64, 16);
  szene.background = new THREE.CanvasTexture(bg);
  // Echte Kamera der Simulation: Brennweite = brennweiteFaktor · Bildbreite (die App nimmt 1,0 an)
  const kamera = new THREE.PerspectiveCamera((2 * Math.atan(hoehe / 2 / (breite * brennweiteFaktor)) * 180) / Math.PI, breite / hoehe, 1, 500);
  const wuerfel = new THREE.Group();
  wuerfel.position.set(0, 0, -abstandCm);
  szene.add(wuerfel);
  for (const id of [0, 1, 2, 3, 4, 5]) {
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(dict.generateSVG(id));
    await img.decode();
    const c = document.createElement('canvas');
    c.width = c.height = 200;
    const x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    x.drawImage(img, 0, 0, 200, 200);
    const tex = new THREE.CanvasTexture(c);
    tex.magFilter = THREE.NearestFilter;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(kanteCm, kanteCm), new THREE.MeshBasicMaterial({ map: tex }));
    const R = SEITEN[id].rot;
    m.matrixAutoUpdate = false;
    const h = kanteCm / 2;
    m.matrix.set(R[0][0], R[0][1], R[0][2], R[0][2] * h, R[1][0], R[1][1], R[1][2], R[1][2] * h, R[2][0], R[2][1], R[2][2], R[2][2] * h, 0, 0, 0, 1);
    wuerfel.add(m);
  }
  const steuerung = { wuerfel, angehalten: false, t: 0 };
  let vorher = performance.now();
  (function bild() {
    const jetzt = performance.now();
    if (!steuerung.angehalten) steuerung.t += (jetzt - vorher) / 1000;
    vorher = jetzt;
    const t = steuerung.t;
    wuerfel.rotation.set(0.5 + 0.35 * Math.sin(t * 0.7), t * 0.6, 0.15 * Math.sin(t * 0.5));
    r.render(szene, kamera);
    requestAnimationFrame(bild);
  })();
  const stream = sc.captureStream(30);
  navigator.mediaDevices.getUserMedia = async () => stream;
  window.simSteuerung = steuerung;
  return steuerung;
}

// Misst über dauerMs, wie oft der Würfel erfasst ist, und die Bilder pro Sekunde.
export async function messe(dauerMs = 5000) {
  const rate = () => new Promise((res) => {
    let n = 0;
    const t0 = performance.now();
    (function f() { n++; if (performance.now() - t0 < 1000) requestAnimationFrame(f); else res(n); })();
  });
  let sichtbar = 0, gesamt = 0;
  const ende = performance.now() + dauerMs;
  const fps = [];
  const zaehler = setInterval(() => {
    gesamt++;
    if (document.getElementById('hinweis').classList.contains('weg')) sichtbar++;
  }, 100);
  while (performance.now() < ende) fps.push(await rate());
  clearInterval(zaehler);
  return { anteilSichtbar: +(sichtbar / gesamt).toFixed(2), bilderProSekunde: fps };
}
