"""Build the Proving Grounds stadium and paddock luminaires with Blender 5."""
import math
from pathlib import Path
from tempfile import gettempdir

import bpy
from mathutils import Vector

MODELS = Path(__file__).resolve().parents[2] / "viewer/bug_viewer/public/models"
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def material(name, color, metal=0, rough=.65):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value = (*color, 1)
    shader.inputs["Metallic"].default_value = metal
    shader.inputs["Roughness"].default_value = rough
    return mat


steel = material("Galvanized", (.38,.44,.46), .64)
body = material("CastHousing", (.065,.081,.085), .38)
foot = material("PrecastConcrete", (.46,.44,.40))
lens = material("LampLens", (.84,.85,.76), .12,.28)
led = lens.node_tree.nodes["Principled BSDF"]
led.inputs["Emission Color"].default_value = (1,.93,.77,1)
led.inputs["Emission Strength"].default_value = 0


def cylinder(mat, x,y,z, lower,upper,height, sides=10):
    bpy.ops.mesh.primitive_cone_add(vertices=sides,radius1=lower,radius2=upper,
                                    depth=height,location=(x,y,z))
    obj=bpy.context.object
    obj.data.materials.append(mat)
    return obj


def box(mat, pos, size, angle=0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=pos)
    obj=bpy.context.object
    obj.scale=size
    obj.rotation_euler.x=angle
    obj.data.materials.append(mat)
    return obj


def fixture(x,y,z,w,h,tilt):
    # Lens points to Blender -Y (game +Z); positive pitch aims it down.
    def plate(mat, local_y, local_z, size):
        c,s=math.cos(tilt),math.sin(tilt)
        box(mat,(x,y+local_y*c-local_z*s,z+local_y*s+local_z*c),size,tilt)
    plate(body,0,0,(w,.16,h))
    plate(lens,-.087,0,(w-.09,.018,h-.085))
    for level in (-.27,0,.27):
        plate(body,.093,h*level,(w-.07,.065,.023))
    for side in (-1,1):
        box(steel,(x+side*(w/2+.016),y+.09,z),(.032,.30,.085))


def build(stadium):
    before=set(scene.objects)
    height=26.3 if stadium else 14
    radius=.30 if stadium else .165
    cylinder(foot,0,0,.20,.62,.58,.40,12)
    cylinder(steel,0,0,.43,.47,.47,.06,12)
    for i in range(6):
        a=i*math.tau/6
        cylinder(body,.385*math.cos(a),.385*math.sin(a),.482,.036,.036,.065,6)
    cylinder(steel,0,0,(height+.46)/2,radius,radius*.48,height-.46,12)
    for z in (height*.42,height*.76):
        r=radius*(1-.52*z/height)+.013
        cylinder(steel,0,0,z,r,r,.12,12)
    box(body,(0,-radius,1.18),(.30,.13,.58))
    box(steel,(0,-radius-.072,1.18),(.26,.025,.52))
    if stadium:
        # Two columns of three adjustable heads concentrate the array inside
        # the two-metre envelope while retaining the original 26 m aim height.
        box(steel,(0,.02,26.18),(.12,.12,2.50))
        for j in range(3):
            z=25.43+j*.79
            box(steel,(0,-.02,z),(1.88,.13,.10))
            for x in (-.48,.48):
                fixture(x,-.25,z,.82,.68,.45-j*.12)
    else:
        box(steel,(0,0,height-.18),(1.58,.12,.11))
        for x in (-.47,.47):
            fixture(x,-.19,height-.15,.81,.64,1.07)

    pieces={m:[] for m in (steel,body,foot,lens)}
    for obj in scene.objects:
        if obj not in before: pieces[obj.data.materials[0]].append(obj)
    result=[]
    for name,mat in [("MastAndBrackets",steel),("Housings",body),("Foundation",foot),("LampFaces",lens)]:
        items=sorted(pieces[mat],key=lambda o:o.name)
        bpy.ops.object.select_all(action="DESELECT")
        for obj in items: obj.select_set(True)
        bpy.context.view_layer.objects.active=items[0]
        bpy.ops.object.join()
        obj=bpy.context.object
        bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
        obj.name=name
        obj.data.name=name
        result.append(obj)
    bpy.ops.object.select_all(action="DESELECT")
    for obj in result: obj.select_set(True)
    variant="Stadium" if stadium else "Paddock"
    bpy.ops.export_scene.gltf(filepath=str(MODELS/f"PG_Light_{variant}.glb"),
                              export_format="GLB",use_selection=True)
    # Free the canonical mesh/node names for the second export.
    for obj in result:
        obj.name=f"{variant}_{obj.name}"
        obj.data.name=obj.name
    return result


tall=build(True)
short=build(False)
for obj in short: obj.location.x=4
scene.render.engine="CYCLES"
scene.cycles.samples=8
scene.world=bpy.data.worlds.new("Review sky")
scene.world.use_nodes=True
sky=scene.world.node_tree.nodes["Background"]
sky.inputs[0].default_value=(.65,.74,.82,1)
bpy.ops.mesh.primitive_plane_add(size=600)
bpy.context.object.location.z=-.008
bpy.context.object.data.materials.append(material("Review ground",(.22,.20,.17)))
bpy.ops.object.light_add(type="SUN")
sun=bpy.context.object
sun.rotation_euler=(.6,-.48,-.42)
sun.data.energy=3
sun.data.angle=.15
bpy.ops.object.camera_add()
cam=bpy.context.object
scene.camera=cam
cam.data.type="ORTHO"
scene.render.resolution_percentage=100
for label,xyz,look,size,w,h in [
    ("pair",(13,-43,17),(2,0,13.4),30,720,1080),
    ("array",(3.5,-7.3,25),(0,-.1,26.1),3.6,1000,900)
]:
    if label=="array":
        sky.inputs[1].default_value=.12
        sun.data.energy=.45
        led.inputs["Emission Strength"].default_value=2.8
    cam.location=xyz
    cam.rotation_euler=(Vector(look)-cam.location).to_track_quat("-Z","Y").to_euler()
    cam.data.ortho_scale=size
    scene.render.resolution_x=w
    scene.render.resolution_y=h
    scene.render.filepath=str(Path(gettempdir())/f"PG_Light_{label}.png")
    bpy.ops.render.render(write_still=True)
