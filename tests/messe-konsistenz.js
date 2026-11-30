// Nur für Tests im Browser (ar.html?debug=1): Wie gut passen die aus verschiedenen Seiten
// berechneten Würfelmitten zusammen? Startet die Simulation, hält sie in mehreren Drehlagen an
// und misst die größte Abweichung zwischen den Seiten (cm) und Winkel (Grad).
import { starteSimulation } from './sim-kamera.js';
import { wuerfelLageAusMarker } from '../js/wuerfel-geometrie.js';
import { quatAusMatrix, quatWinkel } from '../js/mathe.js';

const warte = (ms) => new Promise((r) => setTimeout(r, ms));

export async function messeKonsistenz(optionen = {}) {
  const st = await starteSimulation({ abstandCm: 32, ...optionen });
  document.getElementById('start-knopf').click();
  await warte(2000);
  const { erkennung } = window.arPruefung;
  const video = document.getElementById('video');
  const abstaende = [], winkel = [];
  for (let i = 0; i < 12; i++) {
    st.angehalten = true;
    st.t = i * 0.9 + 0.3;
    await warte(250);
    const lagen = erkennung.analysiere(video).marker
      .map((m) => wuerfelLageAusMarker(m.id, m.best))
      .filter(Boolean);
    for (let a = 0; a < lagen.length; a++) {
      for (let b = a + 1; b < lagen.length; b++) {
        const d = lagen[a].pos.map((v, k) => v - lagen[b].pos[k]);
        abstaende.push(Math.hypot(...d));
        winkel.push((quatWinkel(quatAusMatrix(lagen[a].rot), quatAusMatrix(lagen[b].rot)) * 180) / Math.PI);
      }
    }
  }
  const mittel = (l) => l.reduce((s, v) => s + v, 0) / l.length;
  return {
    seitenpaare: abstaende.length,
    mitteAbweichungCm: { mittel: +mittel(abstaende).toFixed(2), max: +Math.max(...abstaende).toFixed(2) },
    winkelAbweichungGrad: { mittel: +mittel(winkel).toFixed(1), max: +Math.max(...winkel).toFixed(1) },
  };
}
