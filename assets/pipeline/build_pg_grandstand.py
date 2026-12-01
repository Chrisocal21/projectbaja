"""Export two modular grandstands and render a joined pair. Run with Blender 5.x."""
from pathlib import Path
from tempfile import gettempdir

import bpy
from mathutils import Vector

MODELS = Path(__file__).resolve().parents[2] / "viewer/bug_viewer/public/models"
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def material(name, rgb, metallic=0, roughness=.75):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*rgb, 1)
    m.use_nodes = True
    shader = m.node_tree.nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value = (*rgb, 1)
    shader.inputs["Metallic"].default_value = metallic
    shader.inputs["Roughness"].default_value = roughness
    return m


class Batch:
    def __init__(self):
        self.vertices = []
        self.faces = []

    def beam(self, a, b, width, depth=None):
        a, b = Vector(a), Vector(b)
        axis = (b-a).normalized()
        ref = Vector((0,0,1)) if abs(axis.z)<.9 else Vector((1,0,0))
        u = axis.cross(ref).normalized() * (width/2)
        v = axis.cross(u).normalized() * ((width if depth is None else depth)/2)
        start = len(self.vertices)
        for end in (a,b):
            self.vertices.extend(end+c for c in (-u-v,u-v,u+v,-u+v))
        for face in [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:
            self.faces.append(tuple(start+i for i in face))

    def slab(self,x,y,z,w,d,h):
        self.beam((x-w/2,y,z),(x+w/2,y,z),d,h)

    def finish(self,name,mat):
        mesh=bpy.data.meshes.new(name)
        mesh.from_pydata(self.vertices, [], self.faces)
        mesh.update()
        mesh.materials.append(mat)
        obj=bpy.data.objects.new(name,mesh)
        bpy.context.collection.objects.link(obj)
        return obj


concrete, seats, steel, rails, nosing, canopy, trusses = [Batch() for _ in range(7)]
# Model front is Blender -Y (game +Z). The entry flight climbs sideways
# from grade to a front landing, leaving full depth for all ten seating tiers.
for i in range(8):
    h=(i+1)*.20
    concrete.slab(-3.36+(i+.5)*.33,-5.40,h/2,.33,1.20,h)
    nosing.slab(-3.36+i*.33+.025,-5.40,h+.005,.05,1.13,.01)
concrete.slab(0,-5.40,.80,1.44,1.20,1.60)
rails.beam((-3.28,-5.93,1.10),(-.72,-5.93,2.55),.055)
for x,h in [(-3.25,.20),(-1.97,1),(-.74,1.60)]:
    rails.beam((x,-5.93,h),(x,-5.93,h+.93),.055)
rails.beam((-.72,-5.93,2.55),(.67,-5.93,2.55),.055)
rails.beam((.67,-5.93,1.6),(.67,-5.93,2.55),.055)

for i in range(10):
    y=-4.8+i*1.08
    h=1.6+i*.50
    concrete.slab(0,y+.54,h-.10,10,1.08,.20)
    concrete.slab(0,y+.035,h-.32,10,.07,.50)
    # Two intermediate risers at every tier transition.
    if i:
        for j in (1,2):
            step=h-.50+j/6
            sy=y-(3-j)*.28
            concrete.slab(0,sy+.14,(step+h-.50)/2,1.36,.28,j/6)
            nosing.slab(0,sy+.023,step+.005,1.30,.046,.01)
    for side in (-1,1):
        x=side*2.88
        seats.slab(x,y+.56,h+.42,4.16,.42,.09)
        seats.slab(x,y+.76,h+.62,4.16,.055,.28)
        for offset in (-1.53,1.53):
            steel.beam((x+offset,y+.55,h),(x+offset,y+.55,h+.39),.067)
            steel.beam((x+offset,y+.55,h+.27),(x+offset,y+.76,h+.63),.047)
    if i in (1,4,7):
        a=(0,y+.28,h+.98)
        b=(0,y+1.58,h+1.58)
        rails.beam(a,b,.052)
        for p in (a,b): rails.beam((p[0],p[1],p[2]-.97),p,.052)

# Open undercroft, raked steel stringers and braced posts.
for x in (-4.28,0,4.28):
    steel.beam((x,-4.64,1.20),(x,5.80,5.97),.17,.30)
    for y in (-4.64,.58,5.70):
        top=1.22+(y+4.64)*.456
        steel.beam((x,y,.12),(x,y,top),.19)
        concrete.slab(x,y,.08,.50,.50,.16)
    steel.beam((x,.58,.24),(x,5.70,5.68),.10)
for y,h in [(-4.67,1.6),(5.87,6.1)]:
    spans=[(-4.98,-.76),(.76,4.98)] if y<0 else [(-4.98,4.98)]
    for a,b in spans:
        for x in (a+.06,(a+b)/2,b-.06):
            rails.beam((x,y,h),(x,y,h+1.02),.052)
        for dz in (.52,1.02): rails.beam((a,y,h+dz),(b,y,h+dz),.052)

# Rear-supported cantilever keeps the track sightline free of front columns.
def roof_z(y): return 10.30-.045*y
for x in (-4.05,4.05):
    trusses.beam((x,5.40,.12),(x,5.40,roof_z(5.40)),.22)
    def chord(y): return roof_z(y)-(.19+.60*(y+5.8)/11.2)
    trusses.beam((x,-5.8,chord(-5.8)),(x,5.40,chord(5.40)),.10)
    trusses.beam((x,-5.8,roof_z(-5.8)),(x,5.40,roof_z(5.40)),.10)
    for i in range(8):
        a=-5.8+i*1.4
        b=a+1.4
        trusses.beam((x,a,chord(a)),(x,b,roof_z(b)),.050)
        trusses.beam((x,b,chord(b)),(x,b,roof_z(b)),.050)
for y in (-5.85,-3,-.2,2.6,5.65):
    trusses.slab(0,y,roof_z(y)+.05,9.96,.10,.13)
# Longitudinal slope, exact depth including angled thickness.
canopy.beam((0,-5.98,roof_z(-5.98)+.18),(0,5.98,roof_z(5.98)+.18),10,.10)
canopy.slab(0,-5.94,roof_z(-5.94)+.12,10,.12,.20)

base=[concrete.finish("Terraces",material("Concrete",(.47,.44,.39))),
      seats.finish("Benches",material("SeatPaint",(.10,.25,.32),.10)),
      steel.finish("Subframe",material("StructuralSteel",(.12,.15,.16),.48)),
      rails.finish("Guardrails",material("Galvanized",(.46,.52,.53),.54)),
      nosing.finish("StepEdges",material("SafetyYellow",(.89,.55,.08)))]
roof=[canopy.finish("Canopy",material("RoofSheet",(.63,.66,.65),.45)),
      trusses.finish("Cantilevers",base[2].data.materials[0])]

for name,objs in [("Open",base),("Roofed",base+roof)]:
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objs: obj.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(MODELS/f"PG_Grandstand_{name}.glb"),
                             export_format="GLB",use_selection=True)

# Preview a real seam at 10 m spacing. Ground and cameras are review-only.
for obj in base:
    dup=obj.copy()
    bpy.context.collection.objects.link(dup)
    dup.location.x=-10
scene.render.engine="CYCLES"
scene.cycles.samples=8
scene.world=bpy.data.worlds.new("ReviewSky")
scene.world.use_nodes=True
scene.world.node_tree.nodes["Background"].inputs[0].default_value=(.65,.70,.77,1)
bpy.ops.mesh.primitive_plane_add(size=300)
bpy.context.object.location.z=-.011
bpy.context.object.data.materials.append(material("ReviewGround",(.25,.20,.15)))
bpy.ops.object.light_add(type="SUN")
bpy.context.object.rotation_euler=(.62,-.54,-.25)
bpy.context.object.data.energy=3
bpy.context.object.data.angle=.16
bpy.ops.object.camera_add()
cam=bpy.context.object
scene.camera=cam
cam.data.type="ORTHO"
scene.render.resolution_x,scene.render.resolution_y=1400,840
scene.render.resolution_percentage=100
for label,xyz,look,size in [
    ("pair",(8,-27,15),(-5,0,4.0),26),
    ("aisle",(-11,-18,7),(-9,0,3.1),14)
]:
    cam.location=xyz
    cam.rotation_euler=(Vector(look)-cam.location).to_track_quat("-Z","Y").to_euler()
    cam.data.ortho_scale=size
    scene.render.filepath=str(Path(gettempdir())/f"PG_Grandstand_{label}.png")
    bpy.ops.render.render(write_still=True)
