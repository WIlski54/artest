// HTML-Beschriftungen über dem 3D-Bild. Ein Etikett wird ausgeblendet, wenn
// – sein Punkt hinter der Kamera liegt,
// – seine Normale von der Kamera wegzeigt (Rückseite),
// – ein Strahltest es als verdeckt erkannt hat (reihum ein Etikett pro Bild, schont ältere iPads).
import * as THREE from 'three';

export class Etiketten {
  // ebene: HTML-Element über dem Canvas; canvas: das Bühnen-Canvas (object-fit: cover)
  constructor(ebene, canvas, kamera, { klasse = 'etikett', beiKlick = null } = {}) {
    this.ebene = ebene;
    this.canvas = canvas;
    this.kamera = kamera;
    this.klasse = klasse;
    this.beiKlick = beiKlick;
    this.liste = [];
    this.an = true;
    this.verdecker = [];
    this.reihum = 0;
    this._p = new THREE.Vector3();
    this._n = new THREE.Vector3();
    this._k = new THREE.Vector3();
    this._q = new THREE.Quaternion();
    this.strahl = new THREE.Raycaster();
  }

  // eintraege: [{ text, bezug, objekt (Object3D mit userData.normale) }]
  setze(eintraege, verdecker = []) {
    for (const e of this.liste) e.el.remove();
    this.verdecker = verdecker;
    this.liste = eintraege.filter((e) => e.objekt).map((e) => {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = this.klasse;
      el.textContent = e.text;
      el.hidden = true;
      if (this.beiKlick) el.addEventListener('click', (ev) => { ev.stopPropagation(); this.beiKlick(e.bezug); });
      this.ebene.appendChild(el);
      return { ...e, el, verdeckt: false };
    });
  }

  zeige(an) {
    this.an = an;
    if (!an) for (const e of this.liste) e.el.hidden = true;
  }

  aktualisiere(sichtbar) {
    if (!this.an || !sichtbar || this.liste.length === 0) {
      for (const e of this.liste) e.el.hidden = true;
      return;
    }
    const kamPos = this.kamera.getWorldPosition(this._k);
    // Verdeckung: reihum ein Etikett pro Bild prüfen
    const pruef = this.liste[this.reihum++ % this.liste.length];
    if (this.verdecker.length) {
      pruef.objekt.getWorldPosition(this._p);
      const richtung = this._p.clone().sub(kamPos);
      const abstand = richtung.length();
      this.strahl.set(kamPos, richtung.normalize());
      this.strahl.far = abstand;
      const treffer = this.strahl.intersectObjects(this.verdecker, false)[0];
      pruef.verdeckt = !!treffer && treffer.distance < abstand - 0.25;
    }
    // Abbildung Canvas → Bildschirm (object-fit: cover)
    const w = this.canvas.width, h = this.canvas.height;
    const r = this.ebene.getBoundingClientRect();
    const massstab = Math.max(r.width / w, r.height / h);
    const dx = (r.width - w * massstab) / 2, dy = (r.height - h * massstab) / 2;
    const belegt = []; // Rechtecke bereits gezeigter Etiketten (Reihenfolge = Vorrang)
    for (const e of this.liste) {
      e.objekt.getWorldPosition(this._p);
      e.objekt.getWorldQuaternion(this._q);
      this._n.copy(e.objekt.userData.normale).applyQuaternion(this._q);
      const zurKamera = this._k.clone().sub(this._p);
      const vorne = this._n.dot(zurKamera) > 0;
      this._p.project(this.kamera);
      const imBild = this._p.z < 1 && Math.abs(this._p.x) <= 1.05 && Math.abs(this._p.y) <= 1.05;
      let zeigen = vorne && imBild && !e.verdeckt;
      if (zeigen) {
        const x = ((this._p.x + 1) / 2) * w * massstab + dx;
        const y = ((1 - this._p.y) / 2) * h * massstab + dy;
        if (!e.breite) {
          e.breite = e.el.offsetWidth || e.text.length * 7 + 20;
          e.hoehe = e.el.offsetHeight || 22;
        }
        const box = { l: x - e.breite / 2, r: x + e.breite / 2, o: y - e.hoehe - 6, u: y };
        zeigen = !belegt.some((b) => box.l < b.r && box.r > b.l && box.o < b.u && box.u > b.o);
        if (zeigen) {
          belegt.push(box);
          e.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
        }
      }
      e.el.hidden = !zeigen;
    }
  }
}
