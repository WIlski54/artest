// Testobjekt: ein Häuschen anstelle des Würfels. Die Wände umschließen den Würfel,
// das Dach sitzt darüber, die Tür zeigt zur Seite 0 (vorne).
import * as THREE from 'three';

export function baueTestobjekt(kanteCm) {
  const g = kanteCm * 2.2; // Grundmaß: Wände etwas größer als der Würfel
  const haus = new THREE.Group();

  const wand = new THREE.Mesh(new THREE.BoxGeometry(g * 0.6, g * 0.5, g * 0.6), new THREE.MeshStandardMaterial({ color: 0xf2e6c9 }));
  const dach = new THREE.Mesh(new THREE.ConeGeometry(g * 0.52, g * 0.4, 4), new THREE.MeshStandardMaterial({ color: 0xc0392b, flatShading: true }));
  dach.position.y = g * 0.25 + g * 0.2;
  dach.rotation.y = Math.PI / 4;
  const tuer = new THREE.Mesh(new THREE.BoxGeometry(g * 0.12, g * 0.22, g * 0.02), new THREE.MeshStandardMaterial({ color: 0x5b3a1e }));
  tuer.position.set(0, -g * 0.25 + g * 0.11, g * 0.3);
  const fensterMaterial = new THREE.MeshStandardMaterial({ color: 0x8ecae6, emissive: 0x1d3557, emissiveIntensity: 0.3 });
  for (const x of [-1, 1]) {
    const fenster = new THREE.Mesh(new THREE.BoxGeometry(g * 0.02, g * 0.12, g * 0.12), fensterMaterial);
    fenster.position.set(x * g * 0.3, g * 0.05, 0);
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
