// Automatisches Einmessen der Kamerabrennweite.
// Idee: Sieht die Kamera zwei oder mehr Würfelseiten, muss jede Seite dieselbe Würfellage ergeben.
// Das klappt nur mit der richtigen Brennweite. Für jeden Kandidaten wird die Uneinigkeit der Seiten
// über die gesammelten Proben bestimmt (Median, robust gegen Ausreißer); der beste Kandidat gewinnt.
// Die Auswertung läuft in kleinen Schritten (ein Kandidat pro Aufruf), damit ältere iPads nicht stocken.
import { wuerfelLageAusMarker } from './wuerfel-geometrie.js';
import { quatAusMatrix, quatWinkel } from './mathe.js';

export const KANDIDATEN = Array.from({ length: 19 }, (_, i) => +(0.7 + i * 0.05).toFixed(2));

// Mittlere Uneinigkeit aller Seitenpaare: Winkel in Grad + Ortsabweichung in Prozent der Entfernung.
export function uneinigkeit(lagen) {
  let summe = 0, n = 0;
  for (let a = 0; a < lagen.length; a++) {
    for (let b = a + 1; b < lagen.length; b++) {
      const pa = lagen[a].pos, pb = lagen[b].pos;
      const winkel = (quatWinkel(quatAusMatrix(lagen[a].rot), quatAusMatrix(lagen[b].rot)) * 180) / Math.PI;
      const entfernung = (Math.hypot(...pa) + Math.hypot(...pb)) / 2 || 1;
      const ort = (Math.hypot(pa[0] - pb[0], pa[1] - pb[1], pa[2] - pb[2]) / entfernung) * 100;
      summe += winkel + ort;
      n++;
    }
  }
  return n ? summe / n : null;
}

// Kandidat mit den geringsten Kosten, verfeinert über eine Parabel durch die Nachbarn.
export function besterFaktor(kandidaten, kosten) {
  let i = 0;
  for (let k = 1; k < kosten.length; k++) if (kosten[k] < kosten[i]) i = k;
  if (i === 0 || i === kosten.length - 1) return kandidaten[i];
  const [a, b, c] = [kosten[i - 1], kosten[i], kosten[i + 1]];
  const nenner = a - 2 * b + c;
  if (nenner <= 0) return kandidaten[i];
  const schritt = kandidaten[i + 1] - kandidaten[i];
  const versatz = ((a - c) / (2 * nenner)) * schritt;
  return Math.min(kandidaten[i + 1], Math.max(kandidaten[i - 1], kandidaten[i] + versatz));
}

function median(werte) {
  const s = [...werte].sort((x, y) => x - y);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export class BrennweitenKalibrierung {
  // poseFuer(marker, breite, hoehe, faktor) → Marker-Lage { rot, pos } oder null
  // start: aktueller Faktor; bekannt: true, wenn er schon einmal eingemessen wurde (dann wird geglättet)
  constructor({ poseFuer, start = 1, bekannt = false, minProben = 15, maxProben = 40, abstandMs = 250 }) {
    this.poseFuer = poseFuer;
    this.faktor = start;
    this.bekannt = bekannt;
    this.minProben = minProben;
    this.maxProben = maxProben;
    this.abstandMs = abstandMs;
    this.proben = [];
    this.neue = 0;
    this.letzte = -Infinity;
    this.runde = null;
    this.runden = 0;
  }

  // ergebnis: Rückgabe von Erkennung.analysiere (marker mit id und ecken, breite, hoehe)
  sammle(ergebnis, zeitMs) {
    if (ergebnis.marker.length < 2 || zeitMs - this.letzte < this.abstandMs) return;
    this.letzte = zeitMs;
    this.proben.push({
      breite: ergebnis.breite,
      hoehe: ergebnis.hoehe,
      marker: ergebnis.marker.map((m) => ({ id: m.id, ecken: m.ecken.map((p) => ({ x: p.x, y: p.y })) })),
    });
    if (this.proben.length > this.maxProben) this.proben.shift();
    this.neue++;
  }

  kosten(faktor, proben) {
    const werte = [];
    for (const p of proben) {
      const lagen = p.marker
        .map((m) => {
          const lage = this.poseFuer(m, p.breite, p.hoehe, faktor);
          return lage && wuerfelLageAusMarker(m.id, lage);
        })
        .filter(Boolean);
      const u = uneinigkeit(lagen);
      if (u !== null && Number.isFinite(u)) werte.push(u);
    }
    return werte.length ? median(werte) : Infinity;
  }

  // Einen Kandidaten auswerten. Gibt am Ende einer Runde den neuen Faktor zurück, sonst null.
  schritt() {
    if (!this.runde) {
      const genug = this.proben.length >= this.minProben && this.neue >= (this.runden ? this.minProben / 2 : this.minProben);
      if (!genug) return null;
      this.runde = { i: 0, kosten: [], proben: this.proben.slice() };
      this.neue = 0;
    }
    const r = this.runde;
    r.kosten.push(this.kosten(KANDIDATEN[r.i], r.proben));
    r.i++;
    if (r.i < KANDIDATEN.length) return null;
    this.runde = null;
    if (!r.kosten.some(Number.isFinite)) return null;
    const bester = besterFaktor(KANDIDATEN, r.kosten);
    this.faktor = this.bekannt || this.runden > 0 ? 0.6 * this.faktor + 0.4 * bester : bester;
    this.runden++;
    return +this.faktor.toFixed(3);
  }
}
