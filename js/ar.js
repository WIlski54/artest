// Verdrahtet Kamera → Erkennung → Tracker → Bühne für ar.html.
// ?objekt=<name>: Objekt aus objekte/<name>/ (oder Demo-Objekt haus/wasser). Prüfmodus mit ?debug=1.
import * as THREE from 'three';
import { starteKamera } from './kamera.js';
import { Erkennung } from './erkennung.js';
import { WuerfelTracker } from './wuerfel-tracker.js';
import { Buehne } from './buehne.js';
import { baueHilfslinien } from './hilfslinien.js';
import { baueTarnkappe } from './tarnkappe.js';
import { DEMO_OBJEKTE } from './demo-objekte.js';
import { KANTE_CM } from './wuerfel-geometrie.js';
import { ladeObjektDaten, baueObjekt } from './objekt-lader.js';
import { Schritte } from './schritte.js';
import { Etiketten } from './etiketten.js';
import { BrennweitenKalibrierung } from './brennweite.js';

const $ = (id) => document.getElementById(id);
const PARAMETER = new URLSearchParams(location.search);
const DEBUG = PARAMETER.get('debug') === '1';
const TARNKAPPE = PARAMETER.get('tarnkappe') === '1'; // nur noch zum Vergleich
const NAME = PARAMETER.get('objekt') || 'haus';
const DEMO = DEMO_OBJEKTE[NAME] || null;
const ERKENNUNG_ABSTAND_MS = 33;
const SPEICHER_BRENNWEITE = 'ar-wuerfel-brennweite';

const video = $('video');
const erkennung = new Erkennung({ breite: 480 });
const tracker = new WuerfelTracker();
let buehne = null;
let daten = null;      // aufbereitete objekt.json (nur Ordner-Objekte)
let objekt = null;     // aufgebautes Objekt (Netze, Anker …)
let schritte = null;
let etiketten = null;
let bereichEtiketten = null;
let kalibrierung = null; // misst die Brennweite automatisch ein (siehe brennweite.js)
let lage = { sichtbar: false, seiten: 0 };
let letzteErkennung = 0;
let letzterFrame = 0;
let zuletztMarker = [];
let fps = 0, fpsZaehler = 0, fpsStart = 0;

// ---------- Startbildschirm ----------

async function vorbereiten() {
  if (DEMO) {
    $('start-titel').textContent = DEMO.titel;
    $('start-knopf').textContent = 'AR starten';
    $('start-knopf').disabled = false;
    return;
  }
  try {
    daten = await ladeObjektDaten(NAME);
    document.title = `${daten.titel} – AR-Würfel`;
    $('start-titel').textContent = daten.titel;
    $('start-untertitel').textContent = [daten.fach, daten.stufe].filter(Boolean).join(' · ');
    if (daten.quelle) {
      $('start-quelle').textContent = `Modell: ${daten.quelle.text} (${daten.quelle.lizenz})`;
      $('start-quelle').hidden = false;
    }
    $('start-knopf').textContent = 'AR starten';
    $('start-knopf').disabled = false;
  } catch (e) {
    $('start-titel').textContent = 'Objekt nicht gefunden';
    $('start-fehler').textContent = `„${NAME}“ konnte nicht geladen werden. ${e.message}`;
    $('start-fehler').hidden = false;
    $('start-knopf').hidden = true;
  }
}

// ---------- Hilfen ----------

// Gespeicherter Brennweiten-Faktor dieses Geräts oder null, wenn noch keiner eingemessen ist.
function leseBrennweite() {
  try {
    const v = parseFloat(localStorage.getItem(SPEICHER_BRENNWEITE));
    return v >= 0.6 && v <= 1.6 ? v : null;
  } catch {
    return null;
  }
}

function setzeBrennweite(v) {
  erkennung.setzeBrennweiteFaktor(v);
  speichereBrennweite(v);
  anpassen();
  if (DEBUG) {
    $('brennweite').value = String(v);
    $('brennweite-wert').textContent = v.toFixed(2);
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

// ---------- Infokarte ----------

function zeigeKarte(name, latein, text, link) {
  $('infokarte-name').textContent = name;
  $('infokarte-latein').textContent = latein || '';
  $('infokarte-latein').hidden = !latein;
  const p = $('infokarte-text');
  p.textContent = text || '';
  if (link) {
    const a = document.createElement('a');
    a.href = link;
    a.target = '_blank';
    a.rel = 'noopener';
    a.textContent = link;
    p.append(' ', a);
  }
  $('infokarte').hidden = false;
}

function zeigeInfo(id) {
  const e = daten?.eintraege[id];
  if (!e) return;
  zeigeKarte(e.name, e.latein, e.info);
  schritte?.hervorheben(e.art === 'teil' ? id : null);
}

function schliesseInfo() {
  $('infokarte').hidden = true;
  schritte?.hervorheben(null);
}

// ---------- Schritte ----------

function zeigeSchritt() {
  const s = schritte.schritt;
  $('schritt-titel').textContent = `${schritte.index + 1}/${schritte.anzahl} · ${s.titel}`;
  $('schritt-zurueck').disabled = schritte.index === 0;
  $('schritt-vor').disabled = schritte.index === schritte.anzahl - 1;
  bereichEtiketten.setze((s.bereiche || []).map((b) => ({ text: b.text, bezug: null, objekt: objekt.anker[b.punkt] })));
}

// ---------- Antippen ----------

const strahl = new THREE.Raycaster();
function tippe(ev) {
  if (!objekt || ev.target.closest('button, .infokarte, .leiste')) return;
  const canvas = $('buehne');
  const r = $('ar').getBoundingClientRect();
  const massstab = Math.max(r.width / canvas.width, r.height / canvas.height);
  const dx = (r.width - canvas.width * massstab) / 2, dy = (r.height - canvas.height * massstab) / 2;
  const cx = (ev.clientX - r.left - dx) / massstab, cy = (ev.clientY - r.top - dy) / massstab;
  strahl.setFromCamera(new THREE.Vector2((cx / canvas.width) * 2 - 1, -((cy / canvas.height) * 2 - 1)), buehne.kamera);
  const treffer = buehne.anker.visible ? strahl.intersectObjects(Object.values(objekt.netze), false)[0] : null;
  if (treffer) zeigeInfo(daten.netzZuTeil[treffer.object.name]);
  else schliesseInfo();
}

// ---------- Schleife ----------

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
    kalibrierung.sammle(ergebnis, t);
    lage = tracker.update(ergebnis.marker, t);
    zuletztMarker = ergebnis.marker;
    if (DEBUG) zeichneDebug(ergebnis);
  }

  const neueBrennweite = kalibrierung.schritt(); // ein Kandidat pro Bild
  if (neueBrennweite) setzeBrennweite(neueBrennweite);

  schritte?.tick(dt);
  buehne.zeigeLage(lage, dt);
  buehne.render();
  const sichtbar = lage.sichtbar && buehne.anker.visible;
  etiketten?.aktualisiere(sichtbar);
  bereichEtiketten?.aktualisiere(sichtbar);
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
      `Bild ${erkennung.canvas.width}×${erkennung.canvas.height} · ` +
      `Brennweite ${erkennung.brennweiteFaktor.toFixed(2)} (eingemessen: ${kalibrierung.runden}×, Proben ${kalibrierung.proben.length})`;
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
    kalibrierung.faktor = v; // Handeinstellung ist Ausgangspunkt für das weitere Einmessen
    kalibrierung.bekannt = true;
    setzeBrennweite(v);
  });
}

async function richteObjektEin() {
  objekt = await baueObjekt(NAME, daten, KANTE_CM);
  buehne.inhalt.add(objekt.gruppe);
  schritte = new Schritte(objekt);
  etiketten = new Etiketten($('etiketten'), $('buehne'), buehne.kamera, { beiKlick: zeigeInfo });
  etiketten.setze(daten.etiketten.map((e) => ({ text: e.text, bezug: e.bezug, objekt: objekt.anker[e.id] })), Object.values(objekt.netze));
  etiketten.zeige(false);
  bereichEtiketten = new Etiketten($('etiketten'), $('buehne'), buehne.kamera, { klasse: 'etikett bereich' });

  const knopf = $('knopf-etiketten');
  knopf.hidden = daten.etiketten.length === 0;
  knopf.addEventListener('click', () => {
    const an = knopf.getAttribute('aria-pressed') !== 'true';
    knopf.setAttribute('aria-pressed', String(an));
    etiketten.zeige(an);
  });
  if (schritte.anzahl > 1) {
    $('schritt-steuerung').hidden = false;
    $('schritt-zurueck').addEventListener('click', () => { schritte.gehe(schritte.index - 1); zeigeSchritt(); });
    $('schritt-vor').addEventListener('click', () => { schritte.gehe(schritte.index + 1); zeigeSchritt(); });
  }
  zeigeSchritt();
  if (daten.quelle) {
    $('knopf-info').hidden = false;
    $('knopf-info').addEventListener('click', () => {
      schritte.hervorheben(null);
      zeigeKarte('Quelle des Modells', daten.quelle.lizenz, daten.quelle.text, daten.quelle.url);
    });
  }
  $('infokarte-zu').addEventListener('click', schliesseInfo);
  $('ar').addEventListener('click', tippe);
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
  buehne.studioGroesseCm = KANTE_CM * 1.8;
  $('modus-knopf').addEventListener('click', () => {
    const studio = buehne.modus !== 'studio';
    buehne.setzeModus(studio ? 'studio' : 'ar');
    $('ar').classList.toggle('studio', studio);
    $('modus-knopf').textContent = studio ? 'Kamera' : 'Studio';
  });
  const gespeichert = leseBrennweite();
  erkennung.setzeBrennweiteFaktor(gespeichert ?? 1);
  kalibrierung = new BrennweitenKalibrierung({
    poseFuer: (m, b, h, f) => erkennung.markerLageFuer(m, b, h, f),
    start: gespeichert ?? 1,
    bekannt: gespeichert !== null,
  });
  if (DEBUG) {
    buehne.anker.add(baueHilfslinien(KANTE_CM));
    richtePruefmodusEin();
  }
  window.addEventListener('resize', anpassen);
  requestAnimationFrame(schleife);

  if (DEMO) {
    buehne.inhalt.add(DEMO.baue(KANTE_CM));
  } else {
    $('hinweis').firstChild.textContent = 'Modell wird geladen …';
    try {
      await richteObjektEin();
      $('hinweis').firstChild.textContent = 'Halte den Würfel ins Bild';
    } catch (e) {
      $('hinweis').firstChild.textContent = `Modell konnte nicht geladen werden: ${e.message}`;
    }
  }
  if (DEBUG) window.arPruefung = { buehne, erkennung, tracker, objekt, schritte, etiketten };
});

vorbereiten();
