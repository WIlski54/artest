# AR-Würfel – Entwurf

Stand: 30.11.2026 · Repo: `WIlski54/artest` · Adresse: https://wilski54.github.io/artest/

## Ziel

Eine Web-App für die Schul-iPads (Safari, verwaltet über Jamf): Schüler halten einen
ausgedruckten, gefalteten Papierwürfel vor die Rückkamera. Auf dem Kamerabild erscheint
**ein** 3D-Objekt, das auf dem Würfel sitzt und sich mit ihm dreht (Variante B). Die App ist
**wiederverwendbar**: ein Würfel, eine App, beliebig viele Objekte für verschiedene Fächer,
die nach und nach dazukommen.

Nicht-Ziele (vorerst): Lehrkraft steuert alle iPads live, Schüler-Login, Speichern von
Schülerergebnissen, eigene App im App Store, WebXR.

## Rahmenbedingungen

- **Hosting:** GitHub Pages (HTTPS, statische Dateien). Claude-Artefakte scheiden aus, weil
  dort der Kamerazugriff blockiert ist (am 30.11.2026 auf einem Schul-iPad getestet).
- **Geräte:** gemischt, auch ältere iPads (6./7. Generation, 2018/2019). Leistung muss dort
  noch flüssig genug sein.
- **Kein Build-Schritt, kein Server.** Reine HTML/CSS/JS-Dateien mit ES-Modulen. Bibliotheken
  werden als Dateien ins Repo gelegt (`lib/`), damit nichts von fremden CDNs abhängt.
- **Würfel:** 6 cm Kante (ein Kreuznetz mit 7 cm wäre 28 × 21 cm und passt mit Druckrändern nicht auf A4). Faltnetz auf A4 quer. Schwarz-weiße ArUco-Codes.

## Technischer Ansatz

Eigene schlanke Erkennung mit **js-aruco2** + aktuellem **Three.js**.

- Wörterbuch: `ARUCO_MIP_36h12` (robust, große Hamming-Distanz), Marker-IDs **0–5**, eine
  pro Würfelseite.
- Marker auf der 6-cm-Seite: schwarzes Codefeld **4,8 cm**, umlaufend **0,6 cm** weißer Rand
  (Ruhezone), damit benachbarte Seiten sich nicht stören.
- Lage pro Marker über das in js-aruco2 enthaltene POSIT-Verfahren mit bekannter
  Markergröße. Die Brennweite der Kamera wird aus der Videobreite geschätzt
  (Startwert: Brennweite ≈ Videobreite in Pixeln) und ist im Prüfmodus einstellbar.

Verworfen: AR.js (alte Three.js-Version, kaum gepflegt), OpenCV.js (8–10 MB, zu langsam auf
älteren iPads, ArUco-Modul nur mit Eigenbau).

## Bausteine

Jeder Baustein ist eine eigene Datei in `js/` mit einer klaren Aufgabe.

| Datei | Aufgabe | Hängt ab von |
|---|---|---|
| `kamera.js` | Rückkamera starten (`getUserMedia`, `facingMode: environment`), Videoelement liefern, Fehler in verständliche Meldungen übersetzen. | – |
| `erkennung.js` | Pro Einzelbild: Bild verkleinert (Breite ca. 480 px) in ein Canvas zeichnen, Marker suchen, je gefundenem Marker ID, Ecken und Lage (Rotation + Position in cm) zurückgeben. | `lib/aruco` |
| `wuerfel-geometrie.js` | Reine Mathematik: feste Zuordnung Marker-ID → Würfelseite (Lage der Seite relativ zur Würfelmitte). Rechnet eine Marker-Lage in eine Würfel-Lage um. | – |
| `wuerfel-tracker.js` | Fügt alle sichtbaren Seiten zu **einer** Würfel-Lage zusammen (gewichtetes Mittel: Seiten, die der Kamera zugewandt und groß im Bild sind, zählen mehr; Rotationen per Quaternion-Mittelung). Überbrückt Aussetzer bis 300 ms, meldet danach „verloren“. | `wuerfel-geometrie.js`, `glaettung.js` |
| `glaettung.js` | One-Euro-Filter für Position und Rotation gegen Zittern, ohne spürbare Verzögerung bei schnellen Bewegungen. | – |
| `buehne.js` | Three.js-Szene über dem Video: Kamera-Projektion passend zur geschätzten Brennweite, Licht, weicher Schatten. Setzt den Anker (Würfelmitte) auf die gemeldete Lage, blendet bei „verloren“ aus. | `lib/three` |
| `objekt-lader.js` | Liest `objekte/<name>/objekt.json`, lädt `modell.glb` (GLTFLoader) **oder** führt `bauen.js` aus und hängt das Ergebnis an den Anker. Stellt Beschriftungspunkte, Infotexte und Schritte bereit. | `lib/three` |
| `oberflaeche.js` | Startbildschirm, Hinweise, Knöpfe (Beschriftungen, Schritte, Ersatzansicht), Infokarte, Beschriftungen als HTML-Etiketten über den projizierten Punkten. | – |
| `ar.js` | Verdrahtet alles für `ar.html`: Kamera → Erkennung → Tracker → Bühne, Schleife per `requestAnimationFrame`. | alle |

Die Rechenteile (`wuerfel-geometrie.js`, `wuerfel-tracker.js`, `glaettung.js`) haben keine
Abhängigkeit zum Browser und werden mit `node --test` geprüft.

## Seiten

- **`ar.html?objekt=<name>`** – die AR-Ansicht für Schüler.
- **`ar.html?objekt=<name>&ansicht=3d`** – Ersatzansicht ohne Kamera (Objekt mit dem Finger
  drehen, OrbitControls). Beschriftungen, Infos und Schritte wie in AR.
- **`index.html`** – Galerie / Lehrerbereich.
- **`wuerfel-vorlage.html`** – Druckvorlage.
- Prüfmodus: an jede AR-Adresse `&debug=1` anhängen → zeigt erkannte Marker (Umrisse, IDs),
  Bilder pro Sekunde, geschätzte Brennweite mit Regler.

## Objekt-Format

Jedes Objekt ist ein Ordner `objekte/<name>/`. Alle Objekte stehen in `objekte/liste.json`
(Reihenfolge = Reihenfolge in der Galerie).

```json
// objekte/liste.json
["testobjekt", "herz"]
```

```json
// objekte/herz/objekt.json
{
  "titel": "Das menschliche Herz",
  "fach": "Biologie",
  "beschreibung": "Aufbau des Herzens mit Vorhöfen und Kammern",
  "quelle": "modell.glb",          // oder "bauen.js"
  "groesse": 2.0,                   // Ausdehnung in Würfelkanten (1 = so groß wie der Würfel)
  "anker": "mitte",                 // "mitte" (umschließt den Würfel) oder "oben" (steht auf der Oberseite)
  "drehung": [0, 0, 0],             // Grundausrichtung in Grad
  "beschriftungen": [
    { "id": "lv", "text": "linker Vorhof", "punkt": [0.3, 0.5, 0.1],
      "info": "Hier kommt sauerstoffreiches Blut aus der Lunge an." }
  ],
  "schritte": [
    { "titel": "Blut strömt in die Vorhöfe", "animation": "fuellen", "zeigen": ["lv"] }
  ]
}
```

- Die Kommentare (`// …`) stehen nur zur Erklärung hier; in den echten Dateien ist es
  reines JSON ohne Kommentare.
- Standardwerte, wenn ein Feld fehlt: `groesse` 1,2 · `anker` "mitte" · `drehung` [0, 0, 0] ·
  `sockel` keiner.
- Grundidee (nach den iPad-Tests festgelegt): Die Schüler sehen das Objekt **anstelle** des
  Würfels. Das Objekt ist undurchsichtig und etwas größer als der Würfel (ca. 1,1–1,3 Kanten),
  sodass es ihn umhüllt und verdeckt – ohne Zusatzrechnung, genauso flüssig wie ein Objekt
  auf dem Würfel. Schmale Objekte bekommen einen Sockel (siehe unten).
- `sockel`: "podest" (Stein), "erde" (Erdscholle mit Gras) oder "holz" (Holzkiste). Der Sockel
  ist ein Block von 1,12 Kanten, der den Würfel umschließt; das Objekt steht auf seiner Oberseite.
- `punkt` ist in Modellkoordinaten nach dem Einpassen auf `groesse` angegeben (−0,5 … 0,5
  pro Achse bezogen auf die Objektgröße).
- `schritte[].animation` ist der Name eines Animations-Clips aus der `.glb` **oder** einer
  Funktion, die `bauen.js` bereitstellt. Fehlt `schritte`, wird die Schritt-Steuerung
  ausgeblendet. Fehlt `beschriftungen`, wird der Beschriftungs-Knopf ausgeblendet.
- `bauen.js` exportiert `export default function bauen(THREE) { return { gruppe, animationen } }`.
- Antippen: Ein Tipp auf das Objekt trifft per Raycast den nächstgelegenen Beschriftungs-
  punkt (oder das Etikett) und öffnet dessen Infokarte.

Ein neues Objekt braucht nur einen neuen Ordner und einen Eintrag in `liste.json`. Die App
selbst wird dafür nicht geändert.

### Verworfen: Tarnkappe

Versucht wurde, den Würfel mit einer „Tarnkappe“ (Kasten über dem Würfel, gefüllt mit dem
unscharfen Kamerabild außerhalb seines Umrisses) unsichtbar zu machen. Auf dem Schul-iPad lief
das deutlich schlechter als ohne. Die Tarnkappe bleibt nur zum Vergleich über `?tarnkappe=1`
erhalten und ist sonst aus.

### Studio-Ansicht

Zweiter Modus, in der AR-Ansicht per Knopf umschaltbar: Das Kamerabild wird ausgeblendet
(Video unsichtbar, läuft aber für die Erkennung weiter), dahinter ein ruhiger Hintergrund.
Das Objekt steht fest in der Bildmitte und übernimmt nur die **Drehung** des Würfels; der Würfel
dient als Drehgriff. Kein echtes AR, dafür garantiert ohne sichtbaren Würfel und ohne Wackeln
durch die Handposition.

## Bedienung (Schüler)

1. Link oder QR-Code öffnen → Startbildschirm mit Objekttitel, Fach und Knopf
   **„AR starten“** (ein Tippen ist für die Kamerafreigabe in Safari nötig).
2. Kamerabild im Vollbild, Hinweis „Halte den Würfel ins Bild“.
3. Würfel erkannt → Objekt erscheint anstelle des Würfels und folgt ihm.
4. Leiste unten: **Beschriftungen** ein/aus · **Schritte** ◀ ▶ / ▶ Abspielen · **Studio/Kamera** · **3D-Ansicht**.
5. Teil antippen → Infokarte. Würfel verloren → Objekt blendet aus, Hinweis erscheint wieder.

Bedienelemente groß genug für Finger (mind. 44 × 44 pt), gut lesbar über dem Kamerabild
(halbtransparente dunkle Leiste).

## Druckvorlage

- A4 quer, Würfelnetz in Kreuzform, 6 cm Kante, Marker 0–5 auf den Seiten, Klebelaschen,
  Schnitt- und Falzlinien, kleiner Titel am Rand.
- Hinweis auf der Vorlage: „In Originalgröße (100 %) drucken · mattes Papier, am besten
  Karton“. Ein 5-cm-Kontrollmaß zum Nachmessen.
- Zweite Seite: die 6 Marker einzeln (je 6 × 6 cm mit Rand) zum Aufkleben auf einen fertigen 6-cm-
  Holzwürfel. Anordnung wie im Kreuz, damit klar ist, welche Seite wohin gehört.
- Die Vorlage wird im Browser erzeugt (SVG) und über den Druckdialog gedruckt.

## Galerie / Lehrerbereich (`index.html`)

- Eine Kachel pro Objekt: Vorschaubild, Titel, Fach, Knopf „Link kopieren“, QR-Code.
- Knopf „QR-Codes drucken“ (alle oder einzelne Objekte, mit Titel unter dem Code).
- Link zur Würfel-Druckvorlage.
- QR-Codes werden im Browser erzeugt (kleine QR-Bibliothek in `lib/`).
- Die Galerie kann per Jamf als Web-Clip verteilt werden.

## Leistung (ältere iPads)

- Erkennung auf verkleinertem Bild (ca. 480 px Breite), nicht auf dem vollen Video.
- Erkennung höchstens ca. 30-mal pro Sekunde, Darstellung so oft wie möglich.
- Render-Auflösung begrenzt (`devicePixelRatio` max. 1,5).
- Keine großen Texturen pro Bild hochladen (siehe Tarnkappe).
- Modelle: Richtwert unter 50.000 Dreiecke und unter 5 MB pro `.glb`.
- Bei dauerhaft unter 20 Bildern pro Sekunde schaltet die App automatisch auf niedrigere
  Qualität (keine Schatten, geringere Auflösung).

## Fehlerfälle

| Fall | Verhalten |
|---|---|
| Kamera verweigert | Erklärung, wie man die Kamera in Safari erlaubt, und Knopf zur 3D-Ansicht. |
| Keine Kamera / kein HTTPS / alter Browser | Freundliche Meldung statt leerer Seite, Knopf zur 3D-Ansicht. |
| Würfel länger als 10 s nicht erkannt | Tipps: mehr Licht, 20–50 cm Abstand, matt gedruckt, Würfel ganz im Bild. |
| Unbekanntes Objekt in der Adresse | Hinweis und Link zur Galerie. |
| Modell lädt nicht | Hinweis mit Objektname, Knopf „Neu laden“. |

## Meilensteine

1. **Technik-Test:** `kamera.js`, `erkennung.js`, `wuerfel-geometrie.js`,
   `wuerfel-tracker.js`, `glaettung.js`, `buehne.js`, einfache `ar.html` mit Testobjekt
   (Achsenkreuz + kleines Häuschen, im Code gebaut), Prüfmodus, Druckvorlage, Veröffentlichung
   auf GitHub Pages. **Abnahme:** Stephan testet auf einem älteren und einem neueren iPad,
   ob das Testobjekt stabil auf dem Würfel sitzt und flüssig läuft.
2. **Objekt-System:** Objekt-Format, `objekt-lader.js`, Beschriftungen, Infokarten,
   Schritte, Ersatzansicht, Fehlerfälle, erstes echtes Unterrichtsobjekt (Thema wird dann
   festgelegt).
3. **Lehrerbereich:** Galerie, QR-Codes, Feinschliff.

Jeder Meilenstein bekommt einen eigenen Umsetzungsplan.

## Tests

- **Automatisch (`node --test`):** Würfel-Geometrie (jede Seite ergibt aus ihrer Marker-Lage
  dieselbe Würfel-Lage), Tracker (Mittelung mehrerer Seiten, Überbrückung, „verloren“ nach
  300 ms), Glättung (beruhigt Rauschen, folgt Sprüngen).
- **Im Browser (Claude):** Seiten laden ohne Konsolenfehler, Druckvorlage hat die richtigen
  Maße, Objekt-Lader und 3D-Ansicht funktionieren mit einem Standbild/ohne Kamera.
- **Auf den iPads (Stephan):** echte Erkennung, Stabilität, Bilder pro Sekunde,
  Druckqualität des Würfels.
