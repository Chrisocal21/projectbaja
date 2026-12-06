"""Export three unbranded camping vehicles with Blender in background mode."""
from math import cos, pi, sin
from pathlib import Path

import bpy

MODELS = Path(__file__).resolve().parents[2] / "viewer/bug_viewer/public/models"


def material(name, rgb, metallic=0, roughness=.65):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value = (*rgb, 1)
    shader.inputs["Metallic"].default_value = metallic
    shader.inputs["Roughness"].default_value = roughness
    return mat


class Batch:
    def __init__(self):
        self.vertices = []
        self.faces = []

    def shape(self, vertices, faces):
        offset = len(self.vertices)
        self.vertices.extend(vertices)
        self.faces.extend(tuple(offset + i for i in face) for face in faces)

    def rings(self, rings):
        n = len(rings[0])
        sides = [(r*n+i, r*n+(i+1)%n, (r+1)*n+(i+1)%n, (r+1)*n+i)
                 for r in range(len(rings)-1) for i in range(n)]
        end = (len(rings)-1)*n
        self.shape([v for ring in rings for v in ring],
                   [tuple(reversed(range(n))), *sides, tuple(range(end, end+n))])

    def box(self, center, size):
        x, y, z = center
        a, b, c = (d / 2 for d in size)
        self.rings([[(x-a, y-b, h), (x+a, y-b, h), (x+a, y+b, h), (x-a, y+b, h)]
                    for h in (z-c, z+c)])

    def body(self, stations, bevel):
        # Increasing Blender Y points toward the rear (glTF -Z).
        rings = []
        for y, half, bottom, top in stations:
            rings.append([(x, y, z) for x, z in [
                (-half+bevel, bottom), (-half, bottom+bevel), (-half, top-bevel),
                (-half+bevel, top), (half-bevel, top), (half, top-bevel),
                (half, bottom+bevel), (half-bevel, bottom),
            ]])
        self.rings(rings)

    def wheel(self, x0, x1, y, z, radius, ring_radii):
        self.rings([[(x, y+r*radius*cos(2*pi*i/12), z+r*radius*sin(2*pi*i/12))
                     for i in range(12)] for x, r in zip((x0, (x0+x1)/2, x1), ring_radii)])

    def object(self, name, mat):
        data = bpy.data.meshes.new(name)
        data.from_pydata(self.vertices, [], self.faces)
        data.materials.append(mat)
        data.update()
        obj = bpy.data.objects.new(name, data)
        bpy.context.collection.objects.link(obj)
        return obj


def build(kind):
    body, windows, trim, stripes, tires, hubs, head, tail = (Batch() for _ in range(8))
    if kind == "RV":
        width, length, radius, axles = 2.6, 9, .49, (-2.90, 2.90)
        side, bottom, roof = 1.27, .66, 3.22
        body.body([(-4.42, 1.17, .75, 2.65), (-4.04, side, bottom, roof),
                   (4.14, side, bottom, roof), (4.43, 1.21, .75, 3.08)], .16)
        side_windows = [(-3.43, 1.08, 2.27, .69), (-1.77, 1.15, 2.37, .54),
                        (.14, 1.54, 2.37, .64), (2.56, 1.65, 2.37, .64)]
        windows.shape([(-1.02,-4.425,2.10),(1.02,-4.425,2.10),
                       (1.04,-4.264,2.92),(-1.04,-4.264,2.92)], [(0,1,2,3)])
        trim.box((0, .85, 3.32), (.92, 1.26, .20))
        trim.box((0, 4.43, 2.50), (1.33, .02, .55))
    elif kind == "CamperTrailer":
        width, length, radius, axles = 2.6, 6, .38, (.40, 1.28)
        side, bottom, roof = 1.28, .59, 2.64
        body.body([(-1.94, 1.00, .72, 2.35), (-1.57, side, bottom, roof),
                   (2.64, side, bottom, roof), (2.96, 1.12, .70, 2.39)], .18)
        side_windows = [(-.81, 1.07, 1.96, .56), (1.58, 1.30, 1.96, .57)]
        # Two drawbar arms converge at the front coupling.
        trim.shape([(-.78,-1.66,.36),(-.60,-1.66,.36),(.08,-2.88,.36),(-.10,-2.88,.36),
                    (-.78,-1.66,.46),(-.60,-1.66,.46),(.08,-2.88,.46),(-.10,-2.88,.46)],
                   [(0,1,2,3),(7,6,5,4),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)])
        trim.shape([(.60,-1.66,.36),(.78,-1.66,.36),(.10,-2.88,.36),(-.08,-2.88,.36),
                    (.60,-1.66,.46),(.78,-1.66,.46),(.10,-2.88,.46),(-.08,-2.88,.46)],
                   [(0,1,2,3),(7,6,5,4),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)])
        trim.box((0,-2.9,.43), (.23,.20,.13))
        trim.box((0, .36, 2.73), (.75, .82, .18))
        windows.box((0, 2.97, 1.92), (1.38, .025, .51))
    else:
        width, length, radius, axles = 2, 5.2, .39, (-1.54, 1.48)
        side, bottom, roof = .975, .49, 2.26
        body.body([(-2.53, .84, .57, 1.04), (-2.24, .94, bottom, 1.16),
                   (-1.33, side, bottom, roof-.12), (-.91, side, bottom, roof),
                   (2.28, side, bottom, roof), (2.53, .89, .60, roof-.13)], .12)
        side_windows = [(-1.07, .76, 1.67, .49), (.10, 1.13, 1.72, .51),
                        (1.46, 1.09, 1.72, .51)]
        windows.shape([(-.73,-2.03,1.42),(.73,-2.03,1.42),
                       (.82,-1.43,2.075),(-.82,-1.43,2.075)], [(0,1,2,3)])
        for x in (-.40, .40):
            windows.box((x, 2.54, 1.69), (.70, .035, .54))

    # Thin side panels sit on the body surface. The paint remains tintable.
    for sign in (-1, 1):
        for y, span, z, height in side_windows:
            windows.box((sign*(side+.006), y, z), (.012, span, height))
        stripes.box((sign*(side+.004), .52 if kind == "CamperTrailer" else .20, (roof+bottom)*.48),
                    (.010, length - (2.15 if kind == "CamperTrailer" else 1.25), .13))
        for y in axles:
            outer = width / 2 - .012
            x0, x1 = sorted((sign*(outer-.23), sign*outer))
            tires.wheel(x0, x1, y, radius, radius, (.92, 1, .92))
            cap0, cap1 = sorted((sign*outer, sign*(width/2)))
            hubs.wheel(cap0, cap1, y, radius, radius*.48, (1, 1, 1))
        tail.box((sign*(width/2-.29), length/2-.025, .86), (.20,.03,.16))
        if kind != "CamperTrailer":
            head.box((sign*(width/2-.36), -length/2+.055, .90), (.34,.04,.15))
    trim.box((0, length/2-.065, .53), (width-.12, .13, .15))
    if kind != "CamperTrailer":
        trim.box((0, -length/2+.065, .56), (width-.12, .13, .16))
        trim.box((0, -length/2+.078, .90), (width*.36, .075, .20))
    for batch, name, color, metal, roughness in [
        (body, "BodyPaint", (.76,.73,.63), .03,.43),
        (windows, "WindowGlass", (.068,.10,.115), .27,.22),
        (trim, "Hardware", (.19,.21,.21), .52,.54),
        (stripes, "CoachStripe", (.19,.27,.28), .04,.56),
        (tires, "Rubber", (.029,.027,.025), 0,.93),
        (hubs, "WheelHubs", (.34,.35,.35), .58,.48),
        (head, "Headlamps", (.75,.72,.54), .12,.31),
        (tail, "TailLights", (.52,.052,.026), .09,.30),
    ]:
        if batch.faces:
            yield batch.object(name, material(name, color, metal, roughness))


for kind in ("RV", "CamperTrailer", "Van"):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    objects = list(build(kind))
    count = 0
    for obj in objects:
        obj.select_set(True)
        obj.data.calc_loop_triangles()
        count += len(obj.data.loop_triangles)
    if count > 1500:
        raise ValueError(f"{kind} has {count} triangles")
    bpy.ops.export_scene.gltf(filepath=str(MODELS / f"PG_{kind}.glb"),
                             export_format="GLB", use_selection=True)
    print(f"PG_{kind}.glb: {count} triangles")
