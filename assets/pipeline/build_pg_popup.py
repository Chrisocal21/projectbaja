"""Build the two Proving Grounds paddock canopies with Blender in background mode."""
from pathlib import Path
from tempfile import gettempdir

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
MODELS = ROOT / "viewer/bug_viewer/public/models"
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def material(name, rgb, metallic=0, roughness=.65):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*rgb, 1)
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*rgb, 1)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    return m


fabric = material("CanopyFabric", (.82, .82, .82), roughness=.93)
frame = material("FrameAluminum", (.42, .46, .48), .68)
hardware = material("JointHardware", (.045, .053, .054))
tabletop = material("Worktop", (.51, .50, .46))


class Batch:
    def __init__(self):
        self.verts = []
        self.faces = []

    def shape(self, points, faces):
        start = len(self.verts)
        self.verts.extend(points)
        self.faces.extend(tuple(start + i for i in face) for face in faces)

    def beam(self, a, b, width, depth=None):
        a, b = Vector(a), Vector(b)
        axis = (b - a).normalized()
        ref = Vector((0, 0, 1)) if abs(axis.z) < .9 else Vector((1, 0, 0))
        u = axis.cross(ref).normalized() * (.5 * width)
        v = axis.cross(u).normalized() * (.5 * (depth or width))
        corners = [-u-v, u-v, u+v, -u+v]
        self.shape([end+c for end in (a,b) for c in corners],
                   [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])

    def object(self, name, mat):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.verts, [], self.faces)
        mesh.materials.append(mat)
        mesh.update()
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.collection.objects.link(obj)
        return obj


def build(width):
    cloth, metal, black, top = (Batch() for _ in range(4))
    half = width / 2
    corners = [Vector((x,y,2.52)) for x,y in
               [(-half,-1.5),(half,-1.5),(half,1.5),(-half,1.5)]]
    ridge = [Vector(((-1 if p.x < 0 else 1)*(half-1.5),0,3.18)) for p in corners]
    # Hipped canopy with a small amount of sag between its tensioned corner seams.
    for i, a in enumerate(corners):
        j = (i+1)%4
        b = corners[j]
        strips = []
        for t in (0,.25,.5,.75,1):
            eave = a.lerp(b,t)
            eave.z -= .035 * 4*t*(1-t)
            peak = ridge[i].lerp(ridge[j],t)
            mid = eave.lerp(peak,.47)
            mid.z -= .065 * 4*t*(1-t)
            strips.append([eave-Vector((0,0,.20)),eave,mid,peak])
        for left,right in zip(strips,strips[1:]):
            for k in range(3):
                pts = [left[k],right[k],right[k+1],left[k+1]]
                if (pts[2]-pts[3]).length < 1e-6: pts.pop()
                cloth.shape(pts,[tuple(range(len(pts)))])
    # Each additional 3 m bay has its own legs and perimeter scissors.
    xs = [-half+.10,half-.10] if width==3 else [-half+.10,0,half-.10]
    ys = [-1.40,1.40]
    for x in xs:
        for y in ys:
            metal.beam((x,y,.03),(x,y,1.10),.045)
            metal.beam((x,y,1.10),(x,y,2.49),.058)
            black.beam((x,y,0),(x,y,.035),.16)
            for h in (1.08,2.20,2.44):
                black.beam((x,y,h),(x,y,h+.068),.079)
    def scissors(a,b):
        for i in range(2):
            p = a.lerp(b,i/2)
            q = a.lerp(b,(i+1)/2)
            for za,zb in ((2.22,2.47),(2.47,2.22)):
                metal.beam((*p,za),(*q,zb),.025)
    for y in ys:
        for a,b in zip(xs,xs[1:]): scissors(Vector((a,y)),Vector((b,y)))
    for x in xs:
        scissors(Vector((x,ys[0])),Vector((x,ys[1])))
    for p in corners:
        peak = ((half-1.5)*(1 if p.x>0 else -1),0,3.13)
        metal.beam((p.x*.94,p.y*.94,2.47),peak,.032)
    # Pit table occupies the rear half, leaving the front clear for the crew.
    top.beam((-.9,.63,.75),(.9,.63,.75),.68,.055)
    for x in (-.68,.68):
        for a,b in ((.37,.90),(.90,.37)):
            metal.beam((x,a,.018),(x,b,.73),.031)
    objects = [cloth.object("Canopy",fabric),metal.object("Frame",frame),
               black.object("FeetAndSliders",hardware),top.object("PitTable",tabletop)]
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects: obj.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(MODELS/f"PG_PopUp_{width}x3.glb"),
                             export_format="GLB",use_selection=True)
    return objects


small = build(3)
wide = build(6)
# Presentation only. The exports above use neutral fabric for per-team tinting.
for objects, shift, rgb in [(small,(-3.6,.7,0),(.056,.24,.29)),(wide,(2,0,0),(.67,.17,.07))]:
    for obj in objects: obj.location = shift
    objects[0].data.materials[0] = material("ReviewTint",rgb,roughness=.93)
scene.render.engine="CYCLES"
scene.cycles.samples=8
scene.world=bpy.data.worlds.new("Sky")
scene.world.use_nodes=True
scene.world.node_tree.nodes["Background"].inputs[0].default_value=(.65,.71,.78,1)
bpy.ops.mesh.primitive_plane_add(size=160)
bpy.context.object.location.z=-.006
bpy.context.object.data.materials.append(material("ReviewGround",(.21,.18,.15)))
bpy.ops.object.light_add(type="SUN")
bpy.context.object.rotation_euler=(.55,-.62,-.4)
bpy.context.object.data.energy=3
bpy.context.object.data.angle=.15
bpy.ops.object.camera_add()
cam=bpy.context.object
scene.camera=cam
cam.data.type="ORTHO"
scene.render.resolution_x,scene.render.resolution_y=1280,720
scene.render.resolution_percentage=100
for label, pos, focus, size in [
    ("pair",(4,-15,6),(.1,0,1.4),12.4),
    ("frame",(4,-8,1.55),(2,.25,1.65),7.4)
]:
    cam.location=pos
    cam.rotation_euler=(Vector(focus)-cam.location).to_track_quat("-Z","Y").to_euler()
    cam.data.ortho_scale=size
    scene.render.filepath=str(Path(gettempdir())/f"PG_PopUp_{label}.png")
    bpy.ops.render.render(write_still=True)
