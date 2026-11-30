# Render de conferência de um lugar do cenário (pra comparar lado a lado com as fotos de referências/).
# Uso: blender -b --python blender/previa_lugar.py -- cenario.glb saida.png  cx cy cz  ax ay az  [lente]
#   câmera em (cx, cy, cz) olhando pra (ax, ay, az), em coordenadas do JOGO (x leste, y cima, z = -norte)
import bpy, math, sys
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:]
glb, saida = argv[0], argv[1]
cx, cy, cz, ax, ay, az = map(float, argv[2:8])
lente = float(argv[8]) if len(argv) > 8 else 24

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=glb)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 24; sc.cycles.use_denoising = True
sc.render.resolution_x, sc.render.resolution_y = 1000, 1250   # retrato, como as fotos
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs['Color'].default_value = (.55, .75, .95, 1); w.node_tree.nodes['Background'].inputs['Strength'].default_value = 1.2
sol = bpy.data.objects.new('sol', bpy.data.lights.new('sol', 'SUN')); sol.data.energy = 4
sol.rotation_euler = (math.radians(50), 0, math.radians(35)); sc.collection.objects.link(sol)
cd = bpy.data.cameras.new('c'); cd.lens = lente; cam = bpy.data.objects.new('c', cd); sc.collection.objects.link(cam); sc.camera = cam
jogo = lambda x, y, z: Vector((x, -z, y))   # jogo -> Blender
cam.location = jogo(cx, cy, cz)
cam.rotation_euler = (jogo(ax, ay, az) - cam.location).to_track_quat('-Z', 'Y').to_euler()
sc.render.filepath = saida
bpy.ops.render.render(write_still=True)
