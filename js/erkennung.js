// Findet die Würfel-Marker in einem Bild und berechnet für jeden die Lage (Three-Koordinaten, cm).
// Benötigt die klassischen Skripte lib/aruco/{cv,svd,posit1,aruco}.js (Globale AR und POS).
import { MARKER_CM, markerLageAusPosit } from './wuerfel-geometrie.js';

const MAX_ID = 5;

function quelleMasse(q) {
  return { w: q.videoWidth || q.naturalWidth || q.width, h: q.videoHeight || q.naturalHeight || q.height };
}

function polygonFlaeche(p) {
  let a = 0;
  for (let i = 0; i < p.length; i++) {
    const j = (i + 1) % p.length;
    a += p[i].x * p[j].y - p[j].x * p[i].y;
  }
  return Math.abs(a) / 2;
}

export class Erkennung {
  constructor({ breite = 480 } = {}) {
    this.breite = breite;
    this.canvas = document.createElement('canvas');
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
    this.detector = new AR.Detector({ dictionaryName: 'ARUCO_MIP_36h12' });
    this.brennweiteFaktor = 1.0; // Brennweite in Pixeln = Faktor · Bildbreite
    this.posit = null;
  }

  get brennweitePx() {
    return this.brennweiteFaktor * this.canvas.width;
  }

  setzeBrennweiteFaktor(f) {
    this.brennweiteFaktor = f;
    this.posit = null;
  }

  // Lage eines bereits gefundenen Markers bei einem anderen Brennweiten-Faktor (für die Kalibrierung).
  markerLageFuer(marker, breite, hoehe, faktor) {
    if (!this.positProFaktor) this.positProFaktor = new Map();
    const schluessel = `${faktor}|${breite}`;
    let posit = this.positProFaktor.get(schluessel);
    if (!posit) {
      posit = new POS.Posit(MARKER_CM, faktor * breite);
      this.positProFaktor.set(schluessel, posit);
    }
    const pose = posit.pose(marker.ecken.map((c) => ({ x: c.x - breite / 2, y: hoehe / 2 - c.y })));
    if (!(pose.bestError >= 0)) return null;
    return markerLageAusPosit(pose.bestRotation, pose.bestTranslation);
  }

  // quelle: <video>, <canvas> oder <img>. Gibt { marker, breite, hoehe } zurück; Ecken in Bildpixeln.
  analysiere(quelle) {
    const { w: qw, h: qh } = quelleMasse(quelle);
    if (!qw || !qh) return { marker: [], breite: 0, hoehe: 0 };
    const w = Math.min(this.breite, qw);
    const h = Math.round((qh * w) / qw);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
      this.posit = null;
    }
    if (!this.posit) this.posit = new POS.Posit(MARKER_CM, this.brennweitePx);

    this.ctx.drawImage(quelle, 0, 0, w, h);
    const gefunden = this.detector.detect(this.ctx.getImageData(0, 0, w, h));

    const marker = [];
    for (const m of gefunden) {
      if (m.id > MAX_ID) continue;
      const ecken = m.corners.map((c) => ({ x: c.x - w / 2, y: h / 2 - c.y }));
      const pose = this.posit.pose(ecken);
      if (!(pose.bestError >= 0)) continue;
      marker.push({
        id: m.id,
        ecken: m.corners,
        flaeche: polygonFlaeche(m.corners),
        best: { ...markerLageAusPosit(pose.bestRotation, pose.bestTranslation), fehler: pose.bestError },
        alternativ: pose.alternativeError >= 0
          ? { ...markerLageAusPosit(pose.alternativeRotation, pose.alternativeTranslation), fehler: pose.alternativeError }
          : null,
      });
    }
    return { marker, breite: w, hoehe: h };
  }
}
