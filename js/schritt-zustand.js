// Zustand eines Schritts (Farben, Explosion, Drehungen) und Überblenden zwischen zwei Zuständen.
// farben: { gruppe: [r, g, b, stärke] } – stärke 0 = Originalfarbe, 1 = volle Gruppenfarbe.
// drehungen: { netz: { achse, winkel } } – winkel in Grad.

export function hexZuRgb(hex) {
  const h = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
}

export function zustandFuer(schritt) {
  const farben = {};
  for (const [g, hex] of Object.entries(schritt.faerben || {})) farben[g] = [...hexZuRgb(hex), 1];
  const drehungen = {};
  if (schritt.drehen) {
    for (const n of schritt.drehen.netze) drehungen[n] = { achse: schritt.drehen.achse, winkel: schritt.drehen.winkel };
  }
  return { farben, explosion: schritt.explosion ?? 0, drehungen };
}

const lerp = (a, b, t) => a + (b - a) * t;

export function mische(a, b, t) {
  const farben = {};
  for (const g of new Set([...Object.keys(a.farben), ...Object.keys(b.farben)])) {
    const fb = b.farben[g], fa = a.farben[g];
    const von = fa || [...fb.slice(0, 3), 0];
    const nach = fb || [...fa.slice(0, 3), 0];
    farben[g] = von.map((c, i) => lerp(c, nach[i], t));
  }
  const drehungen = {};
  for (const n of new Set([...Object.keys(a.drehungen), ...Object.keys(b.drehungen)])) {
    const da = a.drehungen[n], db = b.drehungen[n];
    drehungen[n] = { achse: (db || da).achse, winkel: lerp(da?.winkel ?? 0, db?.winkel ?? 0, t) };
  }
  return { farben, explosion: lerp(a.explosion, b.explosion, t), drehungen };
}

// Weiches Anfahren und Abbremsen (0 … 1 → 0 … 1).
export function sanft(t) {
  return t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
}
