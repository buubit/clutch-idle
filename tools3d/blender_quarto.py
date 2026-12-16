# Móveis do quarto (fichas A.1 a A.5 do DESIGN-QUARTO.md, imagens em arte/3d/ref/A.*.jpg).
# Roda em segundo plano:  blender.exe -b --factory-startup -P tools3d/blender_quarto.py
# Saída: arte/3d/<nome>.glb, arte/3d/fonte/quarto.blend, fotos em arte/3d/prev/.
# Tudo em TAMANHO FINAL (metros, já 1,2x as fichas) e já virado como fica no jogo:
# escrevo em coordenadas do jogo (x, y pra cima, z pra frente) e g() converte pro Blender (Z pra cima).
# O jogo carrega com escala 1, direto dentro do grupo de cada móvel.
import bpy, bmesh, math, json
from mathutils import Vector, Matrix

exec(open(r"F:\padrao\anime-td\tools\blender_blocky_lib.py", encoding="utf-8").read())
BASE = r"F:\padrao\manager-idle\arte\3d"

for o in list(bpy.data.objects):
    bpy.data.objects.remove(o, do_unlink=True)
SC = bpy.context.scene
RAIZES = {}

def raiz(nome):
    global ROOT
    ROOT = bpy.data.objects.new(nome + "_Raiz", None)
    SC.collection.objects.link(ROOT)
    RAIZES[nome] = ROOT
    return ROOT

def lin(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)

# cores tiradas das imagens aprovadas
mat("Madeira", "Q_Madeira", lin("c99560"))
mat("MadeiraEsc", "Q_MadeiraEsc", lin("a87443"))
mat("MadeiraFundo", "Q_MadeiraFundo", lin("8f6038"))
mat("Branco", "Q_Branco", lin("eeeef2"))
mat("Lencol", "Q_Lencol", lin("f4f4f7"))
mat("Coberta", "Q_Coberta", lin("8e8e96"))
mat("CobertaClara", "Q_CobertaClara", lin("a9a9b0"))
mat("Roxo", "Q_Roxo", lin("8b55d6"))
mat("RoxoClaro", "Q_RoxoClaro", lin("a87ee6"))
mat("RoxoEsc", "Q_RoxoEsc", lin("6c3fb5"))
mat("Verde", "Q_Verde", lin("5fcf8a"))
mat("VerdeFolha", "Q_VerdeFolha", lin("4caf50"))
mat("Teal", "Q_Teal", lin("3fa59a"))
mat("Cinza", "Q_Cinza", lin("9a9aa2"))
mat("Salvia", "Q_Salvia", lin("8fa59a"))
mat("Latao", "Q_Latao", lin("c9a35a"))
mat("Metal", "Q_Metal", lin("6b6b75"))
mat("Corda", "Q_Corda", lin("5a4632"))
mat("MolduraJan", "Q_MolduraJan", lin("f2f2f4"))
mat("Vidro", "Janela_Vidro", lin("a8d4ff"))      # o jogo troca este pelo vidro de dia/noite
mat("Preto", "Q_Preto", lin("1a1a20"))
for k in ("Latao", "Metal"):
    bs = next(n for n in M[k].node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bs.inputs["Metallic"].default_value = 0.8; bs.inputs["Roughness"].default_value = 0.35

def g(x, y, z):            # jogo -> Blender
    return (x, -z, y)
def gs(w, h, d):           # largura x, altura y, fundo z (jogo) -> tamanho no Blender
    return (w, d, h)
def gr(rx=0, ry=0, rz=0):  # giro em um eixo do jogo -> Blender
    return (rx, -rz, ry)

P = []
def b(nome, c, s, m, bevel=0.0, rot=(0, 0, 0), top=(1.0, 1.0)):
    o = box(nome, g(*c), gs(*s), m, bevel=bevel, rot=gr(*rot), top=top); P.append(o); return o

def mole(nome, c, s, m, bevel=0.03, rot=(0, 0, 0)):
    """Caixa fofa (colchão, travesseiro, roupa): chanfro redondo e sombra lisa."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    sz = gs(*s)
    for v in bm.verts:
        v.co.x *= sz[0]; v.co.y *= sz[1]; v.co.z *= sz[2]
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=3, affect='EDGES', profile=0.5, clamp_overlap=True)
    o = _make(nome, bm, m, g(*c), gr(*rot))
    for p in o.data.polygons: p.use_smooth = True
    P.append(o); return o

def junta(nome, objs):
    """Junta as peças num objeto só (mantém materiais e a sombra lisa das peças fofas)."""
    bpy.context.view_layer.update()
    mats, bm, tmp = [], bmesh.new(), bpy.data.meshes.new("tmp")
    for o in objs:
        m = o.data.materials[0]
        if m not in mats: mats.append(m)
        b2 = bmesh.new(); b2.from_mesh(o.data); b2.transform(o.matrix_world)
        for f in b2.faces: f.material_index = mats.index(m)
        b2.to_mesh(tmp); b2.free(); bm.from_mesh(tmp)
    me = bpy.data.meshes.new(nome); bm.to_mesh(me); bm.free()
    for m in mats: me.materials.append(m)
    ob = bpy.data.objects.new(nome, me); ob.parent = ROOT
    SC.collection.objects.link(ob)
    for o in objs: bpy.data.objects.remove(o, do_unlink=True)
    bpy.data.meshes.remove(tmp)
    return ob

# ---------------- A.1 Cama (1,0 x 2,3; cabeceira em z = -1,13; lado do quarto = +x) ----------------
raiz("Cama"); P = []
for sx in (-1, 1):
    for sz in (-1, 1):
        b("Pe", (0.42 * sx, 0.09, 0.98 * sz), (0.07, 0.2, 0.07), "MadeiraEsc", 0.01, rot=(-10 * sz, 0, 10 * sx))
for sx in (-1, 1):
    b("Lateral", (0.48 * sx, 0.25, 0.02), (0.06, 0.16, 2.2), "Madeira", 0.015)
b("Pe da cama", (0, 0.25, 1.1), (1.02, 0.16, 0.06), "Madeira", 0.015)
b("Estrado", (0, 0.31, 0.02), (0.92, 0.04, 2.16), "MadeiraEsc")
b("Cabeceira", (0, 0.55, -1.13), (1.06, 0.8, 0.07), "Madeira", 0.02)
b("CabeceiraPainel", (0, 0.6, -1.09), (0.84, 0.48, 0.02), "MadeiraEsc", 0.006)
mole("Colchao", (0, 0.43, 0.0), (0.94, 0.2, 2.14), "Lencol", 0.05)
mole("Travesseiro", (0, 0.585, -0.82), (0.62, 0.12, 0.36), "Branco", 0.05)
b("TravFaixa", (0, 0.585, -0.635), (0.56, 0.02, 0.012), "Roxo")
mole("Coberta", (0.02, 0.555, 0.42), (0.98, 0.07, 1.3), "Coberta", 0.025, rot=(0, 0, 2))
mole("CobertaDobra", (0.02, 0.6, -0.2), (0.98, 0.05, 0.16), "CobertaClara", 0.02)
mole("CobertaCai", (0.52, 0.42, 0.5), (0.05, 0.26, 1.05), "Coberta", 0.02, rot=(0, 0, 6))
for z, m in ((0.9, "Roxo"), (0.97, "Verde")):
    b("Faixa", (0.02, 0.593, z), (0.99, 0.008, 0.04), m)
    b("FaixaLado", (0.548, 0.42, z), (0.008, 0.26, 0.04), m, rot=(0, 0, 6))
for x, z, a in ((0.7, 0.55, 18), (0.9, 0.78, -14)):     # tênis no chão
    ra = math.radians(a)
    b("Sola", (x, 0.015, z), (0.13, 0.035, 0.32), "Branco", 0.008, rot=(0, a, 0))
    mole("Tenis", (x, 0.07, z + 0.01), (0.12, 0.08, 0.24), "Cinza", 0.025, rot=(0, a, 0))
    b("Listra", (x + 0.051 * math.cos(ra), 0.055, z - 0.051 * math.sin(ra)), (0.006, 0.02, 0.14), "Roxo", rot=(0, a, 0))
    b("Cadarco", (x, 0.098, z), (0.05, 0.008, 0.08), "Verde", rot=(0, a, 0))
junta("Cama", P)

# ---------------- A.2 Estante (frente aberta = +x, encostada na parede em x = -0,2; 1,1 de largura em z) ----------------
raiz("Estante"); P = []
for sz in (-1, 1):
    b("Lado", (0, 0.65, 0.525 * sz), (0.4, 1.3, 0.05), "Madeira", 0.012)
b("Topo", (0.015, 1.305, 0), (0.44, 0.05, 1.16), "Madeira", 0.015)
b("Base", (0.0, 0.04, 0), (0.4, 0.08, 1.06), "MadeiraEsc", 0.008)
b("Fundo", (-0.19, 0.66, 0), (0.02, 1.24, 1.02), "MadeiraFundo")
for y in (0.45, 0.88):
    b("Prateleira", (0.01, y, 0), (0.38, 0.035, 1.02), "Madeira", 0.008)
# livros deitados e em pé embaixo (espaço de 0,08 a 0,43)
for i, m in enumerate(("Roxo", "Teal", "Verde", "RoxoClaro")):
    b("LivroDeitado", (0.02, 0.1 + i * 0.035, -0.3 + (i % 2) * 0.01), (0.24, 0.034, 0.3 - i * 0.02), m, 0.004)
for i, (m, h) in enumerate((("RoxoEsc", 0.3), ("Verde", 0.27), ("Teal", 0.31), ("Roxo", 0.26), ("Branco", 0.28))):
    b("Livro", (0.03, 0.08 + h / 2, 0.12 + i * 0.045), (0.22, h, 0.04), m, 0.004)
# meio (troféus do jogo ficam em z -0,3 / 0 / 0,3): livros na ponta
for i, (m, h) in enumerate((("Roxo", 0.3), ("Teal", 0.28), ("Verde", 0.32))):
    b("Livro", (0.03, 0.47 + h / 2, -0.47 + i * 0.04), (0.22, h, 0.035), m, 0.004)
# de cima: livro inclinado na ponta direita
b("Livro", (0.03, 0.9 + 0.14, 0.45), (0.22, 0.28, 0.035), "RoxoClaro", 0.004, rot=(-12, 0, 0))
b("Livro", (0.03, 0.9 + 0.15, 0.405), (0.22, 0.3, 0.035), "Verde", 0.004)
# bonequinho verde em cima
mole("BonecoCorpo", (0.02, 1.4, 0.32), (0.13, 0.14, 0.11), "Verde", 0.04)
mole("BonecoCabeca", (0.02, 1.52, 0.32), (0.14, 0.11, 0.12), "Verde", 0.04)
for sz in (-1, 1):
    mole("BonecoOlho", (0.08, 1.56, 0.32 + 0.035 * sz), (0.03, 0.03, 0.03), "Branco", 0.012)
    b("BonecoPupila", (0.097, 1.56, 0.32 + 0.035 * sz), (0.006, 0.015, 0.015), "Preto")
junta("Estante", P)

# ---------------- A.3 Porta (na parede do fundo, olhando pra +z; chão em y = 0) ----------------
raiz("Porta"); P = []
for sx in (-1, 1):
    b("Batente", (0.49 * sx, 1.25, 0.0), (0.08, 2.5, 0.07), "Madeira", 0.01)
b("BatenteTopo", (0, 2.46, 0), (1.06, 0.09, 0.07), "Madeira", 0.01)
b("Folha", (0, 1.2, 0.035), (0.9, 2.4, 0.05), "Madeira", 0.008)
for y, h in ((1.72, 0.92), (0.62, 0.82)):
    b("Friso", (0, y, 0.063), (0.66, h, 0.008), "Salvia")
    b("Almofada", (0, y, 0.067), (0.6, h - 0.06, 0.012), "MadeiraEsc", 0.006)
b("Espelho", (0.34, 1.05, 0.065), (0.05, 0.16, 0.01), "Latao", 0.004)
mole("Macaneta", (0.34, 1.05, 0.1), (0.06, 0.06, 0.06), "Latao", 0.025)
for sx in (-1, 1):
    b("Dobradica", (-0.452, 1.2 + 0.8 * sx, 0.04), (0.02, 0.1, 0.03), "Metal")
b("Gancho", (-0.05, 2.04, 0.075), (0.03, 0.06, 0.04), "Metal", 0.006)
# moletom roxo pendurado
mole("Capuz", (-0.05, 1.96, 0.1), (0.2, 0.17, 0.08), "RoxoClaro", 0.035)
mole("Moletom", (-0.05, 1.67, 0.1), (0.36, 0.44, 0.07), "Roxo", 0.035)
for sx in (-1, 1):
    mole("Manga", (-0.05 + 0.2 * sx, 1.62, 0.095), (0.09, 0.42, 0.06), "Roxo", 0.03, rot=(0, 0, -6 * sx))
    b("Punho", (-0.05 + 0.215 * sx, 1.42, 0.095), (0.085, 0.05, 0.062), "Verde", 0.01, rot=(0, 0, -6 * sx))
    b("Cordao", (-0.05 + 0.04 * sx, 1.8, 0.137), (0.01, 0.12, 0.008), "Verde")
b("Barra", (-0.05, 1.47, 0.1), (0.36, 0.05, 0.072), "Verde", 0.01)
b("Bolso", (-0.05, 1.6, 0.137), (0.2, 0.1, 0.008), "RoxoEsc")
# plaquinha de madeira pendurada na maçaneta
for sx in (-1, 1):
    b("Corda", (0.34 + 0.07 * sx, 0.96, 0.1), (0.008, 0.16, 0.008), "Corda", rot=(0, 0, 25 * sx))
b("Placa", (0.34, 0.86, 0.1), (0.28, 0.13, 0.02), "MadeiraEsc", 0.008)
junta("Porta", P)

# ---------------- A.4 Janela (na parede do lado, olhando pra +x; centro em y = 0) ----------------
raiz("Janela"); P = []
b("MolduraTopo", (0.02, 0.58, 0), (0.1, 0.1, 1.34), "MolduraJan", 0.012)
for sz in (-1, 1):
    b("MolduraLado", (0.02, 0, 0.62 * sz), (0.1, 1.06, 0.1), "MolduraJan", 0.012)
b("Peitoril", (0.07, -0.56, 0), (0.2, 0.07, 1.46), "MolduraJan", 0.015)
b("Vidro", (0.0, 0, 0), (0.02, 1.06, 1.14), "Vidro")
b("Meio", (0.03, 0, 0), (0.05, 1.06, 0.05), "MolduraJan", 0.008)
for sz in (-1, 1):                      # caixilhos das duas folhas
    b("FolhaTopo", (0.025, 0.49, 0.29 * sz), (0.04, 0.04, 0.54), "MolduraJan")
    b("FolhaBase", (0.025, -0.49, 0.29 * sz), (0.04, 0.04, 0.54), "MolduraJan")
b("Varao", (0.12, 0.66, 0), (0.025, 0.025, 1.6), "Metal")
for sz in (-1, 1):                      # cortinas presas no meio
    zc = 0.68 * sz
    b("CortinaCima", (0.12, 0.38, zc), (0.06, 0.52, 0.2), "Roxo", top=(1.0, 1.45))
    b("CortinaBaixo", (0.12, -0.18, zc), (0.06, 0.58, 0.28), "Roxo", top=(1.0, 0.55))
    for dz in (-0.07, 0.07):
        b("Dobra", (0.152, -0.22, zc + dz), (0.006, 0.48, 0.02), "RoxoEsc", top=(1.0, 0.6))
    mole("Prendedor", (0.13, 0.1, zc), (0.1, 0.06, 0.16), "RoxoEsc", 0.02)
# vasinho no peitoril
b("Vaso", (0.1, -0.47, 0.3), (0.1, 0.1, 0.1), "Verde", 0.012, top=(1.15, 1.15))
for a in (-35, 0, 35):
    mole("Folha", (0.1, -0.37, 0.3), (0.03, 0.12, 0.06), "VerdeFolha", 0.012, rot=(a, 0, 0))
junta("Janela", P)

# ---------------- A.5 Pôster (na parede, olhando pra +z; centro em 0) ----------------
raiz("Poster"); P = []
b("Moldura", (0, 0, 0), (0.66, 0.91, 0.03), "Preto", 0.008)
img = bpy.data.images.load(BASE + r"\fonte\poster_arte.jpg")
mt = bpy.data.materials.new("Poster_Arte"); mt.use_nodes = True
nt = mt.node_tree; bs = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
tx = nt.nodes.new("ShaderNodeTexImage"); tx.image = img; tx.interpolation = "Linear"
nt.links.new(tx.outputs["Color"], bs.inputs["Base Color"]); bs.inputs["Roughness"].default_value = 0.6
M["Arte"] = mt
bm = bmesh.new(); uv = bm.loops.layers.uv.new("UV")
w, h = 0.6, 0.85
vs = [bm.verts.new(c) for c in [(-w / 2, 0, -h / 2), (w / 2, 0, -h / 2), (w / 2, 0, h / 2), (-w / 2, 0, h / 2)]]
f = bm.faces.new(vs)
for lp, c in zip(f.loops, [(0, 0), (1, 0), (1, 1), (0, 1)]):
    lp[uv].uv = c
arte = _make("Arte", bm, "Arte", g(0, 0, 0.0155)); P.append(arte)
junta("Poster", P)

# ---------------- conferir ----------------
def malhas(r):
    return [o for o in r.children_recursive if o.type == 'MESH']
REL = {}
for nome, r in RAIZES.items():
    tris = 0
    for o in malhas(r):
        for p in o.data.polygons: tris += len(p.vertices) - 2
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ Vector(c) for o in malhas(r) for c in o.bound_box]
    mn = [round(min(p[i] for p in pts), 3) for i in range(3)]; mx = [round(max(p[i] for p in pts), 3) for i in range(3)]
    REL[nome] = {"tris": tris, "min_blender": mn, "max_blender": mx}

# ---------------- exportar GLB ----------------
ARQ = {"Cama": "cama", "Estante": "estante", "Porta": "porta", "Janela": "janela", "Poster": "poster"}
for nome, r in RAIZES.items():
    for o in SC.objects: o.select_set(False)
    r.select_set(True)
    for o in r.children_recursive: o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=BASE + "\\" + ARQ[nome] + ".glb", export_format='GLB',
                              use_selection=True, export_apply=True, export_yup=True)

# ---------------- fotos (uma por peça, de frente pra face que aparece no jogo) ----------------
try:
    SC.render.engine = 'BLENDER_EEVEE'
except TypeError:
    SC.render.engine = 'BLENDER_EEVEE_NEXT'
SC.view_settings.view_transform = 'Standard'
wd = bpy.data.worlds.new("Fundo"); wd.use_nodes = True
bg = next(n for n in wd.node_tree.nodes if n.type == 'BACKGROUND')
bg.inputs[0].default_value = (*lin("2a2438"), 1); bg.inputs[1].default_value = 1.0
SC.world = wd
for nome, en, rot in (("Sol", 3.0, (50, 10, 30)), ("Contra", 1.0, (60, 0, 200))):
    ld = bpy.data.lights.new(nome, 'SUN'); ld.energy = en
    lo = bpy.data.objects.new(nome, ld); lo.rotation_euler = [math.radians(v) for v in rot]
    SC.collection.objects.link(lo)
cd = bpy.data.cameras.new("Cam"); cd.type = 'ORTHO'
cam = bpy.data.objects.new("Cam", cd); SC.collection.objects.link(cam); SC.camera = cam

def foto(r, arq, dirv):
    for rr in RAIZES.values():
        for o in malhas(rr): o.hide_render = rr is not r
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ Vector(c) for o in malhas(r) for c in o.bound_box]
    mn = Vector([min(p[i] for p in pts) for i in range(3)]); mx = Vector([max(p[i] for p in pts) for i in range(3)])
    c = (mn + mx) / 2
    cam.location = c + Vector(dirv).normalized() * 12
    cam.rotation_euler = (c - cam.location).to_track_quat('-Z', 'Y').to_euler()
    cd.ortho_scale = (mx - mn).length * 1.05
    SC.render.resolution_x = SC.render.resolution_y = 512
    SC.render.filepath = BASE + "\\prev\\" + arq
    bpy.ops.render.render(write_still=True)

# jogo +x = Blender +x; jogo +z = Blender -y
foto(RAIZES["Cama"], "cama.png", (1.3, -0.9, 0.9))
foto(RAIZES["Estante"], "estante.png", (1.3, -0.5, 0.5))
foto(RAIZES["Porta"], "porta.png", (0.35, -1.3, 0.3))
foto(RAIZES["Janela"], "janela.png", (1.3, -0.35, 0.25))
foto(RAIZES["Poster"], "poster.png", (0.2, -1.3, 0.15))

bpy.ops.wm.save_as_mainfile(filepath=BASE + r"\fonte\quarto.blend")
print("RELATORIO " + json.dumps(REL, ensure_ascii=False))
