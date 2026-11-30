// Verdrahtet Kamera → Erkennung → Tracker → Bühne für ar.html. Prüfmodus mit ?debug=1.
import { starteKamera } from './kamera.js';
import { Erkennung } from './erkennung.js';
import { WuerfelTracker } from './wuerfel-tracker.js';
import { Buehne } from './buehne.js';
import { baueHilfslinien } from './hilfslinien.js';
import { baueTarnkappe } from './tarnkappe.js';
import { DEMO_OBJEKTE } from './demo-objekte.js';
import { KANTE_CM } from './wuerfel-geometrie.js';

const $ = (id) => document.getElementById(id);
const PARAMETER = new URLSearchParams(location.search);
const DEBUG = PARAMETER.get('debug') === '1';
const TARNKAPPE = PARAMETER.get('tarnkappe') === '1'; // nur noch zum Vergleich
const OBJEKT = DEMO_OBJEKTE[PARAMETER.get('objekt')] || DEMO_OBJEKTE.haus;
$('start-titel').textContent = OBJEKT.titel;
const ERKENNUNG_ABSTAND_MS = 33;
const SPEICHER_BRENNWEITE = 'ar-wuerfel-brennweite';

const video = $('video');
const erkennung = new Erkennung({ breite: 480 });
const tracker = new WuerfelTracker();
let buehne = null;
let lage = { sichtbar: false, seiten: 0 };
let letzteErkennung = 0;
let letzterFrame = 0;
let zuletztMarker = [];
let fps = 0, fpsZaehler = 0, fpsStart = 0;

function leseBrennweite() {
  try {
    const v = parseFloat(localStorage.getItem(SPEICHER_BRENNWEITE));
    return v >= 0.6 && v <= 1.6 ? v : 1;
  } catch {
    return 1;
  }
}

function speichereBrennweite(v) {
  try { localStorage.setItem(SPEICHER_BRENNWEITE, String(v)); } catch { /* egal */ }
}

function anpassen() {
  if (!buehne || !erkennung.canvas.width) return;
  const r = $('ar').getBoundingClientRect();
  buehne.anpassen({
    bildBreite: erkennung.canvas.width,
    bildHoehe: erkennung.canvas.height,
    brennweitePx: erkennung.brennweitePx,
    anzeigeBreite: r.width,
    anzeigeHoehe: r.height,
  });
}

function zeichneDebug(ergebnis) {
  const c = $('debug-ebene');
  if (c.width !== ergebnis.breite || c.height !== ergebnis.hoehe) {
    c.width = ergebnis.breite;
    c.height = ergebnis.hoehe;
  }
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#3fb950';
  ctx.fillStyle = '#3fb950';
  ctx.font = 'bold 16px system-ui';
  for (const m of ergebnis.marker) {
    ctx.beginPath();
    m.ecken.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
    ctx.stroke();
    ctx.fillText(String(m.id), m.ecken[0].x + 4, m.ecken[0].y + 16);
  }
}

function schleife(t) {
  requestAnimationFrame(schleife);
  const dt = letzterFrame ? t - letzterFrame : 16;
  letzterFrame = t;

  if (t - letzteErkennung >= ERKENNUNG_ABSTAND_MS && video.readyState >= 2) {
    letzteErkennung = t;
    const breiteVorher = erkennung.canvas.width;
    const hoeheVorher = erkennung.canvas.height;
    const ergebnis = erkennung.analysiere(video);
    if (erkennung.canvas.width !== breiteVorher || erkennung.canvas.height !== hoeheVorher) anpassen();
    buehne.kamerabildNeu();
    lage = tracker.update(ergebnis.marker, t);
    zuletztMarker = ergebnis.marker;
    if (DEBUG) zeichneDebug(ergebnis);
  }

  buehne.zeigeLage(lage, dt);
  buehne.render();
  $('hinweis').classList.toggle('weg', lage.sichtbar);

  fpsZaehler++;
  if (t - fpsStart >= 1000) {
    fps = fpsZaehler;
    fpsZaehler = 0;
    fpsStart = t;
  }
  if (DEBUG) {
    $('debug-text').textContent =
      `${fps} Bilder/s · Seiten: ${lage.seiten} · Marker: ${zuletztMarker.map((m) => m.id).join(',') || '–'} · ` +
      `Bild ${erkennung.canvas.width}×${erkennung.canvas.height}`;
  }
}

function richtePruefmodusEin() {
  $('debug-panel').hidden = false;
  $('debug-ebene').hidden = false;
  const regler = $('brennweite');
  regler.value = String(erkennung.brennweiteFaktor);
  $('brennweite-wert').textContent = erkennung.brennweiteFaktor.toFixed(2);
  regler.addEventListener('input', () => {
    const v = Number(regler.value);
    erkennung.setzeBrennweiteFaktor(v);
    speichereBrennweite(v);
    $('brennweite-wert').textContent = v.toFixed(2);
    anpassen();
  });
}

$('start-knopf').addEventListener('click', async () => {
  $('start-knopf').disabled = true;
  $('start-fehler').hidden = true;
  $('ar').hidden = false; // Video muss sichtbar sein, damit iOS es abspielt
  try {
    await starteKamera(video);
  } catch (e) {
    $('ar').hidden = true;
    $('start-fehler').textContent = e.message + (e.art === 'verweigert'
      ? ' Erlaube die Kamera unter Einstellungen › Apps › Safari › Kamera und lade die Seite neu.'
      : '');
    $('start-fehler').hidden = false;
    $('start-knopf').disabled = false;
    return;
  }
  $('start').hidden = true;
  buehne = new Buehne($('buehne'));
  if (TARNKAPPE) buehne.setzeTarnkappe(baueTarnkappe(erkennung.canvas, KANTE_CM));
  buehne.inhalt.add(OBJEKT.baue(KANTE_CM));
  buehne.studioGroesseCm = KANTE_CM * 1.8;
  $('modus-knopf').addEventListener('click', () => {
    const studio = buehne.modus !== 'studio';
    buehne.setzeModus(studio ? 'studio' : 'ar');
    $('ar').classList.toggle('studio', studio);
    $('modus-knopf').textContent = studio ? 'Kamera-Ansicht' : 'Studio-Ansicht';
  });
  if (DEBUG) {
    buehne.anker.add(baueHilfslinien(KANTE_CM));
    window.arPruefung = { buehne, erkennung, tracker }; // zum Untersuchen in der Konsole
  }
  erkennung.setzeBrennweiteFaktor(leseBrennweite());
  if (DEBUG) richtePruefmodusEin();
  window.addEventListener('resize', anpassen);
  requestAnimationFrame(schleife);
});
