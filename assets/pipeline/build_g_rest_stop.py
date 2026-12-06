"""Export El Centro highway rest-stop props and render their scale comparison."""
from math import ceil
from pathlib import Path

import bpy
from mathutils import Vector


ROOT = Path(__file__).resolve().parents[2]
MODELS = ROOT / "viewer/bug_viewer/public/models"
REVIEW = ROOT / "docs/keyart/g_rest_stop.png"
FRONT, REAR, RIGHT, LEFT = (0, 1), (0, -1), (1, 0), (-1, 0)


def material(name, color, roughness=.75, metallic=0):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    mat.use_nodes = True
    shader = mat.node_tree.nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value = (*color, 1)
    shader.inputs["Roughness"].default_value = roughness
    shader.inputs["Metallic"].default_value = metallic
    return mat


class Batch:
    def __init__(self):
        self.vertices = []
        self.faces = []

    def shape(self, vertices, faces, normal=FRONT):
        nx, nz = normal
        start = len(self.vertices)
        # Draw in exported metres with +Y up and rotate each elevation into Blender.
        self.vertices.extend((x*nz+z*nx, x*nx-z*nz, y) for x, y, z in vertices)
        self.faces.extend(tuple(start+i for i in face) for face in faces)

    def rings(self, start, end, normal=FRONT):
        n = len(start)
        self.shape(start+end, [tuple(reversed(range(n))), tuple(range(n, 2*n)),
                               *((i, (i+1)%n, (i+1)%n+n, i+n) for i in range(n))], normal)

    def box(self, x0, x1, y0, y1, z0, z1, normal=FRONT):
        corners = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
        self.rings([(x, y, z0) for x, y in corners],
                   [(x, y, z1) for x, y in corners], normal)

    def quad(self, x0, x1, y0, y1, depth, normal=FRONT):
        self.shape([(x0, y0, depth), (x1, y0, depth),
                    (x1, y1, depth), (x0, y1, depth)], [(0, 1, 2, 3)], normal)

    def beam(self, start, finish, width, thickness=None):
        a, b = Vector(start), Vector(finish)
        axis = (b-a).normalized()
        guide = Vector((1, 0, 0)) if abs(axis.y) > .9 else Vector((0, 1, 0))
        u = axis.cross(guide).normalized()*width/2
        v = axis.cross(u).normalized()*(thickness or width)/2
        corners = [-u-v, u-v, u+v, -u+v]
        self.rings([a+p for p in corners], [b+p for p in corners])

    def object(self, name, mat):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.vertices, [], self.faces)
        mesh.materials.append(mat)
        mesh.update()
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.collection.objects.link(obj)
        return obj


def block_joints(trim, left, right, height, depth, normal=FRONT, door_centers=()):
    """Draw staggered mortar joints on the exterior face with two triangles per strip."""
    course, block, joint = .32, .65, .012
    for row in range(ceil(height/course)):
        low, high = row*course, min((row+1)*course, height)
        spans = [(left, right)]
        if door_centers and low < 2.20:
            a, b = door_centers
            spans = [(left, a-.585), (a+.585, b-.585), (b+.585, right)]
        for a, b in spans:
            if row > 0:
                trim.quad(a, b, low-joint/2, low+joint/2, depth, normal)
            x = left + block*(.5 if row % 2 else 1)
            while x < b:
                if x > a+joint:
                    trim.quad(x-joint/2, x+joint/2, low+joint/2, high-joint/2, depth, normal)
                x += block


def restroom():
    mats = {
        "WallPaint": material("WallPaint", (.77, .74, .67), .92),
        "Roof": material("Roof", (.31, .32, .29), .89),
        "Door": material("Door", (.14, .22, .24), .65),
        "SignBoard": material("SignBoard", (.075, .15, .22), .67),
        "Trim": material("Trim", (.59, .56, .49), .86),
        "Metal": material("Metal", (.42, .45, .46), .38, .58),
    }
    parts = {name: Batch() for name in mats}
    wall, roof, door, sign, trim, metal = parts.values()
    centers = (-1.6, 1.6)
    for a, b in ((-3.5, -2.15), (-1.05, 1.05), (2.15, 3.5)):
        wall.box(a, b, 0, 3.2, 1.78, 2)
    for center in centers:
        a, b = center-.55, center+.55
        wall.box(a, b, 2.20, 3.2, 1.78, 2)
        door.box(a, b, 0, 2.2, 1.88, 1.95)
        for x in (a, b):
            metal.box(x-.030, x+.030, 0, 2.24, 1.94, 2.025)
        metal.box(a, b, 2.175, 2.24, 1.94, 2.025)
        metal.box(b-.215, b-.070, 1.02, 1.075, 1.95, 2.035)
        metal.quad(a+.06, b-.06, .04, .135, 1.952)

        # Leave access at either end of each freestanding privacy wall.
        wall.box(center-.70, center+.70, 0, 1.94, 2.72, 2.88)
        roof.box(center-.70, center+.70, 1.94, 2, 2.70, 2.90)
        block_joints(trim, center-.70, center+.70, 1.94, 2.881)
    block_joints(trim, -3.5, 3.5, 3.2, 2.001, door_centers=centers)
    for normal, span, depth, vents in (
        (REAR, 3.5, 2, (-2.15, 0, 2.15)),
        (LEFT, 1.78, 3.5, (-.83, .83)),
        (RIGHT, 1.78, 3.5, (-.83, .83)),
    ):
        wall.box(-span, span, 0, 3.2, depth-.22, depth, normal)
        block_joints(trim, -span, span, 3.2, depth+.001, normal)
        for center in vents:
            # Dark recess covers the wall and the angled metal louvers sit forward of it.
            door.quad(center-.34, center+.34, 2.59, 2.96, depth+.012, normal)
            for i in range(3):
                height = 2.65 + .104*i
                metal.shape([(center-.29, height, depth+.056), (center+.29, height, depth+.056),
                             (center+.29, height+.041, depth+.014), (center-.29, height+.041, depth+.014)],
                            [(0, 1, 2, 3)], normal)
    roof.box(-3.8, 3.8, 3.2, 3.40, -2.3, 2.3)
    sign.box(-1.8, 1.8, 2.45, 2.95, 2, 2.074)

    # Wall fountain: apron, shallow basin surround, stop and spout.
    metal.box(-.17, .17, .67, .87, 2, 2.29)
    metal.box(-.30, .30, .85, .99, 2, 2.40)
    metal.box(-.30, -.247, .99, 1.035, 2, 2.40)
    metal.box(.247, .30, .99, 1.035, 2, 2.40)
    metal.box(-.247, .247, .99, 1.035, 2.347, 2.40)
    metal.box(-.247, .247, .99, 1.045, 2, 2.056)
    metal.box(.19, .235, 1.015, 1.135, 2.062, 2.112)
    metal.box(.13, .235, 1.105, 1.135, 2.070, 2.108)
    return parts, mats


def ramada():
    mats = {"Wood": material("Wood", (.34, .22, .127), .90),
            "Roof": material("Roof", (.27, .14, .084), .70, .30)}
    wood, roof = Batch(), Batch()

    def roof_height(z):
        return 3.30-.12*z

    def sheet(x0, x1, drop, thickness):
        def profile(z):
            top = roof_height(z)-drop
            return [(x0, top-thickness, z), (x1, top-thickness, z), (x1, top, z), (x0, top, z)]
        roof.rings(profile(-2.5), profile(2.5))

    sheet(-4, 4, .021, .075)
    for i in range(17):
        x = -.025 + (i-8)*.465
        sheet(x, x+.05, 0, .023)

    for x in (-3.4, 3.4):
        for z in (-1.8, 1.8):
            y = roof_height(z)-.09
            wood.box(x-.105, x+.105, 0, y-.12, z-.105, z+.105)
            inward_x = x - (.64 if x > 0 else -.64)
            inward_z = z - (.64 if z > 0 else -.64)
            wood.beam((x, y-.71, z), (inward_x, y-.15, z), .119)
            wood.beam((x, y-.71, z), (x, roof_height(inward_z)-.24, inward_z), .119)
        wood.beam((x, roof_height(2.31)-.168, 2.31),
                  (x, roof_height(-2.31)-.168, -2.31), .16)
    for z in (-1.8, 0, 1.8):
        y = roof_height(z)-.17
        wood.box(-3.83, 3.83, y-.08, y+.08, z-.09, z+.09)
    return {"Wood": wood, "Roof": roof}, mats


def picnic_table():
    mats = {"Wood": material("Wood", (.37, .245, .144), .89),
            "Metal": material("Metal", (.138, .157, .15), .53, .48)}
    wood, metal = Batch(), Batch()
    for i in range(4):
        z = -.40+i*.2015
        width = .1955
        wood.box(-1.10, 1.10, .695, .75, z, z+width)
    for side in (-1, 1):
        for a, b in ((.515, .651), (.659, .8)):
            z0, z1 = sorted((side*a, side*b))
            wood.box(-1.1, 1.1, .399, .45, z0, z1)
    for x in (-.76, .76):
        for side in (-1, 1):
            metal.beam((x, .04, side*.55), (x, .68, side*.205), .061)
            z0, z1 = sorted((side*.48, side*.62))
            metal.box(x-.085, x+.085, 0, .035, z0, z1)
        metal.box(x-.039, x+.039, .349, .403, -.772, .772)
        metal.box(x-.045, x+.045, .638, .696, -.373, .373)
        metal.beam((x, .368, 0), (x*.20, .655, 0), .048)
    return {"Wood": wood, "Metal": metal}, mats


def export(name, model, limit):
    parts, mats = model
    bpy.ops.object.select_all(action="DESELECT")
    objects = []
    triangles = 0
    for key, part in parts.items():
        obj = part.object(key, mats[key])
        obj.select_set(True)
        obj.data.calc_loop_triangles()
        triangles += len(obj.data.loop_triangles)
        objects.append(obj)
    if triangles > limit:
        raise ValueError(f"{name} has {triangles} triangles, above its limit of {limit}")
    bpy.ops.export_scene.gltf(filepath=str(MODELS/f"{name}.glb"),
                             export_format="GLB", use_selection=True)
    for obj in objects:
        obj.name = obj.data.name = f"{name}_{obj.name}"
    for key, mat in mats.items():
        mat.name = f"{name}_{key}"
    print(f"{name}: {triangles} triangles", flush=True)
    return objects


def render(models):
    for objects, x in zip(models, (-5.9, 3.1, 9.65)):
        for obj in objects:
            obj.location.x = x
    bpy.ops.mesh.primitive_cube_add(size=1, location=(11.75, 0, .9))
    scale = bpy.context.object
    scale.scale = (.62, .62, 1.8)
    scale.data.materials.append(material("ScaleBox", (.34, .38, .42)))
    bpy.ops.mesh.primitive_plane_add(size=200, location=(0, 0, -.013))
    bpy.context.object.data.materials.append(material("ReviewGround", (.59, .59, .59)))
    scene = bpy.context.scene
    scene.world = bpy.data.worlds.new("ReviewSky")
    scene.world.use_nodes = True
    scene.world.node_tree.nodes["Background"].inputs[0].default_value = (.61, .61, .61, 1)
    bpy.ops.object.light_add(type="SUN", rotation=(.58, -.54, -.31))
    bpy.context.object.data.energy = 2.2
    bpy.context.object.data.angle = .14
    bpy.ops.object.camera_add(location=(11, -24, 10))
    camera = bpy.context.object
    camera.rotation_euler = (Vector((1.2, -.24, 1.60))-camera.location).to_track_quat("-Z", "Y").to_euler()
    camera.data.type = "ORTHO"
    camera.data.ortho_scale = 25.2
    scene.camera = camera
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 16
    scene.cycles.use_denoising = True
    scene.render.resolution_x, scene.render.resolution_y = 1920, 800
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = str(REVIEW)
    bpy.ops.render.render(write_still=True)


bpy.ops.wm.read_factory_settings(use_empty=True)
render([export("RS_Restroom", restroom(), 1200),
        export("RS_Ramada", ramada(), 600),
        export("RS_PicnicTable", picnic_table(), 300)])
