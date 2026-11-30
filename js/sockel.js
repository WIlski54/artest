// Sockel für schmale Objekte: ein Block, der den echten Würfel umschließt und verdeckt.
// Das Objekt steht auf der Oberkante. Arten: 'podest' (Stein), 'erde' (Erdscholle), 'holz' (Holzkiste).
import * as THREE from 'three';

export const SOCKEL_FAKTOR = 1.12; // Blockgröße im Verhältnis zur Würfelkante

function kasten(b, h, t, farbe, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(b, h, t), new THREE.MeshStandardMaterial({ color: farbe, roughness: 0.9 }));
  m.position.set(x, y, z);
  return m;
}

export function baueSockel(art, kanteCm) {
  const s = kanteCm * SOCKEL_FAKTOR;
  const gruppe = new THREE.Group();
  let oberkante = s / 2;

  if (art === 'podest') {
    gruppe.add(kasten(s, s, s, 0x9aa0a6));
    gruppe.add(kasten(s * 1.08, s * 0.08, s * 1.08, 0xc3c8cd, 0, s / 2, 0));
    gruppe.add(kasten(s * 1.08, s * 0.08, s * 1.08, 0x7d8389, 0, -s / 2, 0));
    oberkante = s / 2 + s * 0.04;
  } else if (art === 'erde') {
    gruppe.add(kasten(s, s, s, 0x6b4a2b));
    gruppe.add(kasten(s * 1.02, s * 0.14, s * 1.02, 0x4f8a3a, 0, s / 2 - s * 0.05, 0));
    oberkante = s / 2 + s * 0.02;
  } else if (art === 'holz') {
    gruppe.add(kasten(s, s, s, 0xb07a45));
    const p = s * 0.12;
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      gruppe.add(kasten(p, s * 1.01, p, 0x7a4f27, x * (s - p) / 2 * 1.01, 0, z * (s - p) / 2 * 1.01));
    }
  } else {
    throw new Error(`Unbekannter Sockel: ${art}`);
  }
  return { gruppe, oberkante };
}
