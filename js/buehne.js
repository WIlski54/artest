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
    this.tarnkappe = null;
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
    if (this.tarnkappe) this.tarnkappe.material.uniforms.uAufloesung.value.set(w, h);
  }

  // huelle: Ergebnis von baueTarnkappe. Wird am Anker befestigt und jedes Bild nachgeführt.
  setzeTarnkappe(huelle) {
    this.tarnkappe = huelle;
    this.anker.add(huelle);
    huelle.material.uniforms.uAufloesung.value.set(this.canvas.width, this.canvas.height);
  }

  aktualisiereTarnkappe() {
    if (!this.tarnkappe || !this.anker.visible) return;
    const p = this.anker.position; // Kamera im Ursprung, schaut nach −z
    const abstand = p.length();
    if (-p.z <= 0.1) return;
    const ndc = p.clone().project(this.kamera);
    const u = this.tarnkappe.material.uniforms;
    u.uMitte.value.set((ndc.x + 1) / 2, (ndc.y + 1) / 2);
    const tanHalb = Math.tan(THREE.MathUtils.degToRad(this.kamera.fov / 2));
    const sinus = Math.min((this.tarnkappe.userData.radiusCm * this.anker.scale.x) / abstand, 0.99);
    const rNdcY = Math.tan(Math.asin(sinus)) / tanHalb; // Kugelumriss als Kreis
    u.uRadius.value.set(rNdcY / 2 / this.kamera.aspect, rNdcY / 2);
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
    this.aktualisiereTarnkappe();
    this.renderer.render(this.szene, this.kamera);
  }
}
