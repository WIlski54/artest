// Reine Gesten-Logik ohne Three.js und ohne DOM – in Node testbar.
// Handpunkte wie bei MediaPipe: Bildpunkte {x, y} normiert 0…1 (x nach rechts, y nach unten),
// Weltpunkte {x, y, z} in Metern um die Hand herum (x rechts, y unten, z von der Kamera weg).

export const PUNKT = {
  HANDGELENK: 0,
  DAUMEN_SPITZE: 4,
  ZEIGE_GRUND: 5,
  ZEIGE_SPITZE: 8,
  MITTEL_GRUND: 9,
  KLEIN_GRUND: 17,
};

export function abstand3(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0));
}

// Abstand im Bild, mit Seitenverhältnis (Breite/Höhe), damit x und y gleich zählen. Einheit: Bildhöhe.
export function abstandBild(a, b, seitenverhaeltnis = 1) {
  return Math.hypot((a.x - b.x) * seitenverhaeltnis, a.y - b.y);
}

// Daumen-Zeigefinger-Abstand geteilt durch die Handlänge (Handgelenk → Mittelfinger-Grundgelenk).
// Unabhängig davon, wie weit die Hand von der Kamera weg ist. Zusammen ≈ 0,1–0,3, offen ≈ 0,7–1,2.
export function pinchMass(welt) {
  const hand = abstand3(welt[PUNKT.HANDGELENK], welt[PUNKT.MITTEL_GRUND]);
  if (!(hand > 0)) return Infinity;
  return abstand3(welt[PUNKT.DAUMEN_SPITZE], welt[PUNKT.ZEIGE_SPITZE]) / hand;
}

// Schließt sofort, öffnet erst nach mehreren offenen Bildern (Hysterese gegen Flackern).
export class PinchFilter {
  constructor({ zu = 0.35, auf = 0.5, aufBilder = 2 } = {}) {
    this.grenzeZu = zu;
    this.grenzeAuf = auf;
    this.aufBilder = aufBilder;
    this.zu = false;
    this.aufZaehler = 0;
  }

  aktualisiere(mass) {
    if (!this.zu) {
      if (mass < this.grenzeZu) {
        this.zu = true;
        this.aufZaehler = 0;
      }
    } else if (mass > this.grenzeAuf) {
      this.aufZaehler++;
      if (this.aufZaehler >= this.aufBilder) this.zu = false;
    } else {
      this.aufZaehler = 0;
    }
    return this.zu;
  }
}

// Greifpunkt = Mitte zwischen Daumen- und Zeigefingerspitze (Bildkoordinaten).
export function greifPunkt(bild) {
  const a = bild[PUNKT.DAUMEN_SPITZE];
  const b = bild[PUNKT.ZEIGE_SPITZE];
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

// Größe der Hand im Bild (Einheit Bildhöhe) – Maß für die Entfernung zur Kamera.
// Das Maximum zweier fast senkrechter Strecken schwankt weniger, wenn die Hand gekippt wird.
export function handGroesse(bild, seitenverhaeltnis = 1) {
  const laenge = abstandBild(bild[PUNKT.HANDGELENK], bild[PUNKT.MITTEL_GRUND], seitenverhaeltnis);
  const breite = abstandBild(bild[PUNKT.ZEIGE_GRUND], bild[PUNKT.KLEIN_GRUND], seitenverhaeltnis) / 0.8;
  return Math.max(laenge, breite);
}

function minus(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}
function punkt(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}
function kreuz(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
function einheit(a) {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
}
// MediaPipe (y unten, z weg) → Three.js (y oben, z zum Betrachter). Händigkeit bleibt erhalten.
function drei(p) {
  return [p.x, -p.y, -(p.z || 0)];
}

// Orthonormales Achsenkreuz der Handfläche in Three.js-Koordinaten:
// x = Kleinfinger → Zeigefinger, y = Handgelenk → Mittelfinger, z = x × y.
export function handBasis(welt) {
  const g = drei(welt[PUNKT.HANDGELENK]);
  const zeige = drei(welt[PUNKT.ZEIGE_GRUND]);
  const klein = drei(welt[PUNKT.KLEIN_GRUND]);
  const mitte = drei(welt[PUNKT.MITTEL_GRUND]);
  const x = einheit(minus(zeige, klein));
  const yRoh = minus(mitte, g);
  const d = punkt(x, yRoh);
  const y = einheit([yRoh[0] - x[0] * d, yRoh[1] - x[1] * d, yRoh[2] - x[2] * d]);
  const z = kreuz(x, y);
  return { x, y, z };
}

// Ordnet die Hände eines neuen Bildes den bisherigen zu (nächstes Handgelenk), damit jede Hand ihre
// Kennung behält. Verschwundene Hände bleiben bis zu haltMs gemerkt, damit sie nach kurzem Aussetzer
// dieselbe Kennung zurückbekommen.
export class HandZuordnung {
  constructor({ maxAbstand = 0.25, haltMs = 400 } = {}) {
    this.maxAbstand = maxAbstand;
    this.haltMs = haltMs;
    this.bekannte = []; // {id, x, y, zeit}
    this.naechsteId = 1;
  }

  // positionen: [{x, y}] (Handgelenk im Bild). Liefert die Kennungen in derselben Reihenfolge.
  ordne(positionen, zeit) {
    this.bekannte = this.bekannte.filter((b) => zeit - b.zeit <= this.haltMs);
    const paare = [];
    positionen.forEach((p, i) => {
      this.bekannte.forEach((b, j) => {
        const d = Math.hypot(p.x - b.x, p.y - b.y);
        if (d <= this.maxAbstand) paare.push({ i, j, d });
      });
    });
    paare.sort((a, b) => a.d - b.d);
    const ids = new Array(positionen.length).fill(null);
    const vergeben = new Set();
    for (const { i, j } of paare) {
      if (ids[i] !== null || vergeben.has(j)) continue;
      ids[i] = this.bekannte[j].id;
      vergeben.add(j);
    }
    positionen.forEach((p, i) => {
      if (ids[i] === null) ids[i] = this.naechsteId++;
      const alt = this.bekannte.find((b) => b.id === ids[i]);
      if (alt) Object.assign(alt, { x: p.x, y: p.y, zeit });
      else this.bekannte.push({ id: ids[i], x: p.x, y: p.y, zeit });
    });
    return ids;
  }
}

// Entscheidet, wer das Objekt hält.
// zustand: {modus: 'frei'|'eins'|'zwei', ids: [], verlorenSeit: null}
// haende: [{id, pinch, nah}] – nah = Greifpunkt liegt am Objekt.
// Liefert {zustand, neuAnsetzen}: neuAnsetzen = true, wenn der Aufrufer den Griff neu verankern muss
// (neuer Griff, Wechsel eins ↔ zwei, Hand nach Aussetzer wieder da).
export function naechsterGriff(zustand, haende, zeit, { zweiHaende = true, verlustMs = 400 } = {}) {
  const frei = { modus: 'frei', ids: [], verlorenSeit: null };
  const finde = (id) => haende.find((h) => h.id === id);
  const greifend = haende.filter((h) => h.pinch);

  if (zustand.modus === 'frei') {
    const h = greifend.find((x) => x.nah);
    if (!h) return { zustand: frei, neuAnsetzen: false };
    return { zustand: { modus: 'eins', ids: [h.id], verlorenSeit: null }, neuAnsetzen: true };
  }

  const vorhanden = zustand.ids.map(finde);
  // Hand ganz verschwunden (nicht nur geöffnet): kurz festhalten, dann loslassen.
  if (vorhanden.some((h) => !h)) {
    const seit = zustand.verlorenSeit ?? zeit;
    if (zeit - seit > verlustMs) {
      const rest = vorhanden.filter((h) => h && h.pinch);
      if (rest.length === 1) return { zustand: { modus: 'eins', ids: [rest[0].id], verlorenSeit: null }, neuAnsetzen: true };
      return { zustand: frei, neuAnsetzen: false };
    }
    return { zustand: { ...zustand, verlorenSeit: seit }, neuAnsetzen: false };
  }
  const warVerloren = zustand.verlorenSeit !== null;

  if (zustand.modus === 'eins') {
    const h = vorhanden[0];
    if (!h.pinch) return { zustand: frei, neuAnsetzen: false };
    const zweite = zweiHaende && greifend.find((x) => x.id !== h.id);
    if (zweite) return { zustand: { modus: 'zwei', ids: [h.id, zweite.id], verlorenSeit: null }, neuAnsetzen: true };
    return { zustand: { modus: 'eins', ids: [h.id], verlorenSeit: null }, neuAnsetzen: warVerloren };
  }

  // modus 'zwei'
  const noch = vorhanden.filter((h) => h.pinch);
  if (noch.length === 2) return { zustand: { modus: 'zwei', ids: zustand.ids, verlorenSeit: null }, neuAnsetzen: warVerloren };
  if (noch.length === 1) return { zustand: { modus: 'eins', ids: [noch[0].id], verlorenSeit: null }, neuAnsetzen: true };
  return { zustand: frei, neuAnsetzen: false };
}
