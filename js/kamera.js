// Startet die Rückkamera und übersetzt Fehler in verständliche Meldungen.
export class KameraFehler extends Error {
  constructor(art, meldung) {
    super(meldung);
    this.art = art; // 'unsicher' | 'keine-api' | 'verweigert' | 'keine-kamera' | 'unbekannt'
  }
}

export async function starteKamera(video) {
  if (!window.isSecureContext) throw new KameraFehler('unsicher', 'Die Seite muss über https:// geöffnet werden.');
  if (!navigator.mediaDevices?.getUserMedia) throw new KameraFehler('keine-api', 'Dieser Browser kann die Kamera nicht verwenden.');
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
    });
    video.setAttribute('playsinline', '');
    video.muted = true;
    video.srcObject = stream;
    await video.play();
    return stream;
  } catch (e) {
    if (e.name === 'NotAllowedError') throw new KameraFehler('verweigert', 'Der Kamerazugriff wurde nicht erlaubt.');
    if (e.name === 'NotFoundError' || e.name === 'OverconstrainedError') throw new KameraFehler('keine-kamera', 'Es wurde keine Kamera gefunden.');
    throw new KameraFehler('unbekannt', `Die Kamera konnte nicht gestartet werden (${e.name}).`);
  }
}
