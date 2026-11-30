// Maße des Papierwürfels und Umrechnung zwischen Marker-Lage und Würfel-Lage.
// Koordinaten: Three.js-Kamera (x rechts, y oben, z zum Betrachter), Einheit cm.
import { EINHEIT, matMul, matTrans, matVec, rotX, rotY } from './mathe.js';

export const KANTE_CM = 6;
export const MARKER_CM = 4.8; // schwarzes Quadrat des Markers (8 von 10 Rastereinheiten)

// Lage jeder Seite relativ zum Würfel: Spalte 3 = Normale nach außen.
// Alle Marker sind im Kreuznetz aufrecht gedruckt (siehe wuerfel-vorlage.html).
export const SEITEN = {
  0: { name: 'vorne', rot: EINHEIT },
  1: { name: 'rechts', rot: rotY(90) },
  2: { name: 'hinten', rot: rotY(180) },
  3: { name: 'links', rot: rotY(-90) },
  4: { name: 'oben', rot: rotX(-90) },
  5: { name: 'unten', rot: rotX(90) },
};

const S = [[1, 0, 0], [0, 1, 0], [0, 0, -1]];

// js-aruco2/POSIT (z vom Betrachter weg) → Three-Koordinaten.
export function markerLageAusPosit(rotation, translation) {
  return {
    rot: matMul(matMul(S, rotation), S),
    pos: [translation[0], translation[1], -translation[2]],
  };
}

export function wuerfelLageAusMarker(id, marker) {
  const seite = SEITEN[id];
  if (!seite) return null;
  const rot = matMul(marker.rot, matTrans(seite.rot));
  const h = KANTE_CM / 2;
  const normale = [marker.rot[0][2], marker.rot[1][2], marker.rot[2][2]];
  return { rot, pos: marker.pos.map((p, i) => p - h * normale[i]) };
}

// Umkehrung (für Tests): wo liegt der Marker einer Seite, wenn der Würfel so liegt?
export function markerLageAusWuerfel(id, wuerfel) {
  const seite = SEITEN[id];
  const versatz = matVec(wuerfel.rot, matVec(seite.rot, [0, 0, KANTE_CM / 2]));
  return { rot: matMul(wuerfel.rot, seite.rot), pos: wuerfel.pos.map((p, i) => p + versatz[i]) };
}
