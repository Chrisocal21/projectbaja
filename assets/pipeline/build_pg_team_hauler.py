"""Export the PG team transporter and render two review views (Blender 5.x)."""
import math
import tempfile
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
TARGET = ROOT / "viewer/bug_viewer/public/models/PG_TeamHauler.glb"
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
# Modeling axes are lateral X, front -Y, height Z. glTF exports front +Z.
colors = {
    "TeamPanel": (.035, .23, .28), "CabPaint": (.71, .74, .72),
    "Graphite": (.043, .054, .058), "Alloy": (.48, .51, .49),
    "Tire": (.019, .022, .023), "Glass": (.065, .17, .21),
    "Headlight": (.88, .85, .66), "Marker": (.92, .32, .025),
    "TailLamp": (.58, .024, .018), "AwningFabric": (.065, .32, .34),
}
materials = {}
for key, rgb in colors.items():
    m = bpy.data.materials.new(key)
    m.diffuse_color = (*rgb, 1)
    m.use_nodes = True
    shader = m.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*rgb, 1)
    shader.inputs["Metallic"].default_value = .62 if key == "Alloy" else .08
    shader.inputs["Roughness"].default_value = .22 if key == "Glass" else .55
    materials[key] = m

class Part:
    def __init__(self):
        self.verts, self.faces, self.keys = [], [], []

    def solid(self, verts, faces, mat):
        start = len(self.verts)
        self.verts.extend(verts)
        self.faces.extend(tuple(start + j for j in face) for face in faces)
        self.keys.extend([mat] * len(faces))

    def prism(self, x, width, outline, mat):
        # Outline is counterclockwise viewed from +X.
        n = len(outline)
        verts = [(x + side * width / 2, y, z) for side in (-1, 1) for y,z in outline]
        faces = [tuple(reversed(range(n))), tuple(range(n, 2*n))]
        faces.extend((i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n))
        self.solid(verts, faces, mat)

    def box(self, x,y,z,w,d,h,mat):
        self.prism(x,w,[(y-d/2,z-h/2),(y+d/2,z-h/2),(y+d/2,z+h/2),(y-d/2,z+h/2)],mat)

    def wheel(self, x,y,z,r,w,mat):
        self.prism(x,w,[(y+r*math.cos(i*math.tau/16),z+r*math.sin(i*math.tau/16)) for i in range(16)],mat)

    def finish(self,name):
        mesh=bpy.data.meshes.new(name)
        mesh.from_pydata(self.verts,[],self.faces)
        used=list(dict.fromkeys(self.keys))
        for k in used: mesh.materials.append(materials[k])
        for p,k in zip(mesh.polygons,self.keys): p.material_index=used.index(k)
        mesh.update()
        obj=bpy.data.objects.new(name,mesh)
        bpy.context.collection.objects.link(obj)
        return obj

cab, trailer = Part(), Part()
# Separate tractor frame, fifth-wheel area and trailer underbody.
cab.box(0,-6.8,.81,1.57,7.10,.36,"Graphite")
cab.prism(0,2.25,[(-10.42,.75),(-8.13,.75),(-8.13,1.99),(-9.93,1.77),(-10.42,1.53)],"CabPaint")
cab.prism(0,2.24,[(-8.92,1.13),(-5.32,1.13),(-5.32,3.97),(-6.91,3.97),(-7.64,3.36),(-8.39,3.26),(-8.92,2.05)],"CabPaint")
cab.prism(0,2.08,[(-8.94,2.09),(-8.89,2.08),(-8.38,3.18),(-8.43,3.19)],"Glass")
cab.box(0,-10.44,.77,2.45,.12,.31,"Alloy")
cab.box(0,-10.433,1.26,1.18,.026,.54,"Graphite")
for i in range(6): cab.box(0,-10.454,1.04+i*.083,1.13,.024,.018,"Alloy")
for side in (-1,1):
    cab.prism(side*1.126,.012,[(-8.64,2.19),(-7.36,2.19),(-7.36,3.12),(-8.22,3.12)],"Glass")
    cab.box(side*1.14,-6.26,2.74,.02,.63,.35,"Glass")
    cab.box(side*.91,-10.436,1.31,.43,.04,.21,"Headlight")
    cab.box(side*1.15,-7.87,.74,.26,1.51,.2,"Alloy")
    cab.box(side*1.13,-7.46,2.00,.05,.25,.055,"Graphite")
    cab.box(side*1.19,-8.23,2.48,.16,.06,.055,"Alloy")
    cab.box(side*1.263,-8.23,2.62,.064,.20,.35,"Graphite")

trailer.box(0,2.65,2.86,2.46,15.70,2.94,"CabPaint")
trailer.box(0,2.65,1.24,2.36,15.62,.31,"Graphite")
for side in (-1,1):
    trailer.box(side*1.238,2.65,3.21,.014,15.54,1.77,"TeamPanel")
    trailer.box(side*1.248,2.65,4.31,.08,15.67,.11,"Alloy")
    for y in (-3.9,-2.5,-1.1,.3,1.7,3.1,4.5):
        trailer.box(side*1.235,y,1.74,.03,1.34,.61,"Graphite")
        trailer.box(side*1.256,y,1.89,.02,.15,.045,"Alloy")
    for y in (-4.6,-1.6,1.4,4.4,7.4,10.1):
        trailer.box(side*1.257,y,1.40,.022,.27,.055,"Marker")
trailer.box(0,10.42,2.78,2.23,.14,2.50,"Graphite")
for i in range(11):
    trailer.box(0,10.49,1.68+i*.22,2.12,.018,.195,"Alloy")
for side in (-1,1): trailer.box(side*1.08,10.46,1.18,.24,.05,.12,"TailLamp")
for body, axles in [(cab,[-9.26,-4.96,-3.62]),(trailer,[6.94,8.29,9.64])]:
    for y in axles:
        for side in (-1,1):
            body.wheel(side*1.02,y,.54,.54,.38,"Tire")
            body.wheel(side*1.22,y,.54,.32,.045,"Alloy")
            body.wheel(side*1.25,y,.54,.13,.032,"Graphite")
cab.finish("Tractor")
trailer.finish("RaceTrailer")
# Two hinged leaves pack against the trailer. Parent the complete assembly to
# a centre-line anchor so the north parking row can mirror its awning alone.
mount=bpy.data.objects.new("AwningMount",None)
bpy.context.collection.objects.link(mount)
parent=mount
for i in range(2):
    leaf=Part()
    leaf.box(1,0,0,2,9.92,.033,"AwningFabric")
    for y in (-4.94,0,4.94): leaf.box(1,y,-.03,1.98,.053,.033,"Alloy")
    leaf.box(1.978,0,-.018,.045,9.96,.065,"Graphite")
    obj=leaf.finish(["AwningInner","AwningOuter"][i])
    obj.parent=parent
    obj.location=(1.215,5.5,3.51) if not i else (2,0,0)
    for frame, angle in [(1,89.5 if not i else -179),(49,3 if not i else 0)]:
        obj.rotation_euler.y=math.radians(angle)
        obj.keyframe_insert(data_path="rotation_euler",frame=frame)
    parent=obj
scene.frame_start=1
scene.frame_end=49
scene.frame_set(1)
bpy.ops.export_scene.gltf(filepath=str(TARGET),export_format="GLB",export_animation_mode="SCENE",
                          export_yup=True,export_frame_range=True)
# Review cameras and ground are added after export.
scene.render.engine="CYCLES"
scene.cycles.samples=8
scene.world=bpy.data.worlds.new("Review sky")
scene.world.use_nodes=True
scene.world.node_tree.nodes["Background"].inputs[0].default_value=(.63,.72,.8,1)
bpy.ops.mesh.primitive_plane_add(size=300)
bpy.context.object.location.z=-.012
bpy.context.object.data.materials.append(materials["Graphite"])
bpy.ops.object.light_add(type="SUN")
bpy.context.object.rotation_euler=(.54,-.60,-.8)
bpy.context.object.data.energy=3
bpy.context.object.data.angle=.18
bpy.ops.object.camera_add()
cam=bpy.context.object
scene.camera=cam
cam.data.type="ORTHO"
scene.render.resolution_x=1280
scene.render.resolution_y=720
scene.render.resolution_percentage=100
for label,frame,xyz,look,size in [
    ("parked",49,(22,-16,11),(1,0,2),24),
    ("road",1,(-20,-19,7),(0,0,1.9),23),
]:
    scene.frame_set(frame)
    cam.location=xyz
    cam.rotation_euler=(Vector(look)-cam.location).to_track_quat("-Z","Y").to_euler()
    cam.data.ortho_scale=size
    scene.render.filepath=str(Path(tempfile.gettempdir())/f"PG_TeamHauler_{label}.png")
    bpy.ops.render.render(write_still=True)
