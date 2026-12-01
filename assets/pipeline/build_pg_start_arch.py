"""Build three PG start structures. Blender -Y faces the driver (glTF +Z)."""
from math import cos, sin, tau
from pathlib import Path
from tempfile import gettempdir

import bpy
from mathutils import Vector

MODELS = Path(__file__).resolve().parents[2] / "viewer/bug_viewer/public/models"
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def material(name, color, metallic=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = .57
    return m


alloy = material("TrussAlloy", (.43,.48,.49), .58)
charcoal = material("Hardware", (.038,.048,.05), .25)
concrete = material("Ballast", (.47,.44,.36))
fabric = material("BannerPrint", (.82,.82,.79))
amber = material("CornerBand", (.88,.44,.055))
signal_mats = [material(f"RedLens_{i+1}", (.20,.012,.008)) for i in range(5)]


class Part:
    def __init__(self):
        self.v = []
        self.f = []

    def shape(self, verts, faces):
        n = len(self.v)
        self.v.extend(verts)
        self.f.extend(tuple(n+i for i in face) for face in faces)

    def beam(self, a,b,width,depth=None):
        a,b = Vector(a),Vector(b)
        axis=(b-a).normalized()
        ref=Vector((0,0,1)) if abs(axis.z)<.9 else Vector((1,0,0))
        u=axis.cross(ref).normalized()*width/2
        v=axis.cross(u).normalized()*(depth or width)/2
        self.shape([p+c for p in (a,b) for c in (-u-v,u-v,u+v,-u+v)],
                   [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])

    def box(self,x,y,z,w,d,h):
        self.beam((x-w/2,y,z),(x+w/2,y,z),d,h)

    def finish(self,name,mat):
        mesh=bpy.data.meshes.new(name)
        mesh.from_pydata(self.v,[],self.f)
        mesh.update()
        obj=bpy.data.objects.new(name,mesh)
        bpy.context.collection.objects.link(obj)
        mesh.materials.append(mat)
        return obj


def build(label,width,center,panel_height,lamps=False):
    truss,feet,trim,gear,banner = [Part() for _ in range(5)]
    top=center+panel_height/2
    bottom=center-panel_height/2
    offset=width/2-.42
    for x in (-offset,offset):
        feet.box(x,0,.20,.84,1.16,.40)
        gear.box(x,0,.43,.71,.90,.06)
        for y in (-.28,.28):
            for dx in (-.22,.22):
                truss.beam((x+dx,y,.46),(x+dx,y,top),.075)
            for j in range(7):
                z=.46+(top-.46)*j/7
                z1=.46+(top-.46)*(j+1)/7
                a=.22 if j%2 else -.22
                truss.beam((x+a,y,z),(x-a,y,z1),.048)
                truss.beam((x-.22,y,z),(x+.22,y,z),.045)
        for dx in (-.22,.22):
            for j in range(5):
                a=.28 if j%2 else -.28
                truss.beam((x+dx,a,.46+j*(top-.46)/5),
                           (x+dx,-a,.46+(j+1)*(top-.46)/5),.048)
        trim.box(x,0,.81,.54,.66,.48)
        gear.box(x,0,.78,.55,.67,.09)
    for y in (-.28,.28):
        for z in (bottom,top):
            truss.beam((-offset,y,z),(offset,y,z),.085)
        bays=round(width/1.25)
        for j in range(bays):
            x=-offset+2*offset*j/bays
            nx=x+2*offset/bays
            truss.beam((x,y,top if j%2 else bottom),(nx,y,bottom if j%2 else top),.056)
            if y<0: truss.beam((x,-.28,top),(x,.28,top),.048)
    # Both faces have their own 0..1 UVs, readable from either approach.
    for sign in (1,-1):
        y=-.352*sign
        span=width/2-.17
        banner.shape([(-span*sign,y,bottom+.09),(span*sign,y,bottom+.09),
                      (span*sign,y,top-.09),(-span*sign,y,top-.09)],[(0,1,2,3)])
    objects = [truss.finish("Truss",alloy),feet.finish("Footings",concrete),
               trim.finish("LegBands",amber)]
    print_obj=banner.finish("Banner",fabric)
    uv=print_obj.data.uv_layers.new(name="PrintUV")
    for face in print_obj.data.polygons:
        for idx,coord in zip(face.loop_indices,[(0,0),(1,0),(1,1),(0,1)]):
            uv.data[idx].uv=coord
    objects.append(print_obj)
    if lamps:
        for x in (-1.86,1.86):
            gear.box(x,0,6.13,.09,.15,.52)
        gear.box(0,0,5.75,4.64,.44,.80)
        for i,mat in enumerate(signal_mats):
            x=(i-2)*.90
            lens=Part()
            for side in (-1,1):
                y=side*.231
                pts=[(x+side*.245*cos(j*tau/20),y,5.75+.245*sin(j*tau/20)) for j in range(20)]
                lens.shape(pts,[tuple(reversed(range(20)))])
                gear.box(x,side*.32,6.035,.60,.28,.044)
            objects.append(lens.finish(f"Signal_{i+1}",mat))
    objects.append(gear.finish("Hardware",charcoal))
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects: obj.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(MODELS/f"PG_{label}.glb"),export_format="GLB",use_selection=True)
    for obj in objects:
        obj.name=label+"_"+obj.name
        obj.data.name=obj.name
    return objects,print_obj


arch,short_banner=build("StartArch_116",11.6,5.7,1.3)
mx,_=build("StartArch_134",13.4,5.6,1.4)
gantry,long_banner=build("StartGantry_170",17,7,1.6,True)
for obj in mx: obj.hide_render=True
# Preview lettering stands in for the game's label textures.
def preview_text(text,z,size):
    bpy.ops.object.text_add(location=(0,-.36,z),rotation=(1.5707963,0,0))
    obj=bpy.context.object
    obj.data.body=text
    obj.data.align_x=obj.data.align_y="CENTER"
    obj.data.size=size
    obj.data.materials.append(charcoal)
    return obj


arch.append(preview_text("RALLY STAGE",5.7,.89))
gantry.append(preview_text("START   /   FINISH",7,1.04))
for mat in signal_mats[:3]:
    node=mat.node_tree.nodes["Principled BSDF"]
    node.inputs["Emission Color"].default_value=(1,.025,.009,1)
    node.inputs["Emission Strength"].default_value=3
scene.render.engine="CYCLES"
scene.cycles.samples=8
scene.world=bpy.data.worlds.new("ReviewSky")
scene.world.use_nodes=True
scene.world.node_tree.nodes["Background"].inputs[0].default_value=(.72,.79,.88,1)
bpy.ops.mesh.primitive_plane_add(size=400)
bpy.context.object.location.z=-.011
bpy.context.object.data.materials.append(material("ReviewSoil",(.25,.19,.13)))
bpy.ops.object.light_add(type="SUN")
bpy.context.object.rotation_euler=(.55,-.50,-.40)
bpy.context.object.data.energy=3
bpy.context.object.data.angle=.15
bpy.ops.object.camera_add()
cam=bpy.context.object
scene.camera=cam
cam.data.type="ORTHO"
scene.render.resolution_x,scene.render.resolution_y=1280,720
scene.render.resolution_percentage=100
for label,show,xyz,focus,size in [
    ("arch",arch,(8,-20,6),(0,0,3),15.5),
    ("gantry",gantry,(4,-25,4),(0,0,3.8),20)
]:
    for obj in arch+gantry: obj.hide_render=obj not in show
    cam.location=xyz
    cam.rotation_euler=(Vector(focus)-cam.location).to_track_quat("-Z","Y").to_euler()
    cam.data.ortho_scale=size
    scene.render.filepath=str(Path(gettempdir())/f"PG_Start_{label}.png")
    bpy.ops.render.render(write_still=True)
