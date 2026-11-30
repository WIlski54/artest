// Nur im Prüfmodus: Umriss des echten Würfels (türkis) und Achsen (x rot, y grün, z blau), immer obenauf.
import * as THREE from 'three';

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
