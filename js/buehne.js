// Three.js-Szene, deren Kamera zur Erkennung passt. Einheit: cm.
// anker = Würfelmitte (folgt dem Tracker), inhalt = das Objekt (wird beim Erscheinen eingeblendet).
import * as THREE from 'three';
import { konvexeHuelle } from './mathe.js';

const MAX_PIXELDICHTE = 1.5; // schont ältere iPads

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
    this.inhalt = new THREE.Group();
    this.anker.add(this.inhalt);
    this.szene.add(this.anker);
    this.szene.add(new THREE.HemisphereLight(0xffffff, 0x404858, 1.0));
    const sonne = new THREE.DirectionalLight(0xffffff, 2.0);
    sonne.position.set(30, 60, 40);
    this.szene.add(sonne);
    this.einblendung = 0;
    this.tarnkappe = null;
    this.modus = 'ar'; // 'ar' = Objekt am Würfel, 'studio' = Objekt fest in der Bildmitte
    this.studioGroesseCm = 12; // so hoch soll das Objekt im Studio etwa sein …
    this.studioAnteil = 0.42; // … bezogen auf diesen Anteil der Bildhöhe
  }

  setzeModus(modus) {
    this.modus = modus;
    if (this.tarnkappe) this.tarnkappe.visible = modus === 'ar';
  }

  studioAbstand() {
    const tanHalb = Math.tan(THREE.MathUtils.degToRad(this.kamera.fov / 2));
    return this.studioGroesseCm / (this.studioAnteil * 2 * tanHalb);
  }

  // bildBreite/-Hoehe und brennweitePx beziehen sich auf das Erkennungsbild;
  // anzeigeBreite/-Hoehe ist die CSS-Größe der AR-Fläche. Das Canvas wird wie das Video mit object-fit: cover gezeigt.
  anpassen({ bildBreite, bildHoehe, brennweitePx, anzeigeBreite, anzeigeHoehe }) {
    this.kamera.fov = (2 * Math.atan(bildHoehe / 2 / brennweitePx) * 180) / Math.PI;
    this.kamera.aspect = bildBreite / bildHoehe;
    this.kamera.updateProjectionMatrix();
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_PIXELDICHTE);
    const abdeckung = Math.max(anzeigeBreite / bildBreite, anzeigeHoehe / bildHoehe);
    const w = Math.round(bildBreite * abdeckung * dpr);
    const h = Math.round(bildHoehe * abdeckung * dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) this.renderer.setSize(w, h, false);
    if (this.tarnkappe) this.tarnkappe.material.uniforms.uAufloesung.value.set(w, h);
  }

  // huelle: Ergebnis von baueTarnkappe. Sitzt am Anker (nicht mitskaliert) und wird jedes Bild nachgeführt.
  setzeTarnkappe(huelle) {
    this.tarnkappe = huelle;
    this.anker.add(huelle);
    huelle.material.uniforms.uAufloesung.value.set(this.canvas.width, this.canvas.height);
  }

  // Nach jedem neuen Erkennungsbild aufrufen, damit die Tarnkappe das aktuelle Bild verwendet.
  kamerabildNeu() {
    if (this.tarnkappe) this.tarnkappe.userData.textur.needsUpdate = true;
  }

  aktualisiereTarnkappe() {
    if (!this.tarnkappe || !this.tarnkappe.visible || !this.anker.visible) return;
    if (-this.anker.position.z <= 1) return; // Kamera schaut nach −z
    this.anker.updateMatrixWorld(true);
    const w = this.canvas.width, h = this.canvas.height;
    const zuPixel = (v) => {
      const n = v.project(this.kamera);
      return [((n.x + 1) / 2) * w, ((n.y + 1) / 2) * h];
    };
    const ecken = this.tarnkappe.userData.ecken.map((e) => zuPixel(e.clone().applyMatrix4(this.tarnkappe.matrixWorld)));
    const huelle = konvexeHuelle(ecken).slice(0, 8);
    const u = this.tarnkappe.material.uniforms;
    u.uAnzahl.value = huelle.length;
    huelle.forEach((p, i) => u.uHuelle.value[i].set(p[0], p[1]));
    const mitte = zuPixel(this.anker.position.clone());
    u.uMitte.value.set(mitte[0], mitte[1]);
  }

  // lage: Ergebnis von WuerfelTracker.update. Das Objekt wächst über ca. 150 ms ein bzw. schrumpft aus.
  zeigeLage(lage, dtMs) {
    if (lage.sichtbar) {
      if (this.modus === 'studio') this.anker.position.set(0, 0, -this.studioAbstand());
      else this.anker.position.fromArray(lage.position);
      this.anker.quaternion.fromArray(lage.quaternion);
    }
    const ziel = lage.sichtbar ? 1 : 0;
    this.einblendung += (ziel - this.einblendung) * Math.min(1, dtMs / 150);
    if (Math.abs(ziel - this.einblendung) < 0.01) this.einblendung = ziel;
    this.anker.visible = this.einblendung > 0;
    const s = Math.max(this.einblendung, 0.001);
    this.inhalt.scale.set(s, s, s);
  }

  render() {
    this.aktualisiereTarnkappe();
    this.renderer.render(this.szene, this.kamera);
  }
}
