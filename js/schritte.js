// Schritte eines Objekts: blendet in ca. 1,5 s zum Zustand des gewählten Schritts über
// und wendet ihn an (Farben je Gruppe, Explosion, Drehung um Achsen aus anker.json).
import * as THREE from 'three';
import { zustandFuer, mische, sanft } from './schritt-zustand.js';

const DAUER_MS = 1500;

export class Schritte {
  constructor(objekt) {
    this.o = objekt;
    this.index = 0;
    this.aktuell = zustandFuer(objekt.daten.schritte[0]);
    this.von = this.aktuell;
    this.ziel = this.aktuell;
    this.t = 1;
    this.achsen = {};
    for (const [id, [a, b]] of Object.entries(objekt.daten.achsen)) {
      const p = new THREE.Vector3().fromArray(a);
      this.achsen[id] = { punkt: p, richtung: new THREE.Vector3().fromArray(b).sub(p).normalize() };
    }
    this._farbe = new THREE.Color();
    this._q = new THREE.Quaternion();
    this._v = new THREE.Vector3();
    this.wende(this.aktuell);
  }

  get anzahl() {
    return this.o.daten.schritte.length;
  }

  get schritt() {
    return this.o.daten.schritte[this.index];
  }

  gehe(index) {
    this.index = Math.max(0, Math.min(this.anzahl - 1, index));
    this.von = this.aktuell;
    this.ziel = zustandFuer(this.schritt);
    this.t = 0;
  }

  tick(dtMs) {
    if (this.t >= 1) return;
    this.t = Math.min(1, this.t + dtMs / DAUER_MS);
    this.aktuell = mische(this.von, this.ziel, sanft(this.t));
    this.wende(this.aktuell);
  }

  wende(z) {
    const { daten, netze, modellHuelle, anhebung } = this.o;
    for (const [name, netz] of Object.entries(netze)) {
      const teil = daten.eintraege[daten.netzZuTeil[name]];
      const f = teil && z.farben[teil.gruppe];
      netz.material.color.copy(netz.userData.originalFarbe);
      if (f) netz.material.color.lerp(this._farbe.setRGB(f[0], f[1], f[2]), f[3]);

      netz.position.copy(netz.userData.basisPosition).addScaledVector(netz.userData.explosionsRichtung, z.explosion);
      netz.quaternion.copy(netz.userData.basisDrehung);
      const d = z.drehungen[name];
      const achse = d && this.achsen[d.achse];
      if (achse && d.winkel) {
        // Drehung um die Achse durch achse.punkt: p' = A + R(p − A)  →  Versatz A − R·A
        this._q.setFromAxisAngle(achse.richtung, THREE.MathUtils.degToRad(d.winkel));
        netz.quaternion.premultiply(this._q);
        this._v.copy(achse.punkt).applyQuaternion(this._q).negate().add(achse.punkt);
        netz.position.add(this._v);
      }
    }
    modellHuelle.position.y = modellHuelle.userData.basisHoehe + anhebung() * modellHuelle.scale.y;
  }

  // Teil hervorheben (oder mit null alles zurücksetzen)
  hervorheben(teilId) {
    const { daten, netze } = this.o;
    for (const [name, netz] of Object.entries(netze)) {
      const an = teilId && daten.netzZuTeil[name] === teilId;
      if (an) netz.material.emissive.setRGB(0.18, 0.32, 0.65);
      else netz.material.emissive.copy(netz.userData.originalLeuchten);
    }
  }
}
