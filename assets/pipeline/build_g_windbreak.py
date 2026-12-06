"""Build both windbreak trees, pack their 512 px leaf card, and render a scale review."""
import json
from math import cos, pi, sin
from pathlib import Path
from random import Random
from struct import pack, unpack_from
from tempfile import TemporaryDirectory

import bpy
import numpy as np
from mathutils import Vector


ROOT = Path(__file__).resolve().parents[2]
MODEL = ROOT / "viewer/bug_viewer/public/models/ENV_Windbreak.glb"
REVIEW = ROOT / "docs/keyart/g_windbreak.png"


def leaf_texture(directory):
    """Paint pointed blades and fine twigs into one repeatable RGBA atlas."""
    rng = Random(45)
    size = 512
    axis = np.linspace(-1, 1, size, dtype=np.float32)
    x, y = np.meshgrid(axis, axis)
    pixels = np.zeros((size, size, 4), dtype=np.float32)
    grain = np.random.default_rng(45).uniform(.87, 1.13, x.shape)

    def blade(cx, cy, length, width, angle, tint):
        u = ((x - cx) * cos(angle) + (y - cy) * sin(angle)) / length
        v = ((y - cy) * cos(angle) - (x - cx) * sin(angle)) / width
        profile = np.maximum(0, 1 - u**2)**.84
        mask = (abs(u) < 1) & (abs(v) < profile * (1 + .08 * np.sin(u * 26)))
        fold = np.where(v > 0, 1.12, .89) + .19 * np.exp(-abs(v) * 16)
        light = grain * fold * (1 + .16 * u)
        pixels[mask, :3] = light[mask, None] * tint
        pixels[mask, 3] = 1

    # Soft sage interiors, lighter young tips, and uneven openings at the edge.
    greens = [(.25, .35, .11), (.34, .44, .15), (.41, .47, .19),
              (.20, .31, .13), (.47, .52, .21), (.28, .39, .17)]
    shoots = [(-.06, -.27, -2.58), (.13, -.17, -.32), (-.12, -.07, 3.09),
              (.13, .03, .32), (-.09, .18, 2.34), (.04, .24, 1.07),
              (-.03, -.35, -1.45)]
    for cx, cy, angle in shoots:
        blade(cx, cy, .49, .016, angle, (.24, .22, .12))
        for index in range(11):
            t = -.23 + index * .065
            for side in (-1, 1):
                a = angle + side * rng.uniform(.43, 1.12)
                length = rng.uniform(.09, .18) * (1 - .45 * max(t, 0))
                bx = cx + cos(angle)*t + cos(a)*length*.66
                by = cy + sin(angle)*t + sin(a)*length*.66
                blade(bx, by, length, length*rng.uniform(.28, .46), a, rng.choice(greens))
    image = bpy.data.images.new("WindbreakLeaves", width=size, height=size, alpha=True)
    image.pixels.foreach_set(pixels.ravel())
    image.filepath_raw = str(Path(directory) / "WindbreakLeaves.png")
    image.file_format = "PNG"
    image.save()
    image.pack()
    return image


def material(name, color):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value = (*color, 1)
    shader.inputs["Roughness"].default_value = .86
    return mat


def leaf_material(image):
    mat = material("Leaf", (.30, .40, .14))
    mat.use_backface_culling = False
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    shader = nodes["Principled BSDF"]
    texture = nodes.new("ShaderNodeTexImage")
    texture.image = image
    links.new(texture.outputs["Color"], shader.inputs["Base Color"])
    links.new(texture.outputs["Alpha"], shader.inputs["Alpha"])
    return mat


class Tree:
    def __init__(self, seed):
        self.rng = Random(seed)
        self.vertices, self.faces, self.leaf_faces = [], [], set()

    def branch(self, start, end, base, tip, sides=5):
        start, end = Vector(start), Vector(end)
        axis = (end - start).normalized()
        u = axis.cross(Vector((1, 0, 0))).normalized()
        v = axis.cross(u)
        offset = len(self.vertices)
        for point, radius in ((start, base), (end, tip)):
            self.vertices.extend(point + radius * (u*cos(i*2*pi/sides) + v*sin(i*2*pi/sides))
                                 for i in range(sides))
        for i in range(sides):
            j = (i+1) % sides
            self.faces.append(tuple(offset+k for k in (i, j, j+sides, i+sides)))

    def foliage(self, center, width, height):
        center = Vector(center)
        yaw = self.rng.uniform(0, pi)
        for angle in (yaw, yaw + pi/3, yaw + 2*pi/3):
            u = Vector((cos(angle), sin(angle), self.rng.uniform(-.22, .22))).normalized() * width/2
            v = Vector((-sin(angle)*.26, cos(angle)*.26, 1)).normalized() * height/2
            offset = len(self.vertices)
            self.vertices.extend([center-u-v, center+u-v, center+u+v, center-u+v])
            self.leaf_faces.add(len(self.faces))
            self.faces.append(tuple(range(offset, offset+4)))

    def object(self, name, width, height, bark, leaf):
        # Keep the origin at the trunk and the requested bounds, including the ragged cards.
        x_min, x_max = min(v.x for v in self.vertices), max(v.x for v in self.vertices)
        y_min, y_max = min(v.y for v in self.vertices), max(v.y for v in self.vertices)
        z_extent = max(v.z for v in self.vertices)
        vertices = [(v.x * width/(2*(x_max if v.x >= 0 else -x_min)),
                     v.y * width/(2*(y_max if v.y >= 0 else -y_min)),
                     max(0, v.z) * height/z_extent)
                    for v in self.vertices]
        data = bpy.data.meshes.new(name)
        data.from_pydata(vertices, [], self.faces)
        data.materials.append(bark)
        data.materials.append(leaf)
        uv = data.uv_layers.new(name="LeafUV")
        for polygon in data.polygons:
            if polygon.index in self.leaf_faces:
                polygon.material_index = 1
                for loop, point in zip(polygon.loop_indices, ((0, 0), (1, 0), (1, 1), (0, 1))):
                    uv.data[loop].uv = point
            else:
                polygon.use_smooth = True
        data.update()
        data.calc_loop_triangles()
        assert len(data.loop_triangles) <= 1500
        print(f"{name}: {len(data.loop_triangles)} triangles", flush=True)
        obj = bpy.data.objects.new(name, data)
        bpy.context.collection.objects.link(obj)
        return obj


def tall_poplar(bark, leaf):
    tree = Tree(120)
    trunk = [(0, 0, 0), (.045, -.03, 1.53), (-.08, .04, 4.6), (.07, -.06, 7.9), (0, .02, 10.8)]
    radii = [.16, .125, .075, .038, .007]
    for i in range(len(trunk)-1):
        tree.branch(trunk[i], trunk[i+1], radii[i], radii[i+1], 7)
    for level in range(19):
        t = level / 18
        z = 2.03 + t * 8.58
        radius = .22 + .81 * sin(pi * (.13 + .87*t))**.8
        for j in range(5 if t < .84 else 3):
            angle = (j/5 + level*.38)*2*pi + tree.rng.uniform(-.22, .22)
            reach = radius * tree.rng.uniform(.56, 1.02)
            lift = tree.rng.uniform(-.20, .26)
            tip = (cos(angle)*reach, sin(angle)*reach, z+lift)
            tree.foliage(tip, .38 + .65*(1-t), tree.rng.uniform(.82, 1.32)*(1-.44*t))
            if j % 2 == 0:
                tree.branch((0, 0, z-.63), tip, .038*(1-.73*t), .005)
        for side in (-1, 1):
            angle = level*2.4 + side*pi/2
            center = (.42*radius*cos(angle), .42*radius*sin(angle), z+side*.09)
            tree.foliage(center, .37 + .62*(1-t), .61 + .52*(1-t))
    return tree.object("WB_TALL", 3, 11, bark, leaf)


def bushy_salt_cedar(bark, leaf):
    tree = Tree(93)
    for i in range(7):
        a = i * 2*pi/7
        r = tree.rng.uniform(.52, 1.53)
        elbow = (.54*r*cos(a), .54*r*sin(a), tree.rng.uniform(.75, 1.28))
        tip = (r*cos(a), r*sin(a), tree.rng.uniform(2.38, 4.05))
        tree.branch((.09*cos(a), .09*sin(a), 0), elbow, .083, .047)
        tree.branch(elbow, tip, .048, .012)
        for branch in (-1, 1):
            turn = a + branch*.43
            end = (r*1.44*cos(turn), r*1.44*sin(turn), tip[2]-.72)
            tree.branch(Vector(elbow).lerp(Vector(tip), .38), end, .027, .005)
    for level in range(10):
        t = level / 9
        z = .58 + t * 3.88
        envelope = .66 + 1.42 * sin(pi * (.18 + .82*t))**.72
        for i in range(10 if t < .8 else 6):
            a = (i/10 + level*.43)*2*pi + tree.rng.uniform(-.24, .24)
            r = envelope * tree.rng.uniform(.38, 1)
            center = (r*cos(a), r*sin(a), z+tree.rng.uniform(-.19, .22))
            tree.foliage(center, tree.rng.uniform(.79, 1.47), tree.rng.uniform(.76, 1.28))
    return tree.object("WB_BUSHY", 5, 5, bark, leaf)


def export(tall, bushy):
    for obj in (tall, bushy):
        obj.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(MODEL), export_format="GLB", use_selection=True)

    # Blender may export the Principled alpha input as BLEND. Force glTF alpha
    # testing on the leaf cards so instanced foliage does not need sorting.
    glb = MODEL.read_bytes()
    json_size = unpack_from("<I", glb, 12)[0]
    header = json.loads(glb[20:20+json_size])
    leaf = next(m for m in header["materials"] if m["name"] == "Leaf")
    leaf.update(alphaMode="MASK", alphaCutoff=.5, doubleSided=True)
    text = json.dumps(header, ensure_ascii=False, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    binary = glb[20+json_size:]
    MODEL.write_bytes(pack("<4sII", b"glTF", 2, 20+len(text)+len(binary))
                      + pack("<I4s", len(text), b"JSON") + text + binary)


def render(tall, bushy):
    tall.location.x, bushy.location.x = -3.3, 2.65
    bpy.ops.mesh.primitive_cube_add(size=1, location=(5.95, -.18, .9))
    box = bpy.context.object
    box.scale = (.65, .65, 1.8)
    box.data.materials.append(material("ScaleBox", (.34, .38, .41)))
    bpy.ops.mesh.primitive_plane_add(size=200, location=(0, 0, -.013))
    bpy.context.object.data.materials.append(material("ReviewGround", (.57, .57, .57)))
    scene = bpy.context.scene
    scene.world = bpy.data.worlds.new("ReviewSky")
    scene.world.use_nodes = True
    scene.world.node_tree.nodes["Background"].inputs[0].default_value = (.58, .58, .58, 1)
    bpy.ops.object.light_add(type="SUN", rotation=(.42, -.56, -.35))
    bpy.context.object.data.energy = 2
    bpy.context.object.data.angle = .16
    bpy.ops.object.camera_add(location=(10, -24, 10))
    camera = bpy.context.object
    camera.rotation_euler = (Vector((.63, 0, 5.45))-camera.location).to_track_quat("-Z", "Y").to_euler()
    camera.data.type = "ORTHO"
    camera.data.ortho_scale = 15.8
    scene.camera = camera
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 16
    scene.cycles.use_denoising = True
    scene.cycles.transparent_max_bounces = 32
    scene.render.resolution_x, scene.render.resolution_y = 1450, 1120
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = str(REVIEW)
    bpy.ops.render.render(write_still=True)


bpy.ops.wm.read_factory_settings(use_empty=True)
with TemporaryDirectory() as directory:
    leaves = leaf_material(leaf_texture(directory))
    bark = material("Bark", (.19, .137, .095))
    tall, bushy = tall_poplar(bark, leaves), bushy_salt_cedar(bark, leaves)
    export(tall, bushy)
    render(tall, bushy)
