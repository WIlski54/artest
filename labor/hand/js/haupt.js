// Labor „Handverfolgung“: MediaPipe HandLandmarker + Three.js. Daumen und Zeigefinger zusammen greifen
// das Molekül, die Hand verschiebt und dreht es, Öffnen lässt es stehen. Zwei Hände zoomen.
import * as THREE from 'three';
import { FilesetResolver, HandLandmarker } from '../lib/mediapipe/vision_bundle.mjs';
import { pinchMass, PinchFilter, greifPunkt, handGroesse, handBasis, HandZuordnung, naechsterGriff, abstandBild } from './gesten.js';
import { baueWassermolekuel } from './molekuel.js';

const WASM_PFAD = new URL('../lib/mediapipe/wasm', import.meta.url).href;
const MODELL_PFAD = new URL('../lib/modell/hand_landmarker.task', import.meta.url).href;
const MAX_PIXELDICHTE = 1.25; // schont ältere iPads
const KAMERA_Z = 10; // Szenen-Einheiten; das Molekül steht anfangs bei z = 0
const SICHTWINKEL = 40;
const GLAETTUNG = 14; // je größer, desto direkter folgt das Molekül (1/s)
const SPEICHER = 'hand-labor-einstellungen';

const $ = (id) => document.getElementById(id);
const el = {
  start: $('start'),
  startStatus: $('start-status'),
  startFehler: $('start-fehler'),
  labor: $('labor'),
  rahmen: $('rahmen'),
  video: $('video'),
  buehne: $('buehne'),
  punkte: $('punkte'),
  anzeige: $('anzeige'),
  hinweis: $('hinweis'),
  meldung: $('meldung'),
  einstellungen: $('einstellungen'),
  gruppen: $('einstellungs-gruppen'),
};

// ---------- Einstellungen ----------
const STANDARD = { groesse: '256', rate: '15', rechner: 'GPU', haende: '1', tiefe: 'aus', punkte: 'an' };
const GRUPPEN = [
  { schluessel: 'groesse', titel: 'Erkennungsbild (längste Seite)', werte: [['192', '192 px'], ['256', '256 px'], ['384', '384 px'], ['voll', 'Kamerabild']] },
  { schluessel: 'rate', titel: 'Erkennungen pro Sekunde', werte: [['10', '10'], ['15', '15'], ['30', '30'], ['max', 'so oft wie möglich']] },
  { schluessel: 'rechner', titel: 'Rechnet auf', werte: [['GPU', 'Grafikchip (GPU)'], ['CPU', 'Prozessor (CPU)']] },
  { schluessel: 'haende', titel: 'Hände', werte: [['1', '1 Hand'], ['2', '2 Hände (Zoom)']] },
  { schluessel: 'tiefe', titel: 'Vor/zurück über Handgröße', werte: [['aus', 'aus'], ['an', 'an']] },
  { schluessel: 'punkte', titel: 'Handpunkte zeigen', werte: [['an', 'an'], ['aus', 'aus']] },
];

function ladeEinstellungen() {
  try {
    const gespeichert = JSON.parse(localStorage.getItem(SPEICHER) || '{}');
    const e = { ...STANDARD };
    for (const g of GRUPPEN) if (g.werte.some(([w]) => w === gespeichert[g.schluessel])) e[g.schluessel] = gespeichert[g.schluessel];
    return e;
  } catch {
    return { ...STANDARD };
  }
}
function speichereEinstellungen() {
  try {
    localStorage.setItem(SPEICHER, JSON.stringify(einst));
  } catch {
    /* privater Modus: dann eben nicht merken */
  }
}
const einst = ladeEinstellungen();

function baueEinstellungen() {
  for (const g of GRUPPEN) {
    const feld = document.createElement('fieldset');
    const legende = document.createElement('legend');
    legende.textContent = g.titel;
    feld.append(legende);
    for (const [wert, text] of g.werte) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = text;
      b.dataset.schluessel = g.schluessel;
      b.dataset.wert = wert;
      b.setAttribute('aria-pressed', String(einst[g.schluessel] === wert));
      b.addEventListener('click', () => aendereEinstellung(g.schluessel, wert));
      feld.append(b);
    }
    el.gruppen.append(feld);
  }
}

async function aendereEinstellung(schluessel, wert) {
  if (einst[schluessel] === wert) return;
  einst[schluessel] = wert;
  speichereEinstellungen();
  for (const b of el.gruppen.querySelectorAll(`button[data-schluessel="${schluessel}"]`)) b.setAttribute('aria-pressed', String(b.dataset.wert === wert));
  statistik.zuruecksetzen();
  if (schluessel === 'rechner') await wechsleRechner();
  if (schluessel === 'haende') {
    if (wert === '1' && griff.modus === 'zwei') loslassen();
    try {
      await landmarker?.setOptions({ numHands: Number(wert) });
    } catch (e) {
      console.warn('numHands ließ sich nicht setzen', e);
    }
  }
  if (schluessel === 'punkte') zeichnePunkte(letzteHaende);
}

// ---------- Handerkennung ----------
let fileset = null;
let landmarker = null;
let rechnerAktiv = '–';
let ladeVersprechen = null;

async function erzeugeLandmarker(rechner) {
  fileset ??= await FilesetResolver.forVisionTasks(WASM_PFAD);
  return HandLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: MODELL_PFAD, delegate: rechner },
    runningMode: 'VIDEO',
    numHands: Number(einst.haende),
    minHandDetectionConfidence: 0.5,
    minHandPresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
  });
}

async function ladeLandmarker() {
  try {
    landmarker = await erzeugeLandmarker(einst.rechner);
    rechnerAktiv = einst.rechner;
  } catch (e) {
    if (einst.rechner !== 'GPU') throw e;
    console.warn('GPU-Erkennung nicht verfügbar, nehme CPU', e);
    landmarker = await erzeugeLandmarker('CPU');
    rechnerAktiv = 'CPU';
    zeigeMeldung('Grafikchip nicht nutzbar – Erkennung läuft auf dem Prozessor.');
  }
}

async function wechsleRechner() {
  const alt = landmarker;
  landmarker = null;
  zeigeMeldung('Erkennung wird neu gestartet …');
  try {
    alt?.close();
  } catch {
    /* egal */
  }
  try {
    await ladeLandmarker();
    zeigeMeldung(`Erkennung läuft auf ${rechnerAktiv === 'GPU' ? 'dem Grafikchip' : 'dem Prozessor'}.`);
  } catch (e) {
    console.error(e);
    zeigeMeldung('Erkennung konnte nicht neu gestartet werden. Seite neu laden.');
  }
}

// Verkleinertes Erkennungsbild: weniger Daten pro Bild für ältere iPads.
const erkennungsBild = document.createElement('canvas');
const erkennungsKontext = erkennungsBild.getContext('2d', { alpha: false });
function erkennungsQuelle() {
  const vw = el.video.videoWidth;
  const vh = el.video.videoHeight;
  if (einst.groesse === 'voll') {
    erkennungsGroesse = `${vw}×${vh}`;
    return el.video;
  }
  const f = Math.min(1, Number(einst.groesse) / Math.max(vw, vh));
  const w = Math.round(vw * f);
  const h = Math.round(vh * f);
  if (erkennungsBild.width !== w || erkennungsBild.height !== h) {
    erkennungsBild.width = w;
    erkennungsBild.height = h;
  }
  erkennungsKontext.drawImage(el.video, 0, 0, w, h);
  erkennungsGroesse = `${w}×${h}`;
  return erkennungsBild;
}
let erkennungsGroesse = '–';

// ---------- Kamera ----------
let stream = null;
let richtung = 'user';
let spiegeln = true;

async function starteKamera(gewuenscht) {
  if (!window.isSecureContext) throw new Error('Die Seite muss über https:// geöffnet werden.');
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('Dieser Browser kann die Kamera nicht verwenden.');
  stoppeKamera();
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: gewuenscht }, width: { ideal: 640 }, height: { ideal: 480 } },
    });
  } catch (e) {
    if (e.name === 'NotAllowedError') throw new Error('Der Kamerazugriff wurde nicht erlaubt. In Safari: aA → Website-Einstellungen → Kamera → Erlauben.');
    if (e.name === 'NotFoundError' || e.name === 'OverconstrainedError') throw new Error('Es wurde keine Kamera gefunden.');
    throw new Error(`Die Kamera konnte nicht gestartet werden (${e.name}).`);
  }
  richtung = gewuenscht;
  const gemeldet = stream.getVideoTracks()[0]?.getSettings?.().facingMode;
  spiegeln = gemeldet ? gemeldet === 'user' : gewuenscht === 'user';
  el.video.setAttribute('playsinline', '');
  el.video.muted = true;
  el.video.srcObject = stream;
  await el.video.play();
  anordnen();
}

function stoppeKamera() {
  if (stream) for (const t of stream.getTracks()) t.stop();
  stream = null;
}

// ---------- Three.js ----------
const renderer = new THREE.WebGLRenderer({ canvas: el.buehne, alpha: true, antialias: true });
renderer.setClearColor(0x000000, 0);
renderer.setPixelRatio(1);
const szene = new THREE.Scene();
const kamera = new THREE.PerspectiveCamera(SICHTWINKEL, 4 / 3, 0.1, 100);
kamera.position.set(0, 0, KAMERA_Z);
szene.add(new THREE.HemisphereLight(0xffffff, 0x404858, 1.2));
const sonne = new THREE.DirectionalLight(0xffffff, 2.2);
sonne.position.set(3, 6, 8);
szene.add(sonne);
const molekuel = baueWassermolekuel();
szene.add(molekuel.gruppe);

const START_DREHUNG = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.35, -0.5, 0));
const ziel = { pos: new THREE.Vector3(), quat: START_DREHUNG.clone(), skala: 1 };
molekuel.gruppe.quaternion.copy(ziel.quat);

let seitenverhaeltnis = 4 / 3;
const TAN_HALB = Math.tan(THREE.MathUtils.degToRad(SICHTWINKEL / 2));

// Bildpunkt (0…1, y nach unten) in Szenen-Koordinaten bei gegebenem Abstand zur Kamera.
function bildZuWelt(b, abstand, ziel) {
  const halbH = TAN_HALB * abstand;
  return ziel.set((2 * b.x - 1) * halbH * seitenverhaeltnis, (1 - 2 * b.y) * halbH, KAMERA_Z - abstand);
}
function weltZuBild(p) {
  const halbH = TAN_HALB * (KAMERA_Z - p.z);
  return { x: (p.x / (halbH * seitenverhaeltnis) + 1) / 2, y: (1 - p.y / halbH) / 2 };
}

function anordnen() {
  const vw = el.video.videoWidth || 640;
  const vh = el.video.videoHeight || 480;
  const W = window.innerWidth;
  const H = window.innerHeight;
  const s = Math.max(W / vw, H / vh); // wie object-fit: cover
  const bw = Math.round(vw * s);
  const bh = Math.round(vh * s);
  Object.assign(el.rahmen.style, {
    width: `${bw}px`,
    height: `${bh}px`,
    left: `${Math.round((W - bw) / 2)}px`,
    top: `${Math.round((H - bh) / 2)}px`,
    transform: spiegeln ? 'scaleX(-1)' : 'none',
  });
  seitenverhaeltnis = vw / vh;
  kamera.aspect = seitenverhaeltnis;
  kamera.updateProjectionMatrix();
  const dpr = Math.min(window.devicePixelRatio || 1, MAX_PIXELDICHTE);
  renderer.setSize(Math.round(bw * dpr), Math.round(bh * dpr), false);
  el.punkte.width = bw;
  el.punkte.height = bh;
  zeichnePunkte(letzteHaende);
}
window.addEventListener('resize', anordnen);
el.video.addEventListener('resize', anordnen);

// ---------- Gesten → Molekül ----------
const zuordnung = new HandZuordnung();
const filter = new Map();
let griff = { modus: 'frei', ids: [], verlorenSeit: null };
let anker = null;
let letzteHaende = [];

const handQuat = (() => {
  const m = new THREE.Matrix4();
  const x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3();
  return (h, ziel = new THREE.Quaternion()) => {
    const b = handBasis(h.welt);
    m.makeBasis(x.fromArray(b.x), y.fromArray(b.y), z.fromArray(b.z));
    return ziel.setFromRotationMatrix(m);
  };
})();

function istNahAmObjekt(punkt) {
  const mitte = weltZuBild(ziel.pos);
  const radiusBild = (molekuel.radius * ziel.skala) / (2 * TAN_HALB * (KAMERA_Z - ziel.pos.z));
  return abstandBild(punkt, mitte, seitenverhaeltnis) < radiusBild * 1.3 + 0.06;
}

function verarbeite(ergebnis, zeit) {
  const bilder = ergebnis.landmarks || [];
  const welten = ergebnis.worldLandmarks || [];
  const ids = zuordnung.ordne(bilder.map((b) => b[0]), zeit);
  const haende = bilder.map((bild, i) => {
    const id = ids[i];
    if (!filter.has(id)) filter.set(id, new PinchFilter());
    const welt = welten[i] || bild;
    const mass = pinchMass(welt);
    const punkt = greifPunkt(bild);
    const f = filter.get(id);
    // fest = Finger wirklich zusammen. Beim Öffnen wandert der Greifpunkt mit dem Daumen – dann nicht mehr nachführen,
    // sonst springt das Molekül beim Loslassen.
    return { id, bild, welt, mass, punkt, pinch: f.aktualisiere(mass), fest: mass < 0.9 * f.grenzeAuf, groesse: handGroesse(bild, seitenverhaeltnis), nah: istNahAmObjekt(punkt) };
  });
  const bekannt = new Set(zuordnung.bekannte.map((b) => b.id));
  for (const id of filter.keys()) if (!bekannt.has(id)) filter.delete(id);

  const { zustand, neuAnsetzen } = naechsterGriff(griff, haende, zeit, { zweiHaende: einst.haende === '2' });
  griff = zustand;
  if (griff.modus === 'frei') {
    anker = null;
  } else {
    const greifend = griff.ids.map((id) => haende.find((h) => h.id === id));
    if (greifend.every(Boolean)) {
      if (neuAnsetzen || !anker || anker.modus !== griff.modus) setzeAnker(greifend);
      fuehre(greifend);
    }
  }
  letzteHaende = haende;
  zeichnePunkte(haende);
  molekuel.setzeZustand(griff.modus !== 'frei' ? 'gegriffen' : haende.some((h) => h.nah) ? 'nah' : 'normal');
  aktualisiereHinweis(haende);
}

function setzeAnker(greifend) {
  const abstand0 = KAMERA_Z - ziel.pos.z;
  const zielBild = weltZuBild(ziel.pos);
  if (greifend.length === 1) {
    const h = greifend[0];
    anker = {
      modus: 'eins',
      abstand0,
      groesse0: h.groesse,
      versatz: { x: zielBild.x - h.punkt.x, y: zielBild.y - h.punkt.y },
      handUmkehr: handQuat(h).invert(),
      objektDrehung: ziel.quat.clone(),
    };
  } else {
    const [a, b] = greifend;
    const mitte = { x: (a.punkt.x + b.punkt.x) / 2, y: (a.punkt.y + b.punkt.y) / 2 };
    anker = {
      modus: 'zwei',
      abstand0,
      spanne0: Math.max(0.02, abstandBild(a.punkt, b.punkt, seitenverhaeltnis)),
      skala0: ziel.skala,
      versatz: { x: zielBild.x - mitte.x, y: zielBild.y - mitte.y },
    };
  }
}

const hilfsQuat = new THREE.Quaternion();
function fuehre(greifend) {
  if (!greifend.every((h) => h.fest)) return;
  if (anker.modus === 'eins') {
    const h = greifend[0];
    let abstand = anker.abstand0;
    if (einst.tiefe === 'an' && h.groesse > 0) abstand = THREE.MathUtils.clamp((anker.abstand0 * anker.groesse0) / h.groesse, 4, 30);
    const k = anker.abstand0 / abstand; // näher → Versatz im Bild größer
    bildZuWelt({ x: h.punkt.x + anker.versatz.x * k, y: h.punkt.y + anker.versatz.y * k }, abstand, ziel.pos);
    // neue Drehung = Handdrehung seit dem Greifen · Drehung beim Greifen
    ziel.quat.copy(handQuat(h, hilfsQuat)).multiply(anker.handUmkehr).multiply(anker.objektDrehung);
  } else {
    const [a, b] = greifend;
    const spanne = abstandBild(a.punkt, b.punkt, seitenverhaeltnis);
    ziel.skala = THREE.MathUtils.clamp((anker.skala0 * spanne) / anker.spanne0, 0.3, 4);
    const mitte = { x: (a.punkt.x + b.punkt.x) / 2, y: (a.punkt.y + b.punkt.y) / 2 };
    bildZuWelt({ x: mitte.x + anker.versatz.x, y: mitte.y + anker.versatz.y }, anker.abstand0, ziel.pos);
  }
}

function loslassen() {
  griff = { modus: 'frei', ids: [], verlorenSeit: null };
  anker = null;
  molekuel.setzeZustand('normal');
}

function zurueckInDieMitte() {
  loslassen();
  ziel.pos.set(0, 0, 0);
  ziel.quat.copy(START_DREHUNG);
  ziel.skala = 1;
}

function bewegeMolekuel(dt) {
  const a = 1 - Math.exp(-dt * GLAETTUNG);
  const g = molekuel.gruppe;
  g.position.lerp(ziel.pos, a);
  g.quaternion.slerp(ziel.quat, a);
  g.scale.setScalar(g.scale.x + (ziel.skala - g.scale.x) * a);
}

// ---------- Handpunkte zeichnen ----------
const punkteKontext = el.punkte.getContext('2d');
const VERBINDUNGEN = HandLandmarker.HAND_CONNECTIONS.map((v) => [v.start, v.end]);

function zeichnePunkte(haende) {
  const c = punkteKontext;
  const w = el.punkte.width;
  const h = el.punkte.height;
  c.clearRect(0, 0, w, h);
  if (einst.punkte !== 'an') return;
  const linie = Math.max(2, h / 300);
  for (const hand of haende) {
    const haelt = griff.ids.includes(hand.id);
    c.strokeStyle = haelt ? 'rgba(124, 252, 154, 0.95)' : 'rgba(255, 255, 255, 0.85)';
    c.lineWidth = linie;
    c.beginPath();
    for (const [i, j] of VERBINDUNGEN) {
      c.moveTo(hand.bild[i].x * w, hand.bild[i].y * h);
      c.lineTo(hand.bild[j].x * w, hand.bild[j].y * h);
    }
    c.stroke();
    c.fillStyle = '#ff6b5e';
    for (const p of hand.bild) {
      c.beginPath();
      c.arc(p.x * w, p.y * h, linie * 1.6, 0, Math.PI * 2);
      c.fill();
    }
    // Greifpunkt: Ring = offen, gefüllt = Daumen und Zeigefinger zusammen
    c.beginPath();
    c.arc(hand.punkt.x * w, hand.punkt.y * h, linie * 6, 0, Math.PI * 2);
    if (hand.pinch) {
      c.fillStyle = haelt ? 'rgba(124, 252, 154, 0.9)' : 'rgba(255, 214, 102, 0.9)';
      c.fill();
    } else {
      c.strokeStyle = 'rgba(255, 214, 102, 0.95)';
      c.lineWidth = linie * 1.5;
      c.stroke();
    }
  }
}

// ---------- Anzeige ----------
const statistik = {
  seit: performance.now(),
  bilder: 0,
  erkennungen: 0,
  erkennungMs: 0,
  zuruecksetzen() {
    this.seit = performance.now();
    this.bilder = this.erkennungen = this.erkennungMs = 0;
  },
};

function aktualisiereAnzeige(jetzt) {
  const s = (jetzt - statistik.seit) / 1000;
  const fps = statistik.bilder / s;
  const eps = statistik.erkennungen / s;
  const ms = statistik.erkennungen ? statistik.erkennungMs / statistik.erkennungen : 0;
  const pinch = letzteHaende.map((h) => h.mass.toFixed(2)).join(' / ') || '–';
  el.anzeige.textContent =
    `Bilder/s ${fps.toFixed(0)} · Erkennungen/s ${eps.toFixed(1)} · ${ms.toFixed(0)} ms je Erkennung\n` +
    `${landmarker ? rechnerAktiv : 'lädt …'} · Erkennungsbild ${erkennungsGroesse} · Kamera ${el.video.videoWidth}×${el.video.videoHeight}\n` +
    `Hände ${letzteHaende.length} · Pinch-Maß ${pinch} · Griff ${griff.modus}`;
  statistik.zuruecksetzen();
}

let hinweisText = '';
function aktualisiereHinweis(haende) {
  let t;
  if (!landmarker) t = 'Handmodell lädt …';
  else if (griff.modus === 'eins') t = 'Gegriffen – bewegen und drehen. Finger öffnen = loslassen';
  else if (griff.modus === 'zwei') t = 'Zoom – Hände auseinander oder zusammen';
  else if (!haende.length) t = 'Zeige deine Hand in die Kamera';
  else if (haende.some((h) => h.nah)) t = 'Daumen und Zeigefinger zusammen = greifen';
  else t = 'Führe Daumen und Zeigefinger ans Molekül';
  if (t !== hinweisText) el.hinweis.textContent = hinweisText = t;
}

let meldungsZeit = 0;
function zeigeMeldung(text) {
  el.meldung.textContent = text;
  el.meldung.hidden = false;
  clearTimeout(meldungsZeit);
  meldungsZeit = setTimeout(() => (el.meldung.hidden = true), 3500);
}

// ---------- Hauptschleife ----------
let letzteErkennung = -Infinity;
let letzteVideoZeit = -1;
let letzterZeitstempel = 0;
let vorher = performance.now();
let erkennungsFehler = 0;
const steuerung = { erkennungPausiert: false };

function schleife(jetzt) {
  requestAnimationFrame(schleife);
  const dt = Math.min(0.1, (jetzt - vorher) / 1000);
  vorher = jetzt;
  statistik.bilder++;

  const abstandMs = einst.rate === 'max' ? 0 : 1000 / Number(einst.rate);
  const neuesBild = el.video.currentTime !== letzteVideoZeit || jetzt - letzteErkennung > 100;
  if (landmarker && !steuerung.erkennungPausiert && el.video.readyState >= 2 && neuesBild && jetzt - letzteErkennung >= abstandMs - 4) {
    letzteErkennung = jetzt;
    letzteVideoZeit = el.video.currentTime;
    const t0 = performance.now();
    let ergebnis = null;
    try {
      const zeitstempel = Math.max(Math.round(t0), letzterZeitstempel + 1);
      letzterZeitstempel = zeitstempel;
      ergebnis = landmarker.detectForVideo(erkennungsQuelle(), zeitstempel);
    } catch (e) {
      if (erkennungsFehler++ < 3) console.warn('Erkennung fehlgeschlagen', e);
    }
    statistik.erkennungMs += performance.now() - t0;
    statistik.erkennungen++;
    if (ergebnis) verarbeite(ergebnis, jetzt);
  }

  bewegeMolekuel(dt);
  renderer.render(szene, kamera);
  if (jetzt - statistik.seit >= 1000) aktualisiereAnzeige(jetzt);
}

// ---------- Start und Knöpfe ----------
async function starte(gewuenscht) {
  el.startFehler.hidden = true;
  for (const b of document.querySelectorAll('.start-knopf')) b.disabled = true;
  try {
    await starteKamera(gewuenscht);
  } catch (e) {
    el.startFehler.textContent = e.message;
    el.startFehler.hidden = false;
    for (const b of document.querySelectorAll('.start-knopf')) b.disabled = false;
    return;
  }
  el.start.hidden = true;
  el.labor.hidden = false;
  anordnen();
  aktualisiereHinweis([]);
  requestAnimationFrame(schleife);
  try {
    await ladeVersprechen;
  } catch {
    zeigeMeldung('Handmodell konnte nicht geladen werden. Seite neu laden.');
  }
  aktualisiereHinweis([]);
}

$('start-front').addEventListener('click', () => starte('user'));
$('start-rueck').addEventListener('click', () => starte('environment'));
$('knopf-kamera').addEventListener('click', async () => {
  loslassen();
  filter.clear();
  try {
    await starteKamera(richtung === 'user' ? 'environment' : 'user');
    zeigeMeldung(spiegeln ? 'Frontkamera' : 'Rückkamera');
  } catch (e) {
    zeigeMeldung(e.message);
  }
});
$('knopf-mitte').addEventListener('click', zurueckInDieMitte);
$('knopf-einstellungen').addEventListener('click', () => {
  el.einstellungen.hidden = !el.einstellungen.hidden;
});
$('einstellungen-zu').addEventListener('click', () => (el.einstellungen.hidden = true));
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && stream) el.video.play().catch(() => {});
});

baueEinstellungen();
const ladeBeginn = performance.now();
el.startStatus.textContent = 'Handmodell wird geladen … (beim ersten Mal ca. 23 MB)';
ladeVersprechen = ladeLandmarker().then(
  () => {
    el.startStatus.textContent = `Handmodell bereit (${((performance.now() - ladeBeginn) / 1000).toFixed(1).replace('.', ',')} s, ${rechnerAktiv})`;
  },
  (e) => {
    console.error(e);
    el.startStatus.textContent = '';
    el.startFehler.textContent = `Das Handmodell konnte nicht geladen werden (${e?.message || e}).`;
    el.startFehler.hidden = false;
    throw e;
  },
);
ladeVersprechen.catch(() => {});

// Zum Ausprobieren ohne echte Hand (Konsole), siehe tests/kunst-hand.mjs
window.handLabor = {
  verarbeite: (ergebnis) => verarbeite(ergebnis, performance.now()),
  steuerung,
  get griff() {
    return griff;
  },
  ziel,
  einstellungen: einst,
  weltZuBild,
};
