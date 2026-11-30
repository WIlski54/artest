// Testobjekt: ein Häuschen anstelle des Würfels, etwa so groß wie der Würfel.
// Mittelpunkt = Würfelmitte, die Tür zeigt zur Seite 0 (vorne).
import * as THREE from 'three';

export function baueTestobjekt(kanteCm) {
  const k = kanteCm;
  const haus = new THREE.Group();
  const boden = -0.65 * k; // Gesamthöhe 1,3 k, mittig um die Würfelmitte

  const wand = new THREE.Mesh(new THREE.BoxGeometry(k, 0.75 * k, k), new THREE.MeshStandardMaterial({ color: 0xf2e6c9 }));
  wand.position.y = boden + 0.375 * k;
  const dach = new THREE.Mesh(new THREE.ConeGeometry(0.85 * k, 0.55 * k, 4), new THREE.MeshStandardMaterial({ color: 0xc0392b, flatShading: true }));
  dach.position.y = boden + 0.75 * k + 0.275 * k;
  dach.rotation.y = Math.PI / 4;
  const tuer = new THREE.Mesh(new THREE.BoxGeometry(0.2 * k, 0.38 * k, 0.04 * k), new THREE.MeshStandardMaterial({ color: 0x5b3a1e }));
  tuer.position.set(0, boden + 0.19 * k, 0.5 * k);
  const fensterMaterial = new THREE.MeshStandardMaterial({ color: 0x8ecae6, emissive: 0x1d3557, emissiveIntensity: 0.3 });
  for (const x of [-1, 1]) {
    const fenster = new THREE.Mesh(new THREE.BoxGeometry(0.04 * k, 0.22 * k, 0.22 * k), fensterMaterial);
    fenster.position.set(x * 0.5 * k, boden + 0.45 * k, 0);
    haus.add(fenster);
  }
  haus.add(wand, dach, tuer);
  return haus;
}

// Nur im Prüfmodus: Umriss des echten Würfels (türkis) und Achsen (x rot, y grün, z blau), immer obenauf.
export function baueHilfslinien(kanteCm) {
  const gruppe = new THREE.Group();
  const umriss = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(kanteCm, kanteCm, kanteCm)),
    new THREE.LineBasicMaterial({ color: 0x00e5ff, depthTest: false }),
  );
  const achsen = new THREE.AxesHelper(kanteCm);
  achsen.material.depthTest = false;
  umriss.renderOrder = achsen.renderOrder = 10;
  gruppe.add(umriss, achsen);
  return gruppe;
}
