"""Export the PG paddock race control tower. Run with Blender in background mode."""
from pathlib import Path
from tempfile import gettempdir
from collections import defaultdict
import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def material(name, rgb, metal=0, rough=.65, alpha=1):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value = (*rgb, 1)
    shader.inputs["Metallic"].default_value = metal
    shader.inputs["Roughness"].default_value = rough
    shader.inputs["Alpha"].default_value = alpha
    mat.diffuse_color = (*rgb, alpha)
    return mat


mats = {
    "Shell": material("WarmCladding", (.64,.61,.51)),
    "Concrete": material("Concrete", (.45,.43,.39)),
    "Framing": material("AnodizedFrame", (.08,.12,.13), .48),
    "Trim": material("ControlTeal", (.039,.19,.21), .25),
    "Metalwork": material("Galvanized", (.47,.51,.50), .63),
    "Safety": material("SafetyYellow", (.86,.49,.07)),
    "Glazing": material("VisionGlass", (.28,.52,.61), .12,.19,.28),
    "TimingEquipment": material("ConsoleGraphite", (.052,.068,.072)),
    "Display": material("MonitorGlass", (.035,.13,.18), .15,.23)
}
batches = defaultdict(lambda: ([], []))


def shape(part, points, faces):
    verts, polys = batches[part]
    start = len(verts)
    verts.extend(points)
    polys.extend(tuple(start+i for i in face) for face in faces)


def beam(part, a, b, width, depth=None):
    a, b = Vector(a), Vector(b)
    axis = (b-a).normalized()
    ref = Vector((0,0,1)) if abs(axis.z)<.9 else Vector((1,0,0))
    u = axis.cross(ref).normalized()*(width/2)
    v = axis.cross(u).normalized()*((depth or width)/2)
    shape(part,[end+c for end in (a,b) for c in (-u-v,u-v,u+v,-u+v)],
          [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])


def box(part,x,y,z,w,d,h):
    beam(part,(x-w/2,y,z),(x+w/2,y,z),d,h)


def ring(w,d,y,chamfer):
    x=w/2
    front,back=y-d/2,y+d/2
    return [(-x+chamfer,front),(x-chamfer,front),(x,front+chamfer),
            (x,back-chamfer),(x-chamfer,back),(-x+chamfer,back),
            (-x,back-chamfer),(-x,front+chamfer)]


def slab(part,outline,lo,hi):
    n=len(outline)
    shape(part,[(x,y,z) for z in (lo,hi) for x,y in outline],
          [tuple(reversed(range(n))),tuple(range(n,n*2))]+
          [(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)])


# Lower operations room sits to one side of a full-height exterior stair.
# Blender -Y faces the course, exported as local +Z.
box("Concrete",0,0,.06,7,7,.12)
box("Shell",-.61,0,1.69,5.34,6.48,3.20)
box("Concrete",-.61,0,.27,5.38,6.52,.32)
for x in (-2.98,-2.47,-1.96,-1.45,-.94,-.43,.08,.59,1.1,1.61):
    box("Shell",x,-3.255,1.80,.035,.045,2.74)
box("Framing",-1.82,-3.28,1.27,1.10,.10,2.30)
box("Trim",-1.82,-3.35,1.25,.97,.04,2.18)
box("Display",-1.82,-3.38,1.68,.69,.02,.69)
box("Metalwork",-1.48,-3.41,1.11,.16,.06,.04)
box("Framing",.33,-3.30,1.80,1.86,.09,.78)
for x in (-.11,.76):
    box("Display",x,-3.36,1.80,.81,.035,.64)
# A slatted ventilation grille on the side of the ground floor.
box("Framing",-3.30,.8,1.05,.045,1.35,.89)
for j in range(6):
    box("Metalwork",-3.34,.8,.75+j*.12,.09,1.27,.044)

for j in range(18):
    y=-3.23+j*.275
    h=.12+(j+1)*.18
    box("Metalwork",2.75,y,h-.055,1.11,.28,.11)
    box("Safety",2.75,y-.106,h+.004,1.05,.048,.008)
for x in (2.22,3.28):
    beam("Framing",(x,-3.37,.15),(x,1.63,3.38),.09,.17)
    for j in (0,5,11,17):
        y=-3.23+j*.275
        z=.30+j*.18
        beam("Metalwork",(x,y,z),(x,y,z+.94),.045)
    beam("Metalwork",(x,-3.23,1.24),(x,1.445,4.30),.053)
box("Metalwork",2.75,2.45,3.30,1.20,1.79,.12)
for x in (2.22,3.28):
    beam("Framing",(x,3.20,.12),(x,3.20,3.31),.092)
for a,b in [((3.28,1.445),(3.28,3.26)),((3.28,3.26),(2.10,3.26))]:
    beam("Metalwork",(*a,4.30),(*b,4.30),.053)
    beam("Metalwork",(*b,3.36),(*b,4.30),.05)

# The elevated booth spans the front of the site. Its right wall steps
# inward behind the front windows to leave full headroom above the stair.
outline = [(-2.66,-3.28),(1.54,-3.28),(2.06,-2.76),(2.06,3.27),
           (-2.66,3.27),(-3.27,2.66),(-3.27,-2.67)]
slab("Trim",outline,3.27,3.49)
slab("Shell",outline,3.49,4.12)
slab("Framing",outline,4.12,4.20)
# Side-access door opens from the upper landing; its threshold is at 3.36.
box("Framing",2.09,2.43,4.47,.065,1.03,2.23)
box("Trim",2.135,2.43,4.47,.035,.92,2.14)
box("Display",2.158,2.43,4.92,.015,.66,.74)
box("Metalwork",2.178,2.12,4.40,.04,.14,.035)
for i, corner in enumerate(outline):
    start, end = Vector(corner),Vector(outline[(i+1)%len(outline)])
    length=(end-start).length
    count=max(1,round(length/1.27))
    for j in range(count):
        a,b=start.lerp(end,j/count),start.lerp(end,(j+1)/count)
        # Cut around the door, including its continuous jambs.
        if i==2:
            intervals=[(a,Vector((a.x,min(b.y,1.90))))] if a.y<1.90 else []
            if b.y>2.96: intervals.append((Vector((a.x,max(a.y,2.96))),b))
        else:
            intervals=[(a,b)]
        for p,q in intervals:
            shape("Glazing",[(*p,4.20),(*q,4.20),(*q,5.97),(*p,5.97)],[(0,1,2,3)])
            beam("Framing",(*p,4.16),(*p,6.0),.063)
# Timing desk, three displays pointed into the booth, and operator chairs.
box("TimingEquipment",-.60,-2.51,4.31,3.80,.79,.10)
for x in (-1.96,-.61,.74):
    box("TimingEquipment",x,-2.50,3.86,.32,.58,.81)
    box("Framing",x,-2.61,4.49,.08,.09,.29)
    box("TimingEquipment",x,-2.64,4.74,.69,.08,.42)
    box("Display",x,-2.59,4.74,.62,.02,.34)
    box("TimingEquipment",x,-1.73,3.95,.49,.49,.10)
    box("TimingEquipment",x,-1.50,4.21,.47,.07,.47)
    beam("Metalwork",(x,-1.73,3.50),(x,-1.73,3.93),.09)
slab("Trim",outline,5.94,6.12)
slab("Framing",ring(7,7,0,.39),6.13,6.31)
slab("Shell",ring(6.89,6.89,0,.39),6.31,6.37)
# Mounts are spaced for the existing game-painted 6.4 x 1.2 m board at Y=7.9.
for x in (-2.1,2.1):
    beam("Framing",(x,0,6.37),(x,0,8.14),.115)
    beam("Metalwork",(x,1.02,6.37),(x,0,7.54),.061)
beam("Framing",(-2.1,0,7.70),(2.1,0,7.70),.09)
beam("Metalwork",(-2.82,2.83,6.37),(-2.82,2.83,8.72),.041)

for part,(verts,faces) in batches.items():
    mesh=bpy.data.meshes.new(part)
    mesh.from_pydata(verts,[],faces)
    mesh.update()
    mesh.materials.append(mats[part])
    obj=bpy.data.objects.new(part,mesh)
    bpy.context.collection.objects.link(obj)
target=ROOT/"viewer/bug_viewer/public/models/PG_RaceControlTower.glb"
bpy.ops.export_scene.gltf(filepath=str(target),export_format="GLB",export_yup=True)

# Preview signage only. In the game the existing board provides this label.
bpy.ops.mesh.primitive_cube_add(size=1,location=(0,0,7.90))
board=bpy.context.object
board.dimensions=(6.4,.30,1.2)
board.data.materials.append(mats["Trim"])
bpy.ops.object.text_add(location=(0,-.158,7.90),rotation=(1.5707963,0,0))
font=bpy.context.object.data
font.body="RACE CONTROL"
font.align_x=font.align_y="CENTER"
font.size=.67
font.materials.append(mats["Shell"])
scene.render.engine="CYCLES"
scene.cycles.samples=12
scene.world=bpy.data.worlds.new("ReviewSky")
scene.world.use_nodes=True
scene.world.node_tree.nodes["Background"].inputs[0].default_value=(.70,.77,.83,1)
bpy.ops.mesh.primitive_plane_add(size=250)
bpy.context.object.location.z=-.008
bpy.context.object.data.materials.append(material("ReviewGround",(.24,.20,.16)))
bpy.ops.object.light_add(type="SUN")
bpy.context.object.rotation_euler=(.55,-.55,-.5)
bpy.context.object.data.energy=3
bpy.context.object.data.angle=.15
bpy.ops.object.camera_add()
cam=bpy.context.object
scene.camera=cam
cam.data.type="ORTHO"
scene.render.resolution_x,scene.render.resolution_y=1080,920
scene.render.resolution_percentage=100
for label,pos,focus,size in [
    ("course",(11,-19,8.0),(0,0,4.00),12),
    ("landing",(15,11,9.0),(0,0,3.9),12)
]:
    cam.location=pos
    cam.rotation_euler=(Vector(focus)-cam.location).to_track_quat("-Z","Y").to_euler()
    cam.data.ortho_scale=size
    scene.render.filepath=str(Path(gettempdir())/f"PG_RaceControl_{label}.png")
    bpy.ops.render.render(write_still=True)
