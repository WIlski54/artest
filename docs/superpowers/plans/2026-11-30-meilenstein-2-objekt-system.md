# AR-Würfel Meilenstein 2 (Objekt-System, Schädel) – Umsetzungsplan

> Wird direkt in dieser Sitzung umgesetzt (superpowers:executing-plans). Kompakter als Plan 1:
> Schnittstellen und Tests sind hier festgelegt, der Code entsteht in den Aufgaben.

**Goal:** Ein anatomisch korrekter Schädel (BodyParts3D) steht auf einem Podest anstelle des Würfels,
mit Etiketten, Infokarten beim Antippen und drei Schritten (Hirn-/Gesichtsschädel, Knochen
auseinander, Unterkiefer öffnen).

**Architecture:** Blender-Skript erzeugt `modell.glb` + `anker.json`; `objekt.json` enthält Texte
und Schritte. Reine Logik (`objekt-daten.js`, `schritt-zustand.js`) ist mit `node --test` getestet;
Three.js-Teile (`objekt-lader.js`, `etiketten.js`, `schritte.js`) werden im Browser mit
`tests/sim-kamera.js` geprüft, die Leistung auf dem Schul-iPad.

Spezifikation: `docs/superpowers/specs/2026-11-30-ar-wuerfel-design.md`, Abschnitt „Objekt-Format (Meilenstein 2)“.

## Aufgaben

1. **Blender-Export** – `tools/blender/schaedel_export.py` (läuft in Blender über die
   MCP-Verbindung, liest die vorbereitete Sammlung „Schaedel“ aus
   `quellen/bodyparts3d/schaedel_aufbereitung.blend`):
   - Kopie der Meshes, Vereinfachung anwenden, mm → cm, Unterkante auf 0, mittig in x/y.
   - Ankerpunkte: je Mesh ein von außen sichtbarer Oberflächenpunkt (Strahltest gegen alle
     anderen Meshes entlang der Normalen); Punkte `augenhoehle`, `gehoergang`,
     `hinterhauptsloch` über „tiefste Öffnung“-Suche; Zahnpunkte aus den Einzelzahn-OBJ;
     `bereich_hirn`, `bereich_gesicht`; Achse `kiefergelenk` aus den Gelenkköpfchen.
   - Export `objekte/schaedel/modell.glb` (y oben) und `objekte/schaedel/anker.json`
     (Blender (x,y,z) → glTF (x,z,−y)).
   - Prüfung: Vorschau-Render mit kleinen Kugeln an allen Ankerpunkten.
2. **GLTFLoader einbinden** – `lib/three/addons/loaders/GLTFLoader.js`,
   `lib/three/addons/utils/BufferGeometryUtils.js` (three 0.170.0), Import-Map `three/addons/`.
3. **`js/objekt-daten.js` (TDD)** – `bereiteObjektVor(objekt, anker)` →
   `{ titel, quelle, groesse, sockel, teile, netzZuTeil, etiketten, schritte }`.
   Tests: Standardwerte; `netzZuTeil` deckt alle Netze ab; Etiketten nur für Ids mit Anker;
   unbekannte Gruppe/Achse in Schritten → verständlicher Fehler; `skalierung(laenge, groesse, kante)`.
4. **`js/schritt-zustand.js` (TDD)** – `zustandFuer(schritt)` →
   `{ farben: {gruppe: [r,g,b]} | null, explosion: Zahl, drehungen: {netz: {achse, winkel}} }`;
   `mische(a, b, t)` (Farben, Explosion, Winkel linear; t mit Ease). Tests für Überblick,
   Färben, Explosion, Drehen und Mischen bei t = 0, 0,5, 1.
5. **`js/objekt-lader.js`** – lädt JSONs + GLB, klont Materialien je Mesh, setzt Podest und
   Skalierung, legt Etiketten-Anker als Kind-Objekte der Meshes an, berechnet Explosionsrichtungen
   und Anhebung.
6. **`js/etiketten.js`** – HTML-Etiketten: Projektion, Rückseiten-Test über Normale,
   Verdeckungstest reihum (ein Strahl pro Bild), Klick → Infokarte.
7. **`js/schritte.js`** – wendet gemischten Zustand auf die Szene an (Farben, Versatz, Drehung
   um Achse); Animation über `tick(dt)`.
8. **Oberfläche** – `ar.html`/`css/ar.css`/`js/ar.js`: Leiste (Beschriftungen, ◀ Schritt ▶,
   Studio, Info), Infokarte, Quellenhinweis im Startbildschirm, Antippen per Strahl.
9. **Inhalte** – `objekte/schaedel/objekt.json` mit Texten für Jg. 9/10, `objekte/liste.json`,
   Link auf der Startseite.
10. **Prüfen** – Node-Tests, Browser-Simulation (Etiketten, Antippen, alle Schritte, Studio),
    Commit, Push, Pages; danach iPad-Test durch Stephan.
