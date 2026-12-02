// Einfaches Wassermolekül (H₂O) aus Kugeln und Stäben. Lambert-Material schont ältere iPads.
import * as THREE from 'three';

const BINDUNG = 0.78; // Länge O–H in Szenen-Einheiten
const WINKEL = THREE.MathUtils.degToRad(104.5);

export function baueWassermolekuel() {
  const gruppe = new THREE.Group();
  const kugel = new THREE.SphereGeometry(1, 24, 16);
  const stab = new THREE.CylinderGeometry(0.09, 0.09, 1, 12);
  const rot = new THREE.MeshLambertMaterial({ color: 0xe0352b });
  const weiss = new THREE.MeshLambertMaterial({ color: 0xf2f2f2 });
  const grau = new THREE.MeshLambertMaterial({ color: 0xb8bcc4 });
  const materialien = [rot, weiss, grau];

  const sauerstoff = new THREE.Mesh(kugel, rot);
  sauerstoff.scale.setScalar(0.42);
  gruppe.add(sauerstoff);

  for (const seite of [-1, 1]) {
    const w = (seite * WINKEL) / 2;
    const richtung = new THREE.Vector3(Math.sin(w), -Math.cos(w), 0);
    const h = new THREE.Mesh(kugel, weiss);
    h.scale.setScalar(0.27);
    h.position.copy(richtung).multiplyScalar(BINDUNG);
    gruppe.add(h);
    const b = new THREE.Mesh(stab, grau);
    b.scale.set(1, BINDUNG, 1);
    b.position.copy(richtung).multiplyScalar(BINDUNG / 2);
    b.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), richtung);
    gruppe.add(b);
  }

  // Mitte des Moleküls in den Ursprung legen, damit es sich um sich selbst dreht.
  const box = new THREE.Box3().setFromObject(gruppe);
  const mitte = box.getCenter(new THREE.Vector3());
  for (const kind of gruppe.children) kind.position.sub(mitte);
  const radius = box.getSize(new THREE.Vector3()).length() / 2;

  const leuchten = { normal: 0x000000, nah: 0x23415a, gegriffen: 0x1f5a2c };
  let zustand = 'normal';
  function setzeZustand(neu) {
    if (neu === zustand) return;
    zustand = neu;
    for (const m of materialien) m.emissive.setHex(leuchten[neu]);
  }

  return { gruppe, radius, setzeZustand };
}
