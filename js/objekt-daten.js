// Prüft objekt.json + anker.json und bereitet sie für die App auf (ohne Three.js, mit node getestet).

function fehler(text) {
  return new Error(`objekt.json: ${text}`);
}

function pruefeSchritt(s, i, gruppen, anker, netzZuTeil) {
  const name = `Schritt ${i + 1} („${s.titel || '?'}“)`;
  if (!s.titel) throw fehler(`${name}: „titel“ fehlt`);
  for (const g of Object.keys(s.faerben || {})) {
    if (!gruppen[g]) throw fehler(`${name}: unbekannte Gruppe „${g}“`);
  }
  for (const b of s.bereiche || []) {
    if (!anker.punkte?.[b.punkt]) throw fehler(`${name}: Punkt „${b.punkt}“ fehlt in anker.json`);
  }
  if (s.drehen) {
    if (!anker.achsen?.[s.drehen.achse]) throw fehler(`${name}: Achse „${s.drehen.achse}“ fehlt in anker.json`);
    for (const n of s.drehen.netze || []) {
      if (!(n in netzZuTeil)) throw fehler(`${name}: Netz „${n}“ gehört zu keinem Teil`);
    }
  }
  if (s.explosion != null && !(s.explosion >= 0)) throw fehler(`${name}: „explosion“ muss eine Zahl ≥ 0 sein`);
  return s;
}

export function bereiteObjektVor(objekt, anker = { punkte: {}, achsen: {} }) {
  if (!objekt || !objekt.titel) throw fehler('„titel“ fehlt');
  const gruppen = objekt.gruppen || {};

  const teile = (objekt.teile || []).map((t) => {
    if (t.gruppe && !gruppen[t.gruppe]) throw fehler(`Teil „${t.id}“: unbekannte Gruppe „${t.gruppe}“`);
    return { ...t, art: 'teil', netze: t.netze?.length ? t.netze : [t.id] };
  });
  const netzZuTeil = {};
  for (const t of teile) {
    for (const n of t.netze) {
      if (netzZuTeil[n]) throw fehler(`Netz „${n}“ gehört zu zwei Teilen („${netzZuTeil[n]}“ und „${t.id}“)`);
      netzZuTeil[n] = t.id;
    }
  }
  const punkte = (objekt.punkte || []).map((p) => ({ ...p, art: 'punkt' }));

  const etiketten = [];
  const etikett = (id, bezug, text) => {
    const a = anker.punkte?.[id];
    if (a) etiketten.push({ id, bezug, text, netz: a.netz, position: a.position, normale: a.normale });
  };
  for (const t of teile) for (const n of t.netze) etikett(n, t.id, t.name);
  for (const p of punkte) etikett(p.id, p.id, p.name);

  const schritte = (objekt.schritte?.length ? objekt.schritte : [{ titel: 'Überblick' }])
    .map((s, i) => pruefeSchritt(s, i, gruppen, anker, netzZuTeil));

  return {
    titel: objekt.titel,
    fach: objekt.fach || '',
    stufe: objekt.stufe || '',
    beschreibung: objekt.beschreibung || '',
    quelle: objekt.quelle || null,
    modell: objekt.modell || 'modell.glb',
    groesse: objekt.groesse ?? 1.2,
    sockel: objekt.sockel ?? null,
    gruppen,
    teile,
    punkte,
    eintraege: Object.fromEntries([...teile, ...punkte].map((e) => [e.id, e])),
    netzZuTeil,
    etiketten,
    schritte,
    ankerPunkte: anker.punkte || {},
    achsen: anker.achsen || {},
  };
}

// Faktor, mit dem das Modell skaliert wird, damit seine Länge groesse × Würfelkante beträgt.
export function skalierung(laengeModell, groesse, kante) {
  return (groesse * kante) / laengeModell;
}
