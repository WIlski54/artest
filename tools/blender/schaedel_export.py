# Exportiert den Schädel für den AR-Würfel: objekte/schaedel/modell.glb und anker.json.
#
# Voraussetzung: In Blender ist quellen/bodyparts3d/schaedel_aufbereitung.blend geöffnet
# (Sammlung „Schaedel“ mit 24 Meshes, Namen = Teil-Ids, Modifier „Vereinfachen“).
# Ausführen: im Blender-Textfenster oder per exec(open(<diese Datei>).read()).
#
# Koordinaten: BodyParts3D liefert mm, z oben, vorne = −y. Export: cm, Unterkante 0, mittig in x/y;
# glTF ist y oben (Blender (x, y, z) → glTF (x, z, −y)), vorne zeigt damit nach +z.

import bpy, json, os, statistics
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

REPO = r"D:\KI Projekte\Augmented Reality Ideen\artest"
ZAHN_OBJ = r"D:\KI Projekte\Augmented Reality Ideen\quellen\bodyparts3d\v3\schaedel_obj"
ZIEL = os.path.join(REPO, "objekte", "schaedel")
QUELL_SAMMLUNG = "Schaedel"
EXPORT_SAMMLUNG = "Schaedel_Export"
ZAEHNE = {  # Beschriftungspunkt → Einzelzahn (rechte Seite, Oberkiefer)
    "schneidezahn": "FMA55681", "eckzahn": "FMA55798",
    "vorbackenzahn": "FMA55689", "mahlzahn": "FMA55698",
}


def zu_gltf(v):
    return [round(v.x, 3), round(v.z, 3), round(-v.y, 3)]


def export_kopien():
    quelle = bpy.data.collections[QUELL_SAMMLUNG]
    alt = bpy.data.collections.get(EXPORT_SAMMLUNG)
    if alt:
        for o in list(alt.objects):
            me = o.data
            bpy.data.objects.remove(o, do_unlink=True)
            if me.users == 0:
                bpy.data.meshes.remove(me)
        bpy.data.collections.remove(alt)
    ziel = bpy.data.collections.new(EXPORT_SAMMLUNG)
    dg = bpy.context.evaluated_depsgraph_get()
    kopien = {}
    for o in quelle.objects:
        teil_id = o.name.removesuffix("_quelle")
        if o.name != teil_id + "_quelle":
            o.name = teil_id + "_quelle"  # Name freimachen: die Exportkopie trägt die Teil-Id
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=False)
        me.transform(o.matrix_world)
        k = bpy.data.objects.new(teil_id, me)
        ziel.objects.link(k)
        kopien[teil_id] = k
    # Nullpunkt: Mitte in x/y, Unterkante z = 0; mm → cm
    alle = [v.co for k in kopien.values() for v in k.data.vertices]
    mn = Vector((min(p.x for p in alle), min(p.y for p in alle), min(p.z for p in alle)))
    mx = Vector((max(p.x for p in alle), max(p.y for p in alle), max(p.z for p in alle)))
    versatz = Vector(((mn.x + mx.x) / 2, (mn.y + mx.y) / 2, mn.z))
    trafo = Matrix.Scale(0.1, 4) @ Matrix.Translation(-versatz)
    for k in kopien.values():
        k.data.transform(trafo)
        k.data.update()
    return ziel, kopien, trafo


class Strahlen:
    def __init__(self, kopien):
        self.baeume = {
            n: BVHTree.FromPolygons([v.co for v in k.data.vertices], [tuple(p.vertices) for p in k.data.polygons])
            for n, k in kopien.items()
        }

    def treffer(self, start, richtung, weite=100.0):
        bester = None
        for n, b in self.baeume.items():
            pos, normale, _, abstand = b.ray_cast(start, richtung, weite)
            if pos is not None and (bester is None or abstand < bester[2]):
                bester = (pos, n, abstand, normale)
        return bester


def mitte(k):
    vs = [v.co for v in k.data.vertices]
    return sum(vs, Vector()) / len(vs)


def netz_anker(k, strahlen, schaedel_mitte, richtung=None):
    """Von außen sichtbarer Oberflächenpunkt: möglichst weit in Blickrichtung, entlang der Normalen frei."""
    d = (richtung or (mitte(k) - schaedel_mitte)).normalized()
    kandidaten = sorted(k.data.vertices, key=lambda v: -(v.co - schaedel_mitte).dot(d))
    for v in kandidaten[:3000]:
        n = v.normal.normalized()
        if n.dot(d) < 0.2:
            continue
        if strahlen.treffer(v.co + n * 0.05, n) is None:
            return v.co.copy(), n
    v = kandidaten[0]
    return v.co.copy(), v.normal.normalized()


def oeffnung(strahlen, richtung, bereich_a, bereich_b, achsen, ebene, schritt=0.15, anteil=0.7):
    """Öffnung (Augenhöhle, Gehörgang, Hinterhauptsloch) finden: Strahlen entlang richtung über ein Raster;
    die Öffnung ist der Schwerpunkt der tiefen Treffer. Strahlen ohne Treffer zählen als 0 (außerhalb).
    Der Anker liegt in der Öffnungsebene (mittlere Tiefe eines Rings um die Öffnung)."""
    import math
    richtung = richtung.normalized()

    def start(a, b):
        p = Vector((0, 0, 0))
        p[achsen[0]], p[achsen[1]], p[achsen[2]] = a, b, ebene
        return p

    raster = []
    a = bereich_a[0]
    while a <= bereich_a[1]:
        b = bereich_b[0]
        while b <= bereich_b[1]:
            t = strahlen.treffer(start(a, b), richtung)
            raster.append((a, b, t[2] if t else 0.0))
            b += schritt
        a += schritt
    treffer = [r[2] for r in raster if r[2] > 0]
    mint, maxt = min(treffer), max(treffer)
    tief = [r for r in raster if r[2] >= mint + anteil * (maxt - mint)]  # anteil: wie tief „tief“ ist
    ca = sum(r[0] for r in tief) / len(tief)
    cb = sum(r[1] for r in tief) / len(tief)
    radius = math.sqrt(len(tief) * schritt * schritt / math.pi) * 1.4 + schritt
    ring, traeger = [], []
    for i in range(24):
        w = 2 * math.pi * i / 24
        t = strahlen.treffer(start(ca + radius * math.cos(w), cb + radius * math.sin(w)), richtung)
        if t:
            ring.append(t[2]); traeger.append(t[1])
    tiefe = statistics.median(ring)
    netz = max(set(traeger), key=traeger.count)
    return start(ca, cb) + richtung * tiefe, -richtung, netz


def lies_obj_punkte(fma, trafo):
    pfad = os.path.join(ZAHN_OBJ, fma + ".obj")
    pts = []
    with open(pfad, encoding="latin-1") as f:
        for z in f:
            if z.startswith("v "):
                x, y, zz = map(float, z.split()[1:4])
                pts.append(trafo @ Vector((x, y, zz)))
    return pts


def main():
    ziel, kopien, trafo = export_kopien()
    strahlen = Strahlen(kopien)
    alle = [v.co for k in kopien.values() for v in k.data.vertices]
    mn = Vector((min(p.x for p in alle), min(p.y for p in alle), min(p.z for p in alle)))
    mx = Vector((max(p.x for p in alle), max(p.y for p in alle), max(p.z for p in alle)))
    schaedel_mitte = (mn + mx) / 2
    punkte = {}

    def setze(pid, netz, pos, normale):
        punkte[pid] = {"netz": netz, "position": zu_gltf(pos), "normale": zu_gltf(normale.normalized())}

    # 1. Ein Anker je Mesh
    for n, k in kopien.items():
        pos, nor = netz_anker(k, strahlen, schaedel_mitte)
        setze(n, n, pos, nor)

    # 2. Öffnungen (rechte Seite = Seite von jochbein_r)
    rechts = 1 if mitte(kopien["jochbein_r"]).x > 0 else -1
    joch, nase, stirn = mitte(kopien["jochbein_r"]), mitte(kopien["nasenbein_r"]), kopien["stirnbein"]
    x_innen = nase.x + rechts * 0.8                      # Nasenhöhle ausschließen
    x_lo, x_hi = sorted((x_innen, joch.x + rechts * 0.5))
    stirn_unten = min(v.co.z for v in stirn.data.vertices if x_lo < v.co.x < x_hi)
    pos, nor, netz = oeffnung(strahlen, Vector((0, 1, 0)), (x_lo, x_hi), (joch.z - 1.0, stirn_unten + 1.5),
                              (0, 2, 1), mn.y - 2, anteil=0.45)
    setze("augenhoehle", netz, pos, nor)

    uk = [v.co for v in kopien["unterkiefer"].data.vertices]
    y0, y1 = min(p.y for p in uk), max(p.y for p in uk)
    hinten = [p for p in uk if p.y > y0 + 0.75 * (y1 - y0)]
    kopf_r = max((p for p in hinten if p.x * rechts > 0), key=lambda p: p.z) - Vector((0, 0, 0.4))
    kopf_l = max((p for p in hinten if p.x * rechts < 0), key=lambda p: p.z) - Vector((0, 0, 0.4))
    # Gehörgang: direkt hinter dem Gelenkköpfchen (vorne = −y, hinten = +y), etwa auf gleicher Höhe
    pos, nor, netz = oeffnung(strahlen, Vector((-rechts, 0, 0)), (kopf_r.y + 0.3, kopf_r.y + 2.8),
                              (kopf_r.z - 1.5, kopf_r.z + 1.5), (1, 2, 0), (mx.x + 2) if rechts > 0 else (mn.x - 2))
    setze("gehoergang", netz, pos, nor)

    # Hinterhauptsloch: auf der Mittellinie, von unten
    hv = [v.co for v in kopien["hinterhauptsbein"].data.vertices]
    pos, nor, netz = oeffnung(strahlen, Vector((0, 0, 1)), (-1.2, 1.2), (min(p.y for p in hv), max(p.y for p in hv)),
                              (0, 1, 2), mn.z - 2)
    setze("hinterhauptsloch", "hinterhauptsbein", pos, nor)

    # 3. Zähne: äußerster Punkt des Einzelzahns, von der Zahnbogenmitte aus gesehen
    alle_oben = [v.co for v in kopien["zaehne_oben"].data.vertices]
    bogen = sum(alle_oben, Vector()) / len(alle_oben)
    for pid, fma in ZAEHNE.items():
        pts = lies_obj_punkte(fma, trafo)
        zm = sum(pts, Vector()) / len(pts)
        d = Vector((zm.x - bogen.x, zm.y - bogen.y, 0)).normalized()
        p = max(pts, key=lambda q: (q - zm).dot(d))
        setze(pid, "zaehne_oben", p, d)

    # 4. Bereiche für den Schritt „Hirn- und Gesichtsschädel“
    pos, nor = netz_anker(kopien["stirnbein"], strahlen, schaedel_mitte, Vector((0, -0.6, 1)))
    setze("bereich_hirn", "stirnbein", pos, nor)
    pos, nor = netz_anker(kopien["oberkiefer_r"], strahlen, schaedel_mitte, Vector((rechts * 0.6, -1, -0.2)))
    setze("bereich_gesicht", "oberkiefer_r", pos, nor)

    # 5. Kiefergelenk: höchste Punkte im hinteren Viertel des Unterkiefers (oben berechnet)
    # Achse von rechts nach links (+x in glTF): positiver Winkel öffnet den Mund (Kinn nach unten)
    achsen = {"kiefergelenk": [zu_gltf(kopf_r), zu_gltf(kopf_l)]}

    os.makedirs(ZIEL, exist_ok=True)
    groesse = mx - mn
    with open(os.path.join(ZIEL, "anker.json"), "w", encoding="utf-8") as f:
        json.dump({"erzeugt_von": "tools/blender/schaedel_export.py",
                   "masse_cm": [round(groesse.x, 2), round(groesse.z, 2), round(groesse.y, 2)],
                   "punkte": punkte, "achsen": achsen}, f, ensure_ascii=False, indent=1)

    # 6. GLB-Export nur der Exportkopien: Originale kurz aus allen Szenen nehmen, nur Kopien auswählen
    quelle = bpy.data.collections[QUELL_SAMMLUNG]
    szenen_mit_quelle = [s for s in bpy.data.scenes if quelle.name in s.collection.children]
    for s in szenen_mit_quelle:
        s.collection.children.unlink(quelle)
    szene = bpy.context.scene
    szene.collection.children.link(ziel)
    for o in szene.objects:
        o.select_set(o.name in kopien and o.users_collection[0] == ziel)
    try:
        bpy.ops.export_scene.gltf(filepath=os.path.join(ZIEL, "modell.glb"), export_format='GLB',
                                  use_selection=True, export_yup=True, export_apply=False,
                                  export_materials='EXPORT', export_cameras=False, export_lights=False,
                                  export_texcoords=False)
    finally:
        szene.collection.children.unlink(ziel)
        for s in szenen_mit_quelle:
            s.collection.children.link(quelle)
    dreiecke = sum(len(p.vertices) - 2 for k in kopien.values() for p in k.data.polygons)
    return {"teile": len(kopien), "dreiecke": dreiecke, "punkte": len(punkte),
            "groesse_cm": [round(c, 1) for c in groesse], "rechts_ist_x": rechts}


ergebnis = main()
