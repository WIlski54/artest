// Lädt ein Objekt aus objekte/<name>/ (objekt.json, anker.json, modell.glb) und baut es für die Bühne auf.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { bereiteObjektVor, skalierung } from './objekt-daten.js';
import { baueSockel } from './sockel.js';

async function holeJson(url, ersatz) {
  const antwort = await fetch(url);
  if (!antwort.ok) {
    if (ersatz !== undefined && antwort.status === 404) return ersatz;
    throw new Error(`${url} konnte nicht geladen werden (${antwort.status}).`);
  }
  return antwort.json();
}

export function objektOrdner(name) {
  return `objekte/${encodeURIComponent(name)}/`;
}

export async function ladeObjektDaten(name) {
  const ordner = objektOrdner(name);
  const [objekt, anker] = await Promise.all([
    holeJson(ordner + 'objekt.json'),
    holeJson(ordner + 'anker.json', { punkte: {}, achsen: {} }),
  ]);
  return bereiteObjektVor(objekt, anker);
}

// Baut das geladene Objekt auf. Ergebnis:
// gruppe (an buehne.inhalt hängen), modellHuelle (skaliert, angehoben), netze {name: Mesh},
// anhebung(explosion) → wie weit das Modell bei einer Explosion angehoben werden muss.
export async function baueObjekt(name, daten, kanteCm) {
  const gltf = await new GLTFLoader().loadAsync(objektOrdner(name) + daten.modell);
  const modell = gltf.scene;
  modell.updateMatrixWorld(true);

  const netze = {};
  modell.traverse((o) => {
    if (!o.isMesh) return;
    o.material = o.material.clone();
    o.userData.originalFarbe = o.material.color.clone();
    o.userData.originalLeuchten = o.material.emissive.clone();
    netze[o.name] = o;
  });

  // Maße und Explosionsrichtungen in Modellkoordinaten (vor dem Skalieren bestimmen)
  const box = new THREE.Box3().setFromObject(modell);
  const mitte = box.getCenter(new THREE.Vector3());
  const masse = box.getSize(new THREE.Vector3());
  for (const n of Object.values(netze)) {
    const b = new THREE.Box3().setFromObject(n);
    n.userData.explosionsRichtung = b.getCenter(new THREE.Vector3()).sub(mitte);
    n.userData.basisPosition = n.position.clone();
    n.userData.basisDrehung = n.quaternion.clone();
    n.userData.stichproben = randpunkte(n.geometry);
  }

  const gruppe = new THREE.Group();
  const modellHuelle = new THREE.Group();
  const faktor = skalierung(Math.max(masse.x, masse.z), daten.groesse, kanteCm);
  modellHuelle.scale.setScalar(faktor);
  modellHuelle.add(modell);
  modell.position.set(-mitte.x, -box.min.y, -mitte.z); // Unterkante auf 0, mittig

  let basisHoehe;
  if (daten.sockel) {
    const { gruppe: sockel, oberkante } = baueSockel(daten.sockel, kanteCm);
    gruppe.add(sockel);
    basisHoehe = oberkante;
  } else {
    basisHoehe = -(masse.y * faktor) / 2; // ohne Sockel: Mitte des Objekts = Würfelmitte
  }
  modellHuelle.position.y = basisHoehe;
  modellHuelle.userData.basisHoehe = basisHoehe;
  gruppe.add(modellHuelle);

  // Etiketten-Anker als Kinder ihres Netzes (Netz-Koordinaten = Modellkoordinaten)
  const anker = {};
  for (const [id, p] of Object.entries(daten.ankerPunkte)) {
    const traeger = netze[p.netz];
    if (!traeger) continue;
    const o = new THREE.Object3D();
    o.position.fromArray(p.position).sub(traeger.position);
    o.userData.normale = new THREE.Vector3().fromArray(p.normale);
    traeger.add(o);
    anker[id] = o;
  }

  // Anhebung (Modellkoordinaten), damit nach Explosion oder Drehung nichts unter die ursprüngliche
  // Unterkante rutscht (sonst ragte es in den Sockel). Geprüft werden nur die Randpunkte je Netz.
  const _p = new THREE.Vector3();
  const anhebung = () => {
    let tiefste = Infinity;
    for (const n of Object.values(netze)) {
      for (const p of n.userData.stichproben) {
        tiefste = Math.min(tiefste, _p.copy(p).applyQuaternion(n.quaternion).add(n.position).y);
      }
    }
    return Math.max(0, box.min.y - tiefste);
  };

  return { daten, gruppe, modell, modellHuelle, netze, anker, anhebung, faktor };
}

// Äußerste Punkte eines Netzes in 26 Richtungen – genügt, um den tiefsten Punkt nach einer Bewegung abzuschätzen.
function randpunkte(geometrie) {
  const pos = geometrie.attributes.position;
  const richtungen = [];
  for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) {
    if (x || y || z) richtungen.push(new THREE.Vector3(x, y, z).normalize());
  }
  const beste = richtungen.map(() => ({ wert: -Infinity, i: 0 }));
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    richtungen.forEach((r, k) => {
      const w = v.dot(r);
      if (w > beste[k].wert) beste[k] = { wert: w, i };
    });
  }
  return [...new Set(beste.map((b) => b.i))].map((i) => new THREE.Vector3().fromBufferAttribute(pos, i));
}
