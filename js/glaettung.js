// One-Euro-Filter (Casiez u. a. 2012): glättet stark bei Ruhe, wenig bei schneller Bewegung.
function alpha(cutoff, dt) {
  const tau = 1 / (2 * Math.PI * cutoff);
  return 1 / (1 + tau / dt);
}

export class OneEuro {
  constructor({ minCutoff = 1.0, beta = 0.0, dCutoff = 1.0 } = {}) {
    this.minCutoff = minCutoff;
    this.beta = beta;
    this.dCutoff = dCutoff;
    this.reset();
  }

  reset() {
    this.x = null;
    this.dx = null;
    this.t = null;
  }

  // werte: Zahlen-Array, tMs: Zeit in Millisekunden. Gibt die geglätteten Werte zurück.
  filter(werte, tMs) {
    if (this.x === null) {
      this.x = werte.slice();
      this.dx = werte.map(() => 0);
      this.t = tMs;
      return this.x.slice();
    }
    const dt = Math.max((tMs - this.t) / 1000, 1e-3);
    this.t = tMs;
    const aD = alpha(this.dCutoff, dt);
    this.dx = werte.map((v, i) => this.dx[i] + aD * ((v - this.x[i]) / dt - this.dx[i]));
    this.x = werte.map((v, i) => {
      const a = alpha(this.minCutoff + this.beta * Math.abs(this.dx[i]), dt);
      return this.x[i] + a * (v - this.x[i]);
    });
    return this.x.slice();
  }
}
