"""Export six El Centro storefronts and render them together for scale review."""
from pathlib import Path

import bpy
from mathutils import Vector


ROOT = Path(__file__).resolve().parents[2]
MODELS = ROOT / "viewer/bug_viewer/public/models"
REVIEW = ROOT / "docs/keyart/g_storefronts.png"


def material(name, rgb, roughness=.69, metallic=0):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*rgb, 1)
    mat.use_nodes = True
    shader = mat.node_tree.nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value = (*rgb, 1)
    shader.inputs["Roughness"].default_value = roughness
    shader.inputs["Metallic"].default_value = metallic
    return mat


class Batch:
    def __init__(self):
        self.vertices = []
        self.faces = []

    def shape(self, points, faces):
        # Author in exported coordinates: x across, y up, z toward the street.
        offset = len(self.vertices)
        self.vertices.extend((x, -z, y) for x, y, z in points)
        self.faces.extend(tuple(offset+i for i in face) for face in faces)

    def slab(self, left, right, section):
        n = len(section)
        self.shape([(x, y, z) for x in (left, right) for y, z in section],
                   [tuple(reversed(range(n))), tuple(range(n, 2*n)),
                    *((i, (i+1)%n, (i+1)%n+n, i+n) for i in range(n))])

    def box(self, left, right, bottom, top, back, front):
        self.slab(left, right, [(bottom, back), (top, back), (top, front), (bottom, front)])

    def pane(self, a, b, low, high, z, rear=False):
        self.shape([(a, low, z), (b, low, z), (b, high, z), (a, high, z)],
                   [(3, 2, 1, 0) if rear else (0, 1, 2, 3)])

    def object(self, name, mat):
        data = bpy.data.meshes.new(name)
        data.from_pydata(self.vertices, [], self.faces)
        data.materials.append(mat)
        data.update()
        obj = bpy.data.objects.new(name, data)
        bpy.context.collection.objects.link(obj)
        return obj


def wall_with_openings(batch, left, right, bottom, top, back, front, holes):
    """Split one wall into headers, sills, and piers around disjoint openings."""
    edge = left
    for a, b, low, high in holes:
        if a > edge:
            batch.box(edge, a, bottom, top, back, front)
        if low > bottom:
            batch.box(a, b, bottom, low, back, front)
        if high < top:
            batch.box(a, b, high, top, back, front)
        edge = b
    if edge < right:
        batch.box(edge, right, bottom, top, back, front)


def frame(batch, a, b, low, high, back, front, width=.075, rear=False):
    inside = [(a+width, low+width), (b-width, low+width),
              (b-width, high-width), (a+width, high-width)]
    outside = [(a, low), (b, low), (b, high), (a, high)]
    fascia, reveal = (back, front) if rear else (front, back)
    points = [(x, y, z) for ring, z in ((outside, fascia), (inside, fascia), (inside, reveal))
              for x, y in ring]
    faces = [(r+i, r+(i+1)%4, r+4+(i+1)%4, r+4+i) for r in (0, 4) for i in range(4)]
    batch.shape(points, [face[::-1] if rear else face for face in faces])


def storefront(width, stories, mats):
    batches = {name: Batch() for name in mats}
    wall, trim, glass, door, sign, awning, roof, metal = batches.values()
    half, wall_height = width/2, (5.0 if stories == 1 else 7.6)
    lo, hi = -half+.22, half-.22
    wall.box(-half, lo, 0, wall_height, -8, 8)
    wall.box(hi, half, 0, wall_height, -8, 8)
    roof.box(lo, hi, wall_height-.18, wall_height, -7.76, 7.76)

    # A real entry alcove. Glass is inset and only the display bays reach the street.
    entry = .68
    for a, b in ((lo+.20, -entry-.12), (entry+.12, hi-.20)):
        wall.box(a, b, 0, .50, 7.68, 8)
        trim.box(a, b, .08, .16, 7.98, 8.02)
        trim.box(a, b, .41, .50, 7.68, 8.04)
        glass.pane(a, b, .50, 3.0, 7.88)
        for edge in (a, b-.065):
            trim.box(edge, edge+.065, .5, 3, 7.86, 7.99)
        for j in range(1, 3 if width == 12 else 2):
            center = a + (b-a)*j/(3 if width == 12 else 2)
            trim.box(center-.034, center+.034, .5, 3, 7.86, 7.97)
        trim.box(a, b, 2.46, 2.52, 7.86, 7.98)

    for a, b in ((lo, lo+.20), (hi-.20, hi)):
        trim.box(a, b, 0, 3, 7.70, 8)
        trim.box(a-.035, b+.035, 0, .16, 7.65, 8.04)
        trim.box(a-.035, b+.035, 2.83, 3.0, 7.65, 8.04)
    for a, b in ((-entry-.12, -entry), (entry, entry+.12)):
        wall.box(a, b, 0, 3, 7.0, 8)
    roof.box(-entry, entry, 0, .04, 7.0, 8)
    wall.box(-entry, entry, 2.31, 3, 6.76, 7)
    for a, b in ((-entry, -.5), (.5, entry)):
        wall.box(a, b, .04, 2.31, 6.76, 7)
    frame(door, -.57, .57, .04, 2.31, 6.88, 7.04, .07)
    glass.pane(-.5, .5, .04, 2.24, 7)
    door.box(-.5, .5, .04, .22, 6.97, 7.04)
    metal.box(.25, .43, .96, 1.015, 7.00, 7.08)
    glass.pane(-.53, .53, 2.44, 2.83, 7.03)
    frame(trim, -.56, .56, 2.40, 2.87, 7.00, 7.07, .035)

    wall.box(lo, hi, 3, 4.64, 7.72, 8)
    sign.box(-half+.50, half-.50, 3.3, 4.1, 8, 8.1)
    # Folded front valance is part of the awning, so it hides with the canopy.
    awning.slab(-half+.30, half-.30, [(2.94, 8), (3, 8), (2.62, 9.60),
                (2.44, 9.60), (2.44, 9.54), (2.57, 9.54)])

    if stories == 2:
        count = {8: 3, 10: 3, 12: 4}[width]
        spacing = (width-.7)/count
        centers = [(i-(count-1)/2)*spacing for i in range(count)]
        holes = [(x-.81, x+.81, 4.93, 6.65) for x in centers]
        wall_with_openings(wall, lo, hi, 4.64, wall_height, 7.74, 8, holes)
        trim.box(lo, hi, 4.41, 4.52, 7.96, 8.075)
        for a, b, low, high in holes:
            frame(trim, a, b, low, high, 7.81, 8.01)
            glass.pane(a+.075, b-.075, low+.075, high-.075, 7.84)
            trim.box(a-.10, b+.10, low-.065, low+.015, 7.74, 8.10)
            trim.box(a-.055, b+.055, high-.025, high+.10, 7.92, 8.045)
            trim.box(a+.075, b-.075, low+.84, low+.89, 7.84, 7.98)
    else:
        wall.box(lo, hi, 4.64, wall_height, 7.72, 8)

    parapet = {8: .60, 10: .80, 12: .92}[width]
    if width == 8:
        caps = [(lo, hi, parapet)]
    else:
        mid = width*(.30 if stories == 1 else .36)
        caps = [(lo, -mid, parapet-.24), (-mid, mid, parapet), (mid, hi, parapet-.24)]
    for a, b, above in caps:
        wall.box(a, b, wall_height, wall_height+above-.09, 7.62, 8)
        trim.box(a, b, wall_height+above-.09, wall_height+above, 7.56, 8.08)
    trim.box(lo, hi, wall_height-.15, wall_height-.025, 7.88, 8.09)

    # Back elevation. Sink the downspout into a service recess so the rear
    # of the building stays at -8 m and adjoining lots can butt against it.
    rear_door = (-1.43, -.39, 0, 2.19)
    rear_window = (1.14, 2.34, 3.01, 3.63)
    pipe = hi-.37
    wall_with_openings(wall, lo, hi, 0, wall_height, -8, -7.76,
                       [rear_door, rear_window, (pipe-.13, pipe+.13, .16, wall_height-.26)])
    a, b, low, high = rear_door
    frame(trim, a, b, low, high, -8, -7.79, .055, rear=True)
    door.box(a+.055, b-.055, 0, high-.055, -7.90, -7.83)
    metal.box(b-.23, b-.12, 1.0, 1.04, -7.94, -7.90)
    a, b, low, high = rear_window
    frame(trim, a, b, low, high, -8, -7.78, .055, rear=True)
    glass.pane(a+.055, b-.055, low+.055, high-.055, -7.88, rear=True)
    wall.box(pipe-.13, pipe+.13, .16, wall_height-.26, -7.79, -7.72)
    metal.box(pipe-.043, pipe+.043, .19, wall_height-.40, -7.98, -7.86)
    metal.box(pipe-.063, pipe+.063, wall_height-.47, wall_height-.26, -8, -7.77)
    metal.box(pipe-.058, pipe+.058, .16, .32, -8, -7.83)

    unit = -half*.43
    metal.box(unit-.61, unit+.61, wall_height, wall_height+.08, -2.16, -.95)
    metal.box(unit-.54, unit+.54, wall_height+.08, wall_height+.55, -2.08, -1.03)

    return [batch.object(name, mats[name]) for name, batch in batches.items()]


def build():
    mats = {
        "WallPaint": material("WallPaint", (.79, .79, .77)),
        "Trim": material("Trim", (.87, .86, .83)),
        "Glass": material("Glass", (.075, .125, .153), .28, .16),
        "Door": material("Door", (.16, .14, .105)),
        "SignBoard": material("SignBoard", (.061, .070, .073)),
        "Awning": material("Awning", (.81, .81, .80), .90),
        "Roof": material("Roof", (.27, .28, .29), .91),
        "Metal": material("Metal", (.29, .32, .32), .5, .45),
    }
    models = []
    for stories in (1, 2):
        for width in (8, 10, 12):
            bpy.ops.object.select_all(action="DESELECT")
            name = f"ELC_Store{stories}_{width}m"
            objects = storefront(width, stories, mats)
            triangles = 0
            for obj in objects:
                obj.select_set(True)
                obj.data.calc_loop_triangles()
                triangles += len(obj.data.loop_triangles)
            if triangles > 1200:
                raise ValueError(f"{name} has {triangles} triangles")
            bpy.ops.export_scene.gltf(filepath=str(MODELS/f"{name}.glb"),
                                     export_format="GLB", use_selection=True)
            for obj in objects:
                obj.name = f"{name}_{obj.name}"
                obj.data.name = f"{name}_{obj.data.name}"
            models.append((width, objects))
            print(f"{name}: {triangles} triangles", flush=True)
    return models


def render(models):
    # Show examples of in-game tinting without baking the palette into the GLBs.
    paint = [(.52,.37,.23), (.63,.55,.41), (.39,.50,.45),
             (.60,.49,.35), (.61,.36,.28), (.53,.55,.57)]
    canvas = [(.18,.29,.29), (.44,.16,.095), (.44,.36,.21),
              (.18,.26,.33), (.27,.32,.20), (.36,.16,.13)]
    cursor = -34
    for i, (width, objects) in enumerate(models):
        for obj in objects:
            obj.location.x = cursor+width/2
            if obj.data.materials[0].name == "WallPaint":
                obj.data.materials[0] = material(f"ReviewPaint{i}", paint[i])
            elif obj.data.materials[0].name == "Awning":
                obj.data.materials[0] = material(f"ReviewCanvas{i}", canvas[i], .90)
        cursor += width+1.35
    bpy.ops.mesh.primitive_cube_add(size=1, location=(cursor-.08, -8.9, .9))
    scale_box = bpy.context.object
    scale_box.scale = (.65, .65, 1.8)
    scale_box.data.materials.append(material("ReviewScale", (.33, .37, .41)))
    bpy.ops.mesh.primitive_plane_add(size=300, location=(0, 0, -.015))
    bpy.context.object.data.materials.append(material("ReviewGround", (.59, .59, .59)))
    scene = bpy.context.scene
    scene.world = bpy.data.worlds.new("ReviewSky")
    scene.world.use_nodes = True
    scene.world.node_tree.nodes["Background"].inputs[0].default_value = (.60, .60, .60, 1)
    bpy.ops.object.light_add(type="SUN", rotation=(.48, -.46, -.34))
    bpy.context.object.data.energy = 2.1
    bpy.context.object.data.angle = .13
    bpy.ops.object.camera_add(location=(29, -63, 22))
    camera = bpy.context.object
    camera.rotation_euler = (Vector((1.8, -1.4, 2.5))-camera.location).to_track_quat("-Z", "Y").to_euler()
    camera.data.type = "ORTHO"
    camera.data.ortho_scale = 76
    scene.camera = camera
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 12
    scene.cycles.use_denoising = True
    scene.render.resolution_x, scene.render.resolution_y = 2400, 940
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = str(REVIEW)
    bpy.ops.render.render(write_still=True)


bpy.ops.wm.read_factory_settings(use_empty=True)
render(build())
