// Testobjekt für Meilenstein 1: Würfelumriss (türkis), Achsen (x rot, y grün, z blau)
// und ein Häuschen auf der Oberseite, dessen Tür zur Seite 0 (vorne) zeigt.
import * as THREE from 'three';

export function baueTestobjekt(kanteCm) {
  const k = kanteCm;
  const gruppe = new THREE.Group();

  gruppe.add(new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(k, k, k)),
    new THREE.LineBasicMaterial({ color: 0x00e5ff }),
  ));
  gruppe.add(new THREE.AxesHelper(k));

  const haus = new THREE.Group();
  const wand = new THREE.Mesh(new THREE.BoxGeometry(k * 0.6, k * 0.45, k * 0.6), new THREE.MeshStandardMaterial({ color: 0xf2e6c9 }));
  wand.position.y = k * 0.225;
  const dach = new THREE.Mesh(new THREE.ConeGeometry(k * 0.52, k * 0.35, 4), new THREE.MeshStandardMaterial({ color: 0xc0392b, flatShading: true }));
  dach.position.y = k * 0.45 + k * 0.175;
  dach.rotation.y = Math.PI / 4;
  const tuer = new THREE.Mesh(new THREE.BoxGeometry(k * 0.12, k * 0.22, k * 0.05), new THREE.MeshStandardMaterial({ color: 0x5b3a1e }));
  tuer.position.set(0, k * 0.11, k * 0.3);
  haus.add(wand, dach, tuer);
  haus.position.y = k / 2;
  gruppe.add(haus);

  return gruppe;
}
