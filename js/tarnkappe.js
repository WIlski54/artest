// Tarnkappe: ein Kasten knapp größer als der echte Würfel, gefüllt mit dem unscharfen Kamerabild
// direkt außerhalb seines Bildschirm-Umrisses. So verschwindet der Würfel optisch.
// Die Bühne setzt jedes Bild uMitte und uHuelle (Umriss als konvexes Vieleck) in Canvas-Pixeln.
// Als Bild dient das kleine Erkennungsbild (gleiches Seitenverhältnis wie Video und Canvas).
import * as THREE from 'three';

export const TARN_FAKTOR = 1.15; // Kasten im Verhältnis zur Würfelkante (Reserve für Bewegung und Papierkanten)
export const MAX_ECKEN = 8;

const vertexShader = /* glsl */ `
  void main() {
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D uBild;
  uniform vec2 uAufloesung;
  uniform vec2 uMitte;
  uniform vec2 uHuelle[${MAX_ECKEN}];
  uniform int uAnzahl;

  float kreuz(vec2 a, vec2 b) { return a.x * b.y - a.y * b.x; }

  // Abstand von o entlang d (Einheitsvektor) bis zum Rand des Vielecks.
  float austritt(vec2 o, vec2 d) {
    float t = 0.0;
    for (int i = 0; i < ${MAX_ECKEN}; i++) {
      if (i >= uAnzahl) break;
      int j = i + 1;
      if (j >= uAnzahl) j = 0;
      vec2 a = uHuelle[i];
      vec2 e = uHuelle[j] - a;
      float n = kreuz(d, e);
      if (abs(n) < 1e-6) continue;
      vec2 ao = a - o;
      float ti = kreuz(ao, e) / n;
      float s = kreuz(ao, d) / n;
      if (s >= -0.001 && s <= 1.001 && ti > t) t = ti;
    }
    return t;
  }

  void main() {
    vec2 d = gl_FragCoord.xy - uMitte;
    float l = length(d);
    vec2 richtung = l > 0.5 ? d / l : vec2(1.0, 0.0);
    vec2 quer = vec2(-richtung.y, richtung.x);
    float rand = max(austritt(uMitte, richtung), 1.0);
    vec3 farbe = vec3(0.0);
    for (int i = -3; i <= 3; i++) {
      for (int j = 0; j < 2; j++) {
        vec2 p = uMitte + richtung * rand * (1.05 + float(j) * 0.1) + quer * rand * float(i) * 0.08;
        farbe += texture2D(uBild, clamp(p / uAufloesung, 0.0, 1.0)).rgb;
      }
    }
    gl_FragColor = vec4(farbe / 14.0, 1.0);
  }
`;

// bild: das Erkennungs-Canvas. Nach jedem neuen Erkennungsbild muss textur.needsUpdate gesetzt werden.
export function baueTarnkappe(bild, kanteCm) {
  const textur = new THREE.CanvasTexture(bild); // ohne Farbraum-Umrechnung: Farben wie im Video
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uBild: { value: textur },
      uAufloesung: { value: new THREE.Vector2(1, 1) },
      uMitte: { value: new THREE.Vector2(0, 0) },
      uHuelle: { value: Array.from({ length: MAX_ECKEN }, () => new THREE.Vector2()) },
      uAnzahl: { value: 0 },
    },
    vertexShader,
    fragmentShader,
    depthWrite: false,
    depthTest: false,
  });
  const g = kanteCm * TARN_FAKTOR;
  const huelle = new THREE.Mesh(new THREE.BoxGeometry(g, g, g), material);
  huelle.renderOrder = -1; // vor dem Objekt zeichnen
  const h = g / 2;
  huelle.userData.ecken = [];
  for (const x of [-h, h]) for (const y of [-h, h]) for (const z of [-h, h]) huelle.userData.ecken.push(new THREE.Vector3(x, y, z));
  huelle.userData.textur = textur;
  return huelle;
}
