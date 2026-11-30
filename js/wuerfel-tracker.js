// Fügt die Marker-Lagen aller sichtbaren Seiten zu einer geglätteten Würfel-Lage zusammen.
import { quatAusMatrix, quatDot, quatMittel, quatNorm, quatWinkel, vecMittel } from './mathe.js';
import { wuerfelLageAusMarker } from './wuerfel-geometrie.js';
import { OneEuro } from './glaettung.js';

export class WuerfelTracker {
  constructor({
    haltezeitMs = 1200, // so lange bleibt das Objekt stehen, wenn z. B. ein Finger den Marker verdeckt
    positionFilter = { minCutoff: 1.0, beta: 0.05 },
    drehFilter = { minCutoff: 1.0, beta: 0.5 },
  } = {}) {
    this.haltezeitMs = haltezeitMs;
    this.posFilter = new OneEuro(positionFilter);
    this.quatFilter = new OneEuro(drehFilter);
    this.letzte = null;
    this.zuletztGesehen = -Infinity;
  }

  update(messungen, zeitMs) {
    const kandidaten = [];
    for (const m of messungen) {
      const w = wuerfelLageAusMarker(m.id, this.waehleLage(m));
      if (!w) continue;
      kandidaten.push({ q: quatAusMatrix(w.rot), pos: w.pos, gewicht: Math.max(m.flaeche, 1) });
    }

    if (kandidaten.length === 0) {
      if (this.letzte && zeitMs - this.zuletztGesehen <= this.haltezeitMs) {
        return { sichtbar: true, ...this.letzte, seiten: 0 };
      }
      this.zuruecksetzen();
      return { sichtbar: false, seiten: 0 };
    }

    let q = quatMittel(kandidaten.map((k) => ({ q: k.q, w: k.gewicht })));
    const pos = vecMittel(kandidaten.map((k) => ({ v: k.pos, w: k.gewicht })));
    if (this.letzte && quatDot(q, this.letzte.quaternion) < 0) q = q.map((c) => -c);

    this.letzte = {
      position: this.posFilter.filter(pos, zeitMs),
      quaternion: quatNorm(this.quatFilter.filter(q, zeitMs)),
    };
    this.zuletztGesehen = zeitMs;
    return { sichtbar: true, ...this.letzte, seiten: kandidaten.length };
  }

  // POSIT liefert bei flachen Markern zwei mögliche Lagen. Nimm die, die zur letzten Würfel-Lage passt,
  // solange ihr Fehler nicht deutlich größer ist.
  waehleLage(m) {
    if (!m.alternativ || !this.letzte) return m.best;
    if (m.alternativ.fehler < 0 || m.alternativ.fehler > 3 * Math.max(m.best.fehler, 0.5)) return m.best;
    const wb = wuerfelLageAusMarker(m.id, m.best);
    const wa = wuerfelLageAusMarker(m.id, m.alternativ);
    if (!wb || !wa) return m.best;
    const db = quatWinkel(quatAusMatrix(wb.rot), this.letzte.quaternion);
    const da = quatWinkel(quatAusMatrix(wa.rot), this.letzte.quaternion);
    return da < db ? m.alternativ : m.best;
  }

  zuruecksetzen() {
    this.posFilter.reset();
    this.quatFilter.reset();
    this.letzte = null;
    this.zuletztGesehen = -Infinity;
  }
}
