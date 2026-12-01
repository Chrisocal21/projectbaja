"""Build the eight-bay Proving Grounds pit garage. Run with Blender --background --python."""
from pathlib import Path
import math
import bpy
from mathutils import Vector

root = Path(__file__).resolve().parents[2]
target = root / "viewer/bug_viewer/public/models/PG_PitGarageRow.glb"
bpy.ops.wm.read_factory_settings(use_empty=True)
palette = {
    "Concrete": (.46,.43,.38), "Cladding": (.65,.67,.63), "Steel": (.09,.12,.13),
    "Fascia": (.045,.15,.18), "Door": (.29,.39,.40), "Roof": (.39,.44,.45),
    "Safety": (.92,.57,.12), "Light": (.91,.89,.70), "Rubber": (.055,.06,.057)
}
groups = {}
def box(part, mat, x, y, z, w, d, h, tilt=0):
    verts, faces = groups.setdefault((part,mat), ([],[]))
    n = len(verts)
    for a,b,c in [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]:
        v,u=b*d/2,c*h/2
        verts.append((x+a*w/2,y+v*math.cos(tilt)-u*math.sin(tilt),z+v*math.sin(tilt)+u*math.cos(tilt)))
    faces.extend([tuple(n+j for j in f) for f in [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]])
# Blender -Y exports as game +Z. Slab meets the paddock at grade.
box("Slab","Concrete",0,0,.045,50,12,.09)
box("Walls","Cladding",0,5.77,2.45,49.7,.16,4.8)
for x in [-24.78,24.78]:
    box("Walls","Cladding",x,0,2.46,.18,11.6,4.8)
# Single-pitch sheet roof, shed to rear. Folded drip edge and standing seams.
box("Roof","Roof",0,0,5.17,50,11.90,.13,-.045)
for i in range(51):
    box("Roof","Roof",i*.98-24.5,0,5.25,.045,11.88,.055,-.045)
box("Header","Fascia",0,-5.84,5.22,50,.22,.62)
box("DripEdge","Steel",0,-5.92,5.53,50,.12,.09)
for j in range(9):
    x=(j-4)*6.18
    box("PortalFrames","Steel",x,-5.54,2.52,.20,.30,4.88)
    box("PortalFrames","Steel",x,0,4.91,.14,11.3,.22,-.045)
    box("ColumnGuards","Safety",x,-5.54,.48,.28,.36,.78)
    if 0<j<8: box("BayPartitions","Cladding",x,1.9,1.18,.12,7.5,2.18)
for i,drop in enumerate([.38,.64,4.67,.40,1.12,.36,4.67,.72]):
    x=(i-3.5)*6.18
    name=f"Shutter_{i+1:02}"
    box(name,"Door",x,-5.39,4.77-drop/2,5.99,.13,drop)
    for j in range(1,int(drop/.23)+1):
        box(name,"Door",x,-5.47,4.79-j*.23,5.98,.046,.046)
    box("BottomSeals","Rubber",x,-5.40,4.76-drop,5.99,.18,.065)
    box("Worktops","Steel",x,4.76,1.03,3.8,.84,.12)
    for dx in [-1.55,1.55]: box("Worktops","Steel",x+dx,4.76,.55,.16,.66,.95)
    box("TaskLights","Light",x,4.84,3.40,2.9,.24,.11)
    # Simple painted bay numerals on the fascia, readable without textures.
    digits=["bc","abged","abgcd","fgbc","afgcd","afgcde","abc","abcdefg"]
    segments={"a":(0,.17,.20,.035),"g":(0,0,.20,.035),"d":(0,-.17,.20,.035),"f":(-.105,.085,.034,.15),"b":(.105,.085,.034,.15),"e":(-.105,-.085,.034,.15),"c":(.105,-.085,.034,.15)}
    for seg in digits[i]:
        dx,dz,w,h=segments[seg]
        box("BayNumbers","Light",x+dx,-5.965,5.22+dz,w,.012,h)
mats={}
for (part, key),(vs,fs) in groups.items():
    if key not in mats:
        m=bpy.data.materials.new(key); m.diffuse_color=(*palette[key],1); m.roughness=.78
        m.use_nodes=True
        shader=m.node_tree.nodes.get("Principled BSDF")
        shader.inputs["Base Color"].default_value=(*palette[key],1)
        shader.inputs["Roughness"].default_value=.78
        mats[key]=m
    mesh=bpy.data.meshes.new(part); mesh.from_pydata(vs,[],fs); mesh.update()
    obj=bpy.data.objects.new(part,mesh); bpy.context.collection.objects.link(obj)
    mesh.materials.append(mats[key])
bpy.ops.export_scene.gltf(filepath=str(target),export_format="GLB",export_yup=True)
# Render only the delivered geometry; staging never enters the GLB.
scene=bpy.context.scene
scene.render.engine='CYCLES'; scene.cycles.samples=6
scene.world=bpy.data.worlds.new("Sky"); scene.world.use_nodes=True
scene.world.node_tree.nodes.get("Background").inputs[0].default_value=(.68,.76,.84,1)
bpy.ops.mesh.primitive_plane_add(size=500); floor=bpy.context.object
m=bpy.data.materials.new("Review ground"); m.diffuse_color=(.18,.15,.115,1); m.use_nodes=True; m.node_tree.nodes.get("Principled BSDF").inputs["Base Color"].default_value=m.diffuse_color; floor.data.materials.append(m); floor.location.z=-.012
bpy.ops.object.light_add(type='SUN'); sun=bpy.context.object; sun.rotation_euler=(.55,-.53,-.4); sun.data.energy=3; sun.data.angle=.15
bpy.ops.object.camera_add(); cam=bpy.context.object; scene.camera=cam; cam.data.type='ORTHO'
scene.render.resolution_x=1400; scene.render.resolution_y=660; scene.render.resolution_percentage=100
import tempfile
for label,pos,look,size in [('front',(23,-54,17),(0,0,1.8),56),('bays',(3,-22,4),(-5,0,2.2),21)]:
    cam.location=pos; cam.rotation_euler=(Vector(look)-cam.location).to_track_quat('-Z','Y').to_euler(); cam.data.ortho_scale=size
    scene.render.filepath=str(Path(tempfile.gettempdir())/f"PG_PitGarage_{label}.png")
    bpy.ops.render.render(write_still=True)
