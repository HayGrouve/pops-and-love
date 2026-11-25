# PROTOTYPE for HayGrouve/pops-and-love#26 (map #20). Throwaway: not part of the site.
#
# Renders one empty box "plate" in Blender (Cycles, headless): an open tray of card with an insert of die-cut holes, seen from
# above with an orthographic camera, on a transparent background with its own soft shadow (a shadow catcher under it).
# Called by scripts/prototypes/box-look.mjs, one call per picture:
#
#   blender --background --factory-startup --python scripts/prototypes/box-look-plate.py -- '<json>'
#
# json: { cols, rows, material: black|kraft|cream, seat: well|stick, tilt: degrees, width: px, samples, out: file.png,
#         tex: folder with the ambientCG textures, probe: slot index or null }
# With probe set, a ball that the camera can't see (but that casts shadow and blocks bounced light) sits in that slot, and only a
# square around it is rendered: divided by the empty plate, that is the ball's shadow sprite.
# Next to out it writes out.json: the picture's size, each slot's ball centre in px, the ball radius in px, the box's outline.
import bpy, json, math, sys
from mathutils import Vector

cfg = json.loads(sys.argv[sys.argv.index('--') + 1])
cols, rows = cfg['cols'], cfg['rows']

# ---- geometry, in cm. A pop is 4 cm across; it fills 90% of its cell (as in the #25 flow), cells are 0.26 cm apart.
R = 2.0
CELL = 2 * R / 0.9
GAP = 0.26
MARGIN = 0.12      # insert edge to the first cell
WALL = 0.55        # the tray's wall, folded double
RIM = 0.55         # wall top above the insert
DEPTH = 7.0        # the box below the insert (it holds the sticks)
seat = cfg['seat']
HOLE = 0.74 * R if seat == 'well' else 0.3          # well: the ball sits down in a round hole; stick: only the stick goes in
ZB = math.sqrt(R * R - HOLE * HOLE) if seat == 'well' else R   # ball centre above the insert's top
IW = cols * CELL + (cols - 1) * GAP + 2 * MARGIN
IH = rows * CELL + (rows - 1) * GAP + 2 * MARGIN
W, H = IW + 2 * WALL, IH + 2 * WALL
slots = [(-IW / 2 + MARGIN + CELL / 2 + i * (CELL + GAP), IH / 2 - MARGIN - CELL / 2 - j * (CELL + GAP))
         for j in range(rows) for i in range(cols)]

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

def cube(name, sx, sy, sz, loc):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.object
    o.name = name
    o.scale = (sx, sy, sz)
    bpy.ops.object.transform_apply(scale=True)
    return o

def boolean(target, cutter):
    m = target.modifiers.new('cut', 'BOOLEAN')
    m.operation, m.solver, m.object = 'DIFFERENCE', 'EXACT', cutter
    bpy.context.view_layer.objects.active = target
    bpy.ops.object.modifier_apply(modifier=m.name)
    bpy.data.objects.remove(cutter)

def bevel(o, width, segs):
    m = o.modifiers.new('bevel', 'BEVEL')
    m.width, m.segments, m.limit_method, m.angle_limit, m.harden_normals = width, segs, 'ANGLE', math.radians(40), False

# the tray: walls and floor
tray = cube('tray', W, H, DEPTH + RIM, (0, 0, (RIM - DEPTH) / 2))
boolean(tray, cube('hollow', W - 2 * WALL, H - 2 * WALL, DEPTH + RIM, (0, 0, (RIM - DEPTH) / 2 + 0.3)))
bevel(tray, 0.07, 3)
# the insert, flush inside the walls, with its holes
ins = cube('insert', IW - 0.01, IH - 0.01, 0.12, (0, 0, -0.06))
bpy.ops.mesh.primitive_cylinder_add(vertices=128, radius=HOLE, depth=1, location=(*slots[0], 0))
holes = bpy.context.object
for (x, y) in slots[1:]:
    bpy.ops.mesh.primitive_cylinder_add(vertices=128, radius=HOLE, depth=1, location=(x, y, 0))
    c = bpy.context.object
    holes.select_set(True)
    bpy.context.view_layer.objects.active = holes
    bpy.ops.object.join()
boolean(ins, holes)
bevel(ins, 0.015, 2)
# under each hole a card sleeve, open at both ends, and below them a dark board: an empty slot reads as a deep, round well
SLEEVE = 3.0
for k, (x, y) in enumerate(slots):
    bpy.ops.mesh.primitive_cylinder_add(vertices=128, radius=HOLE + 0.002, depth=SLEEVE, end_fill_type='NOTHING',
                                        location=(x, y, -0.12 - SLEEVE / 2))
    if k == 0:
        sleeves = bpy.context.object
    else:
        c = bpy.context.object
        sleeves.select_set(True)
        bpy.context.view_layer.objects.active = sleeves
        bpy.ops.object.join()
board = cube('board', IW - 0.02, IH - 0.02, 0.1, (0, 0, -0.12 - SLEEVE - 0.05))
for p in sleeves.data.polygons:   # only the round sleeves are smooth; the flat card stays flat (smoothing its n-gons streaks it)
    p.use_smooth = True

# the table it stands on: only its shadow shows (shadow catcher), the rest is transparent
bpy.ops.mesh.primitive_plane_add(size=400, location=(0, 0, -DEPTH))
ground = bpy.context.object
ground.is_shadow_catcher = True

if cfg.get('probe') is not None:
    x, y = slots[cfg['probe']]
    bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=48, radius=R, location=(x, y, ZB))
    ball = bpy.context.object
    ball.visible_camera = False
    ball.visible_glossy = False
    ball.visible_transmission = False
    bpy.ops.object.shade_smooth()
    m = bpy.data.materials.new('ball')
    m.use_nodes = True
    m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.6, 0.55, 0.5, 1)
    ball.data.materials.append(m)

# ---- the card
def card(kind):
    m = bpy.data.materials.new(kind)
    m.use_nodes = True
    nt = m.node_tree
    N, Lk = nt.nodes, nt.links
    bsdf = N['Principled BSDF']
    tc = N.new('ShaderNodeTexCoord')
    mp = N.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (1 / 12, 1 / 12, 1 / 12)    # one texture tile is about 12 cm of card
    Lk.new(tc.outputs['Object'], mp.inputs['Vector'])
    src = 'Paper006' if kind == 'kraft' else 'Paper001'
    def img(suffix, colour):
        t = N.new('ShaderNodeTexImage')
        t.image = bpy.data.images.load(f"{cfg['tex']}/{src}/{src}_2K-JPG_{suffix}.jpg")
        t.image.colorspace_settings.name = 'sRGB' if colour else 'Non-Color'
        t.projection, t.projection_blend = 'BOX', 0.3
        Lk.new(mp.outputs['Vector'], t.inputs['Vector'])
        return t
    col, nrm, rgh = img('Color', True), img('NormalGL', False), img('Roughness', False)
    nm = N.new('ShaderNodeNormalMap')
    Lk.new(nrm.outputs['Color'], nm.inputs['Color'])
    Lk.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
    tint = N.new('ShaderNodeMix')
    tint.data_type, tint.blend_type = 'RGBA', 'MULTIPLY'
    tint.inputs['Factor'].default_value = 1
    Lk.new(col.outputs['Color'], tint.inputs['A'])
    Lk.new(tint.outputs['Result'], bsdf.inputs['Base Color'])
    rmap = N.new('ShaderNodeMapRange')
    Lk.new(rgh.outputs['Color'], rmap.inputs['Value'])
    Lk.new(rmap.outputs['Result'], bsdf.inputs['Roughness'])
    if kind == 'black':      # soft-touch black board: a faint velvet sheen, almost no gloss
        tint.inputs['B'].default_value = (0.0055, 0.0040, 0.0047, 1)
        nm.inputs['Strength'].default_value = 0.25
        rmap.inputs['To Min'].default_value, rmap.inputs['To Max'].default_value = 0.7, 0.85
        bsdf.inputs['Specular IOR Level'].default_value = 0.2
        bsdf.inputs['Sheen Weight'].default_value = 0.08
        bsdf.inputs['Sheen Roughness'].default_value = 0.4
        bsdf.inputs['Sheen Tint'].default_value = (0.55, 0.45, 0.48, 1)
    elif kind == 'kraft':    # unbleached kraft board
        tint.inputs['B'].default_value = (0.62, 0.44, 0.29, 1)
        nm.inputs['Strength'].default_value = 0.35
        rmap.inputs['To Min'].default_value, rmap.inputs['To Max'].default_value = 0.75, 0.95
        bsdf.inputs['Specular IOR Level'].default_value = 0.3
    else:                    # cream board
        tint.inputs['B'].default_value = (0.80, 0.70, 0.55, 1)
        nm.inputs['Strength'].default_value = 0.25
        rmap.inputs['To Min'].default_value, rmap.inputs['To Max'].default_value = 0.65, 0.9
        bsdf.inputs['Specular IOR Level'].default_value = 0.35
    return m

mat = card(cfg['material'])
for o in (tray, ins, sleeves):
    o.data.materials.append(mat)
dark = bpy.data.materials.new('dark')
dark.use_nodes = True
dark.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.012, 0.009, 0.010, 1)
dark.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.9
board.data.materials.append(dark)

# ---- light: a soft key from the upper left, high (as the guide's pops are lit), and an even, dim fill from the room
el, az = math.radians(cfg.get('el', 60)), math.radians(125)   # az measured from +x (right) towards +y (the box's back, up the picture)
to_light = Vector((math.cos(el) * math.cos(az), math.cos(el) * math.sin(az), math.sin(el)))
bpy.ops.object.light_add(type='SUN')
sun = bpy.context.object
sun.data.energy = cfg.get('sun', 3.2)
sun.data.angle = math.radians(cfg.get('soft', 40))
sun.rotation_euler = (-to_light).to_track_quat('-Z', 'Y').to_euler()
world = bpy.data.worlds.new('room')
scene.world = world
world.use_nodes = True
world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.30, 0.27, 0.27, 1)
world.node_tree.nodes['Background'].inputs['Strength'].default_value = cfg.get('fill', 0.35)

# ---- camera: orthographic, tilted forward by `tilt` (0 = straight down), framed on the box plus room for its shadow
t = math.radians(cfg.get('tilt', 0))
bpy.ops.object.camera_add()
cam = bpy.context.object
scene.camera = cam
cam.data.type = 'ORTHO'
cam.data.sensor_fit = 'HORIZONTAL'
cam.rotation_euler = (t, 0, 0)
right, up = Vector((1, 0, 0)), Vector((0, math.cos(t), math.sin(t)))
fwd = Vector((0, math.sin(t), -math.cos(t)))
corners = [Vector((sx * W / 2, sy * H / 2, z)) for sx in (-1, 1) for sy in (-1, 1) for z in (RIM, -DEPTH)]
xs, ys = [c.dot(right) for c in corners], [c.dot(up) for c in corners]
PAD = 0.07 * W
x0, x1, y0, y1 = min(xs) - PAD, max(xs) + PAD * 1.25, min(ys) - PAD * 1.4, max(ys) + PAD   # more room right and below: the shadow
cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
cam.location = right * cx + up * cy - fwd * 100
cam.data.ortho_scale = x1 - x0
cam.data.clip_end = 400
r = scene.render
r.resolution_x = cfg['width']
r.resolution_y = round(cfg['width'] * (y1 - y0) / (x1 - x0))
r.resolution_percentage = 100
r.film_transparent = True
r.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = cfg.get('samples', 128)
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 6
scene.cycles.seed = 7
scene.view_settings.view_transform = 'Standard'
scene.view_settings.look = 'None'
scene.view_settings.exposure = cfg.get('exposure', 0)
r.image_settings.file_format = 'PNG'
r.image_settings.color_mode = 'RGBA'
r.image_settings.color_depth = '16'

Wp, Hp = r.resolution_x, r.resolution_y
def px(p):
    return [(p.dot(right) - x0) / (x1 - x0) * Wp, (y1 - p.dot(up)) / (y1 - y0) * Hp]
balls = [px(Vector((x, y, ZB))) for (x, y) in slots]
rpx = R / (x1 - x0) * Wp
top = [px(Vector((sx * W / 2, sy * H / 2, RIM))) for sx, sy in ((-1, 1), (1, 1), (1, -1), (-1, -1))]
meta = {'width': Wp, 'height': Hp, 'ballR': rpx, 'balls': balls, 'rim': top,
        'box': [min(p[0] for p in top), min(p[1] for p in top), max(p[0] for p in top), max(px(c)[1] for c in corners)],
        'cmPerPx': (x1 - x0) / Wp, 'seat': seat, 'ballZ': ZB}

if cfg.get('probe') is not None:   # only the square around the probe ball (2.6 radii each way, more right and below)
    bx, by = balls[cfg['probe']]
    S = cfg.get('probeHalf', 2.6) * rpx
    r.use_border, r.use_crop_to_border = True, False
    r.border_min_x, r.border_max_x = max(0, (bx - S) / Wp), min(1, (bx + S) / Wp)
    r.border_max_y, r.border_min_y = min(1, 1 - (by - S) / Hp), max(0, 1 - (by + S) / Hp)

r.filepath = cfg['out']
bpy.ops.render.render(write_still=True)
with open(cfg['out'].rsplit('.', 1)[0] + '.json', 'w') as f:
    json.dump(meta, f)
print('wrote', cfg['out'], Wp, 'x', Hp)
