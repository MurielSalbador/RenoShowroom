# -*- coding: utf-8 -*-
"""
blender_bake_living.py — Pipeline foto-real del ambiente living.
Uso (Blender 4.x):
    blender --background --python blender_bake_living.py
o abrilo en Blender y ejecutalo desde el editor de texto (Alt+P).

Hace:
  1. Modela el ambiente (paredes, muro vidriado, cortinas, hogar, listones, puerta).
  2. Ilumina: cielo Nishita de atardecer + sol bajo + spots calidos + cove + fuego.
  3. BAKE con Cycles: hornea luz+color difuso a lightmaps por objeto.
  4. Reconstruye materiales como UNLIT (nodo Background -> KHR_materials_unlit).
  5. Exporta ambiente_living_bake.glb con empties "anchor_*" incluidos.

Tiempos: con 256 samples, ~5-15 min segun CPU/GPU.
OJO: el denoiser de Cycles NO actua sobre bakes; si el lightmap sale
ruidoso subi SAMPLES (512/1024). Subi BAKE_RES a 2048 para piso/paredes
si queres mas definicion.
"""
import bpy, math, os
from mathutils import Vector

# Carpeta del script (--python) o del .blend (editor de texto). Con "//" y un
# .blend sin guardar, el GLB caia en el cwd desde donde se lanzo Blender.
try:
    _BASE = os.path.dirname(os.path.abspath(__file__))
except NameError:
    _BASE = bpy.path.abspath("//") or os.getcwd()
OUT_GLB   = os.path.join(_BASE, "ambiente_living_bake.glb")
BAKE_RES  = 1024
SAMPLES   = 256

# ------------------------------------------------------------------ limpieza
bpy.ops.wm.read_factory_settings(use_empty=True)
scn = bpy.context.scene
scn.render.engine = 'CYCLES'
scn.cycles.samples = SAMPLES
# (no se setea use_denoising: el denoiser de Cycles no actua sobre bakes)
try:
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'CUDA'   # cambia a 'OPTIX'/'HIP'/'METAL' segun tu GPU
    prefs.get_devices()
    for d in prefs.devices:
        d.use = True   # sin habilitar los devices, en --background sigue usando CPU
    scn.cycles.device = 'GPU'
except Exception:
    pass  # CPU fallback

# ------------------------------------------------------------------ helpers
def new_obj(name, verts, faces, mat=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.update()
    ob = bpy.data.objects.new(name, me)
    scn.collection.objects.link(ob)
    if mat: ob.data.materials.append(mat)
    return ob

def grid(origin, U, V, nu=1, nv=1):
    o, U, V = Vector(origin), Vector(U), Vector(V)
    verts, faces = [], []
    for i in range(nu + 1):
        for j in range(nv + 1):
            verts.append(o + U * (i / nu) + V * (j / nv))
    idx = lambda i, j: i * (nv + 1) + j
    for i in range(nu):
        for j in range(nv):
            faces.append((idx(i, j), idx(i + 1, j), idx(i + 1, j + 1), idx(i, j + 1)))
    return verts, faces

def box(bmin, bmax):
    x0, y0, z0 = bmin; x1, y1, z1 = bmax
    v = [(x0,y0,z0),(x1,y0,z0),(x1,y1,z0),(x0,y1,z0),(x0,y0,z1),(x1,y0,z1),(x1,y1,z1),(x0,y1,z1)]
    f = [(0,1,2,3),(7,6,5,4),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)]
    return v, f

def principled(name, color, rough=0.7, metal=0.0, alpha=1.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
        try:
            m.blend_method = 'BLEND'             # Blender <=4.1 / export glTF (alphaMode BLEND)
        except Exception:
            pass
        if hasattr(m, "surface_render_method"):
            m.surface_render_method = 'BLENDED'  # EEVEE Next (4.2+)
    return m

def emission(name, color, strength):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (*color, 1)
    em.inputs["Strength"].default_value = strength
    nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
    return m

# NOTA Blender: en glTF viejo el eje "arriba" del export es Y; Blender usa Z.
# Trabajamos en coords Blender (Z arriba, la ventana mira a -Y) y el exportador
# glTF convierte solo (+Y up). Dimensiones: X ancho 8, Y prof 9, Z alto 5.
W, D, H = 8.0, 9.0, 5.0
GY = -D / 2          # muro vidriado en y = -4.5

# ------------------------------------------------------------------ materiales
m_crema   = principled("pared_crema", (0.86, 0.83, 0.77), 0.85)
m_piso    = principled("piso_roble", (0.63, 0.51, 0.365), 0.35)
m_cortina = principled("cortina", (0.90, 0.87, 0.80), 0.9)
m_roble   = principled("roble_listones", (0.70, 0.53, 0.36), 0.5)
m_negro   = principled("carpinteria_negra", (0.05, 0.05, 0.055), 0.4, 0.3)
m_nogal   = principled("puerta_nogal", (0.38, 0.27, 0.19), 0.45)
m_vidrio  = principled("vidrio", (0.6, 0.72, 0.83), 0.05, alpha=0.08)
m_fuego   = emission("fuego", (1.0, 0.42, 0.13), 14.0)
m_spot    = emission("spot", (1.0, 0.9, 0.75), 30.0)
m_cove    = emission("cove", (1.0, 0.86, 0.66), 8.0)

# ------------------------------------------------------------------ geometria
bake_list = []
def G(name, geo, mat, bake=True):
    ob = new_obj(name, *geo, mat)
    if bake: bake_list.append(ob)
    return ob

# La normal de grid() es U x V y tiene que apuntar HACIA ADENTRO del living:
# Cycles hornea el lado de la normal, y si mira afuera el lightmap captura el
# cielo en vez de la luz interior (spots/cove/hogar).
G("piso",        grid((-4, -4.5, 0), (8, 0, 0), (0, 9, 0), 8, 9), m_piso)     # normal +Z
G("pared_izq",   grid((-4, -4.5, 0), (0, 9, 0), (0, 0, 5), 9, 5), m_crema)    # normal +X
G("pared_der",   grid((4, 4.5, 0), (0, -9, 0), (0, 0, 5), 9, 5), m_crema)     # normal -X
G("pared_frente",grid((-4, 4.5, 0), (8, 0, 0), (0, 0, 5), 8, 5), m_crema)     # normal -Y
G("banda_vidrio",grid((4, GY, 3.4), (-8, 0, 0), (0, 0, 1.6), 8, 2), m_crema)  # normal +Y
G("techo",       grid((-4, -4.5, 5), (0, 9, 0), (8, 0, 0), 9, 8), m_crema)    # normal -Z
# 5 mm metido en pared/piso/techo: sin caras coplanares no hay z-fighting
G("hogar",       box((3.62, 0.9, -0.005), (4.005, 2.5, 5.005)), m_crema)
G("boca_hogar",  grid((3.615, 2.30, 0.45), (0, -1.2, 0), (0, 0, 0.85), 3, 2), m_negro, bake=False)
G("fuego",       grid((3.61, 2.22, 0.52), (0, -1.04, 0), (0, 0, 0.62), 3, 2), m_fuego, bake=False)

# cortinas onduladas
for x0, x1 in ((-4.0, -2.75), (2.75, 4.0)):
    nu, nv = 48, 12; verts, faces = [], []
    for i in range(nu + 1):
        u = i / nu; x = x0 + (x1 - x0) * u
        y = GY + 0.20 + 0.055 * math.sin(u * math.pi * 9)
        for j in range(nv + 1):
            verts.append(Vector((x, y, 0.02 + 4.92 * j / nv)))
    idx = lambda i, j: i * (nv + 1) + j
    for i in range(nu):
        for j in range(nv):
            faces.append((idx(i, j), idx(i + 1, j), idx(i + 1, j + 1), idx(i, j + 1)))
    ob = G(f"cortina_{x0:+.0f}", (verts, faces), m_cortina)
    # normal hacia el vidrio (-Y): el bake captura el sol rasante y la cortina
    # queda retroiluminada (efecto translucido). Smooth para no marcar facetas.
    for p in ob.data.polygons:
        p.use_smooth = True

# listones de madera
for i in range(9):
    cx = 2.92 + i * 0.118
    G(f"liston_{i}", box((cx - 0.024, GY + 0.06, -0.005), (cx + 0.024, GY + 0.19, 5.005)), m_roble, bake=False)

# carpinteria del muro vidriado + vidrio
for x in (-4.0, -2.4, -0.8, 0.8, 2.4, 4.0):
    G(f"parante_{x:+.1f}", box((x - 0.035, GY - 0.04, -0.005), (x + 0.035, GY + 0.05, 3.44)), m_negro, bake=False)
for z in (0.03, 1.7, 3.40):
    G(f"travesano_{z:.1f}", box((-4, GY - 0.04, z - 0.035), (4, GY + 0.05, z + 0.035)), m_negro, bake=False)
G("vidrio", grid((4, GY + 0.01, 0), (-8, 0, 0), (0, 0, 3.4)), m_vidrio, bake=False)  # normal +Y (adentro)

# puerta al dormitorio (pared frontal, y=+4.5)
G("jamba_i", box((2.15, 4.42, -0.005), (2.22, 4.505, 2.16)), m_nogal, bake=False)
G("jamba_d", box((3.08, 4.42, -0.005), (3.15, 4.505, 2.16)), m_nogal, bake=False)
G("dintel",  box((2.15, 4.42, 2.10), (3.15, 4.505, 2.17)), m_nogal, bake=False)
G("hoja_puerta", grid((2.22, 4.46, 0), (0.86, 0, 0), (0, 0, 2.10), 2, 3), m_nogal, bake=False)  # normal -Y (adentro)

# spots (discos emisivos) + tiras cove
for yy in (-3.2, -1.1, 1.0, 3.1):
    for xx in (-2.5, 0.0, 2.5):
        bpy.ops.mesh.primitive_circle_add(vertices=16, radius=0.075, fill_type='NGON',
                                          location=(xx, yy, 4.985),
                                          rotation=(math.pi, 0, 0))  # normal -Z: mira al piso
        disc = bpy.context.active_object
        disc.name = f"spot_disc_{xx:+.1f}_{yy:+.1f}"
        disc.data.materials.append(m_spot)
G("cove_a", box((-3.9, GY + 0.08, 4.60), (3.9, GY + 0.14, 4.64)), m_cove, bake=False)
G("cove_b", box((-3.9, 4.36, 4.60), (3.9, 4.42, 4.64)), m_cove, bake=False)
G("cove_c", box((-3.94, -4.3, 4.60), (-3.88, 4.3, 4.64)), m_cove, bake=False)
G("cove_d", box((3.88, -4.3, 4.60), (3.94, 4.3, 4.64)), m_cove, bake=False)

# ------------------------------------------------------------------ luces
world = bpy.data.worlds.new("atardecer"); scn.world = world
world.use_nodes = True
nt = world.node_tree; nt.nodes.clear()
sky = nt.nodes.new("ShaderNodeTexSky"); sky.sky_type = 'NISHITA'
sky.sun_elevation = math.radians(2.5); sky.sun_rotation = math.radians(180)
sky.sun_intensity = 0.35
bg = nt.nodes.new("ShaderNodeBackground"); bg.inputs["Strength"].default_value = 0.6
out = nt.nodes.new("ShaderNodeOutputWorld")
nt.links.new(sky.outputs["Color"], bg.inputs["Color"])
nt.links.new(bg.outputs["Background"], out.inputs["Surface"])

def spot_light(loc):
    li = bpy.data.lights.new("spot", 'SPOT')
    li.energy = 90; li.color = (1.0, 0.82, 0.6)
    li.spot_size = math.radians(70); li.spot_blend = 0.6; li.shadow_soft_size = 0.05
    ob = bpy.data.objects.new("spot", li); ob.location = loc
    ob.rotation_euler = (0, 0, 0)  # apunta a -Z por defecto
    scn.collection.objects.link(ob)

for yy in (-3.2, -1.1, 1.0, 3.1):
    for xx in (-2.5, 0.0, 2.5):
        spot_light((xx, yy, 4.9))

fire = bpy.data.lights.new("fuego_luz", 'POINT')
fire.energy = 45; fire.color = (1.0, 0.42, 0.13); fire.shadow_soft_size = 0.2
fo = bpy.data.objects.new("fuego_luz", fire); fo.location = (3.55, 1.7, 0.95)
scn.collection.objects.link(fo)

sun = bpy.data.lights.new("sol_bajo", 'SUN')
sun.energy = 1.4; sun.color = (1.0, 0.62, 0.4); sun.angle = math.radians(4)
so = bpy.data.objects.new("sol_bajo", sun); so.location = (0, -20, 3)
so.rotation_euler = (math.radians(87), 0, math.radians(10))   # rasante desde la ventana
scn.collection.objects.link(so)

# ------------------------------------------------------------------ bake
def bake_object(ob):
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True); bpy.context.view_layer.objects.active = ob

    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.02)
    bpy.ops.object.mode_set(mode='OBJECT')

    img = bpy.data.images.new(f"LM_{ob.name}", BAKE_RES, BAKE_RES)
    for slot in ob.material_slots:
        ntree = slot.material.node_tree
        node = ntree.nodes.new("ShaderNodeTexImage")
        node.image = img
        ntree.nodes.active = node

    bpy.ops.object.bake(type='DIFFUSE',
                        pass_filter={'COLOR', 'DIRECT', 'INDIRECT'},
                        margin=8, use_clear=True)

    # material UNLIT (Background -> KHR_materials_unlit en el exportador glTF)
    unlit = bpy.data.materials.new(f"unlit_{ob.name}")
    unlit.use_nodes = True
    ntree = unlit.node_tree; ntree.nodes.clear()
    o = ntree.nodes.new("ShaderNodeOutputMaterial")
    b = ntree.nodes.new("ShaderNodeBackground")
    t = ntree.nodes.new("ShaderNodeTexImage"); t.image = img
    ntree.links.new(t.outputs["Color"], b.inputs["Color"])
    ntree.links.new(b.outputs["Background"], o.inputs["Surface"])
    ob.data.materials.clear()
    ob.data.materials.append(unlit)
    print("  baked:", ob.name)

print("Horneando", len(bake_list), "objetos...")
for ob in bake_list:
    bake_object(ob)

# ------------------------------------------------------------------ anchors
ANCHORS = [  # (nombre, x, y_blender, rotZ_grados)  y_blender = -z_gltf
    # Los GLB de muebles tienen el frente hacia +X local; el visor los
    # normaliza (centro X/Z en el anchor, apoyados en el piso), así que
    # estas posiciones son el CENTRO del mueble, igual que en el JSON.
    ("anchor_consola900",         -1.30,  4.10,  90),
    ("anchor_columnas_vidriadas", -3.62, -0.60,   0),
    ("anchor_wine_signature",      3.75, -2.20, 180),
    ("anchor_sofa",                1.35, -0.50,  90),
    ("anchor_mesa_centro",        -0.35, -0.50,  90),
    ("anchor_lampara_pie",         3.50, -3.80,   0),
    ("anchor_puerta_dormitorio",   2.65,  4.44, 180),
    # decoración estática (procedural en el visor; acá solo referencia)
    ("anchor_alfombra",           -0.25, -0.50,   0),
    ("anchor_sillon_ventana",     -0.35, -2.35, 160),
    ("anchor_sillon_puerta",      -0.35,  1.40,  20),
    ("anchor_panel_tv",           -3.95, -0.60,   0),
    ("anchor_sillon_lectura",      2.75, -3.25, 132),
    ("anchor_mesa_auxiliar",       1.95, -3.50, 210),
    ("anchor_cuadro_estar",        3.96, -2.20, 180),
    ("anchor_cuadro_entrada",     -1.30,  4.46,  90),
    ("anchor_planta_ventana",     -3.45, -3.85,   0),
    ("anchor_planta_entrada",     -3.50,  3.60,  40),
    ("anchor_planta_estar",        3.55, -0.40, 200),
]
for name, x, y, rz in ANCHORS:
    e = bpy.data.objects.new(name, None)
    e.location = (x, y, 0); e.rotation_euler = (0, 0, math.radians(rz))
    e.empty_display_type = 'ARROWS'; e.empty_display_size = 0.3
    scn.collection.objects.link(e)

# ------------------------------------------------------------------ export
# Las luces no se exportan (la iluminacion ya quedo horneada en texturas).
for ob in list(scn.collection.objects):
    if ob.type == 'LIGHT':
        bpy.data.objects.remove(ob)

bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=OUT_GLB, export_format='GLB', export_apply=True)
print("Exportado:", OUT_GLB)
