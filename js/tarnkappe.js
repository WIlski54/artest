// Tarnkappe: eine Hülle etwas größer als der echte Würfel, die mit dem unscharfen Kamerabild
// knapp außerhalb des Würfelumrisses gefüllt wird. So verschwindet der Würfel optisch.
// Die Bühne setzt jedes Bild uMitte/uRadius (Bildschirmkoordinaten 0…1) und uAufloesung (Pixel).
import * as THREE from 'three';

export const TARN_FAKTOR = 1.05; // Kugelradius im Verhältnis zur halben Würfeldiagonale

const vertexShader = /* glsl */ `
  void main() {
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D uVideo;
  uniform vec2 uMitte;
  uniform vec2 uRadius;
  uniform vec2 uAufloesung;

  void main() {
    vec2 uv = gl_FragCoord.xy / uAufloesung;
    vec2 d = (uv - uMitte) / uRadius;           // gemessen in Würfelradien
    float l = length(d);
    vec2 richtung = l > 1e-4 ? d / l : vec2(1.0, 0.0);
    vec2 quer = vec2(-richtung.y, richtung.x);
    vec3 farbe = vec3(0.0);
    for (int i = -3; i <= 3; i++) {
      for (int j = 0; j < 2; j++) {
        float r = 1.04 + float(j) * 0.12;
        vec2 p = uMitte + (richtung * r + quer * float(i) * 0.12) * uRadius;
        farbe += texture2D(uVideo, clamp(p, 0.0, 1.0)).rgb;
      }
    }
    gl_FragColor = vec4(farbe / 14.0, 1.0);
  }
`;

export function baueTarnkappe(video, kanteCm) {
  const textur = new THREE.VideoTexture(video); // ohne Farbraum-Umrechnung: Farben wie im Video
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uVideo: { value: textur },
      uMitte: { value: new THREE.Vector2(0.5, 0.5) },
      uRadius: { value: new THREE.Vector2(0.1, 0.1) },
      uAufloesung: { value: new THREE.Vector2(1, 1) },
    },
    vertexShader,
    fragmentShader,
    depthWrite: false,
    depthTest: false,
  });
  // Kugel um den Würfel: Ihr Umriss ist immer ein Kreis, genau dort greift der Shader die Farben ab.
  const radiusCm = ((kanteCm * Math.sqrt(3)) / 2) * TARN_FAKTOR;
  const huelle = new THREE.Mesh(new THREE.SphereGeometry(radiusCm, 48, 24), material);
  huelle.renderOrder = -1; // vor dem Objekt zeichnen
  huelle.userData.radiusCm = radiusCm;
  return huelle;
}
