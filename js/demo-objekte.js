// Demo-Objekte bis zum Objekt-System (Meilenstein 2). Auswahl über ?objekt=haus | wasser.
// Mittelpunkt = Würfelmitte. Jedes Objekt umschließt den Würfel, damit er verdeckt ist.
import * as THREE from 'three';
import { baueSockel } from './sockel.js';

function material(farbe, extra = {}) {
  return new THREE.MeshStandardMaterial({ color: farbe, roughness: 0.7, ...extra });
}

// Häuschen: Die Wände sind ein Block von 1,12 Kanten um den Würfel, das Dach sitzt darauf.
function baueHaus(k) {
  const haus = new THREE.Group();
  const w = 1.12 * k;
  haus.add(new THREE.Mesh(new THREE.BoxGeometry(w, w, w), material(0xf2e6c9)));
  const dach = new THREE.Mesh(new THREE.ConeGeometry(0.98 * k, 0.6 * k, 4), material(0xc0392b, { flatShading: true }));
  dach.position.y = w / 2 + 0.3 * k;
  dach.rotation.y = Math.PI / 4;
  const tuer = new THREE.Mesh(new THREE.BoxGeometry(0.24 * k, 0.44 * k, 0.03 * k), material(0x5b3a1e));
  tuer.position.set(0, -w / 2 + 0.22 * k, w / 2);
  haus.add(dach, tuer);
  const glas = material(0x8ecae6, { emissive: 0x1d3557, emissiveIntensity: 0.3 });
  for (const x of [-1, 1]) {
    const seite = new THREE.Mesh(new THREE.BoxGeometry(0.03 * k, 0.26 * k, 0.26 * k), glas);
    seite.position.set(x * w / 2, 0.08 * k, 0);
    const vorne = new THREE.Mesh(new THREE.BoxGeometry(0.2 * k, 0.2 * k, 0.03 * k), glas);
    vorne.position.set(x * 0.3 * k, 0.15 * k, w / 2);
    haus.add(seite, vorne);
  }
  return haus;
}

function stab(von, bis, radius, mat) {
  const a = new THREE.Vector3(...von), b = new THREE.Vector3(...bis);
  const laenge = a.distanceTo(b);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, laenge, 16), mat);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  return m;
}

// Wassermolekül (H₂O, Bindungswinkel 104,5°) auf einem Steinpodest.
function baueWasser(k) {
  const { gruppe, oberkante } = baueSockel('podest', k);
  const mol = new THREE.Group();
  const rO = 0.32 * k, rH = 0.2 * k, bindung = 0.6 * k;
  const halb = (104.5 / 2) * (Math.PI / 180);
  mol.add(new THREE.Mesh(new THREE.SphereGeometry(rO, 32, 16), material(0xe74c3c)));
  const grau = material(0xb0b6bd);
  for (const s of [-1, 1]) {
    const h = [s * Math.sin(halb) * bindung, -Math.cos(halb) * bindung, 0];
    const kugel = new THREE.Mesh(new THREE.SphereGeometry(rH, 24, 12), material(0xf5f5f5));
    kugel.position.set(...h);
    mol.add(kugel, stab([0, 0, 0], h, 0.06 * k, grau));
  }
  mol.position.y = oberkante + Math.cos(halb) * bindung + rH + 0.03 * k;
  gruppe.add(mol);
  return gruppe;
}

export const DEMO_OBJEKTE = {
  haus: { titel: 'Häuschen', baue: baueHaus },
  wasser: { titel: 'Wassermolekül auf einem Podest', baue: baueWasser },
};
