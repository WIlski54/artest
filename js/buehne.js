// Three.js-Szene, deren Kamera zur Erkennung passt. Einheit: cm. Der Anker ist die Würfelmitte.
import * as THREE from 'three';

export class Buehne {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.setPixelRatio(1);
    this.szene = new THREE.Scene();
    this.kamera = new THREE.PerspectiveCamera(50, 4 / 3, 1, 2000);
    this.anker = new THREE.Group();
    this.anker.visible = false;
    this.szene.add(this.anker);
    this.szene.add(new THREE.HemisphereLight(0xffffff, 0x404858, 1.0));
    const sonne = new THREE.DirectionalLight(0xffffff, 2.0);
    sonne.position.set(30, 60, 40);
    this.szene.add(sonne);
    this.einblendung = 0;
  }

  // bildBreite/-Hoehe und brennweitePx beziehen sich auf das Erkennungsbild;
  // anzeigeBreite/-Hoehe ist die CSS-Größe der AR-Fläche. Das Canvas wird wie das Video mit object-fit: cover gezeigt.
  anpassen({ bildBreite, bildHoehe, brennweitePx, anzeigeBreite, anzeigeHoehe }) {
    this.kamera.fov = (2 * Math.atan(bildHoehe / 2 / brennweitePx) * 180) / Math.PI;
    this.kamera.aspect = bildBreite / bildHoehe;
    this.kamera.updateProjectionMatrix();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const abdeckung = Math.max(anzeigeBreite / bildBreite, anzeigeHoehe / bildHoehe);
    const w = Math.round(bildBreite * abdeckung * dpr);
    const h = Math.round(bildHoehe * abdeckung * dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) this.renderer.setSize(w, h, false);
  }

  // lage: Ergebnis von WuerfelTracker.update. Blendet über ca. 150 ms ein bzw. aus.
  zeigeLage(lage, dtMs) {
    if (lage.sichtbar) {
      this.anker.position.fromArray(lage.position);
      this.anker.quaternion.fromArray(lage.quaternion);
    }
    const ziel = lage.sichtbar ? 1 : 0;
    this.einblendung += (ziel - this.einblendung) * Math.min(1, dtMs / 150);
    if (Math.abs(ziel - this.einblendung) < 0.01) this.einblendung = ziel;
    this.anker.visible = this.einblendung > 0;
    const s = Math.max(this.einblendung, 0.001);
    this.anker.scale.set(s, s, s);
  }

  render() {
    this.renderer.render(this.szene, this.kamera);
  }
}
