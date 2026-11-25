# The empty box for "Create your box" (#33 slice 3, look decided in #26), rendered in Blender (Cycles, headless): a matte black
# card tray with a thick insert of die-cut holes, seen straight down with an orthographic camera, on a transparent background
# with its own soft shadow on the table (a shadow catcher under it). scripts/box-pops.mjs calls it once per picture:
#
#   blender --background --factory-startup --python scripts/box-picture.py -- '<json>'
#
# json: { cols, rows, width: px, samples, out: file.png, tex: folder holding Paper001/, pass, probe: slot index }
#   pass  'picture' the empty box, whole picture
#         'shadow'  a ball in slot `probe` that the camera can't see but that casts shadow and blocks bounced light; only a
#                   square around it is rendered. Divided by 'picture', that is the shadow one pop casts into and around its hole.
#         'contact' the same ball, visible, plain white;
#         'alone'   that ball with nothing else in the scene. 'contact' over 'alone' is how much the insert around it darkens
#                   the ball where it goes into the hole (the contact shadow, added to the rim image).
# Next to out it writes out.json: the picture's size, each slot's ball centre in px, the ball and hole radii in px, the box's
# outline in px.
#
# The pop is a 4 cm ball pushed down into a hole a little narrower than itself (HOLE), so the insert's lip hides the edge of
# the ball all round: from straight above, a ball that sits IN its hole, not on the board.
import bpy, json, math, sys
from mathutils import Vector, Matrix

cfg = json.loads(sys.argv[sys.argv.index('--') + 1])
cols, rows = cfg['cols'], cfg['rows']
PASS = cfg.get('pass', 'picture')

# ---- geometry, in cm. A pop is 4 cm across; it fills 90% of its cell (as in the #25 flow), cells are 0.26 cm apart.
R = 2.0
CELL = 2 * R / 0.9
GAP = 0.26
MARGIN = 0.14      # insert edge to the first cell
T = 0.25           # the insert: a board this thick
HOLE = 0.90 * R    # the die-cut hole, narrower than the ball: the lip overlaps the ball's edge
DISH, DISH_W = 0.12, 0.45   # round each hole the board is pressed down this deep, over this width
ZB = -math.sqrt(R * R - HOLE * HOLE)   # so the ball's centre sits this far below the insert's top
WALL = 0.6         # the tray's wall at the insert, folded double
RIM = 0.95         # wall top above the insert
DRAFT = math.radians(24)   # the inner wall leans out, so from above it shows: lit on the right and below, in shade top and left
DEPTH = 7.0        # the box below the insert (it holds the sticks)
IW = cols * CELL + (cols - 1) * GAP + 2 * MARGIN
IH = rows * CELL + (rows - 1) * GAP + 2 * MARGIN
W, H = IW + 2 * WALL, IH + 2 * WALL
# not quite square in its tray: the insert sits a hair off centre and turned a fraction of a degree
TURN, SHIFT = math.radians(0.12), Vector((0.02, -0.015, 0))
place = Matrix.Translation(SHIFT) @ Matrix.Rotation(TURN, 4, 'Z')
slots = [tuple((place @ Vector((-IW / 2 + MARGIN + CELL / 2 + i * (CELL + GAP), IH / 2 - MARGIN - CELL / 2 - j * (CELL + GAP), 0)))[:2])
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

def loft(name, rings):
    """A closed solid through rectangles [(w, h, z), ...], bottom to top."""
    verts, faces = [], []
    for w, h, z in rings:
        verts += [(-w / 2, -h / 2, z), (w / 2, -h / 2, z), (w / 2, h / 2, z), (-w / 2, h / 2, z)]
    for k in range(len(rings) - 1):
        a, b = 4 * k, 4 * (k + 1)
        for i in range(4):
            faces.append((a + i, a + (i + 1) % 4, b + (i + 1) % 4, b + i))
    faces += [(3, 2, 1, 0), tuple(range(4 * len(rings) - 4, 4 * len(rings)))]
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    return o

def apply(o, m):
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.modifier_apply(modifier=m.name)

def boolean(target, cutter):
    m = target.modifiers.new('cut', 'BOOLEAN')
    m.operation, m.solver, m.object = 'DIFFERENCE', 'EXACT', cutter
    apply(target, m)
    bpy.data.objects.remove(cutter)

def bevel(o, width, segs):
    m = o.modifiers.new('bevel', 'BEVEL')
    m.width, m.segments, m.limit_method, m.angle_limit, m.harden_normals = width, segs, 'ANGLE', math.radians(40), False
    apply(o, m)

def joined(objs):
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    return objs[0]

# the tray: straight walls below the insert, leaning out above it, the top folded over (a round bevel)
tray = cube('tray', W, H, DEPTH + RIM, (0, 0, (RIM - DEPTH) / 2))
# its four upright corners a little rounded (a folded box's corners are never sharp)
wt = tray.data.attributes.new('bevel_weight_edge', 'FLOAT', 'EDGE')
for e in tray.data.edges:
    a, b = (tray.data.vertices[i].co for i in e.vertices)
    wt.data[e.index].value = 1.0 if abs(a.x - b.x) < 1e-6 and abs(a.y - b.y) < 1e-6 else 0.0
m = tray.modifiers.new('round', 'BEVEL')
m.width, m.segments, m.limit_method = 0.3, 8, 'WEIGHT'
apply(tray, m)
lean = math.tan(DRAFT)
boolean(tray, loft('hollow', [(IW, IH, -DEPTH + 0.3), (IW, IH, 0),
                              (IW + 2 * RIM * lean, IH + 2 * RIM * lean, RIM),
                              (IW + 2 * (RIM + 1) * lean, IH + 2 * (RIM + 1) * lean, RIM + 1)]))
bevel(tray, 0.08, 6)
# where the folded walls meet, a fine seam runs across the wall top at each corner (a mitre, as on a real tray)
for sx in (-1, 1):
    for sy in (-1, 1):
        top_t = WALL - RIM * lean
        cx, cy = sx * (W / 2 - top_t / 2 - 0.02), sy * (H / 2 - top_t / 2 - 0.02)
        s = cube('seam', 0.014, 1.2 * top_t * math.sqrt(2), 0.12, (cx, cy, RIM))
        s.rotation_euler = (0, 0, math.radians(45 * sx * sy))
        bpy.context.view_layer.objects.active = s
        bpy.ops.object.transform_apply(rotation=True)
        boolean(tray, s)
# the insert with its holes; the lip of each hole is rounded a little (die-cut board, pressed)
ins = cube('insert', IW - 0.03, IH - 0.03, T, (0, 0, -T / 2))
ins.matrix_world = place @ ins.matrix_world
holes = []
for (x, y) in slots:
    bpy.ops.mesh.primitive_cylinder_add(vertices=160, radius=HOLE, depth=1, location=(x, y, 0))
    holes.append(bpy.context.object)
boolean(ins, joined(holes))
bevel(ins, 0.09, 4)
# under each hole a card sleeve, open at both ends, and below them a dark board: an empty slot reads as a deep, round hole
SLEEVE = 3.0
sl = []
for (x, y) in slots:
    bpy.ops.mesh.primitive_cylinder_add(vertices=160, radius=HOLE + 0.002, depth=SLEEVE, end_fill_type='NOTHING',
                                        location=(x, y, -T - SLEEVE / 2))
    sl.append(bpy.context.object)
sleeves = joined(sl)
for p in sleeves.data.polygons:   # only the round sleeves are smooth; the flat card stays flat (smoothing its n-gons streaks it)
    p.use_smooth = True
board = cube('board', IW - 0.04, IH - 0.04, 0.1, (0, 0, -T - SLEEVE - 0.05))

# no table: the box's shadow on the page is drawn by box-pops.mjs (soft, on all sides), so the picture is the box alone

# ---- the card: ambientCG Paper001 tinted to a soft-touch black, a faint velvet sheen, almost no gloss; and the wear that keeps
# it from looking computer-perfect: uneven tone across the board, the folds, corners and hole lips burnished a little paler in
# streaks along them (most at the box's corners), and on the insert the board's grey core showing on the cut lip of each hole.
def card(name, core=False, corners=False):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    N, Lk = nt.nodes, nt.links
    bsdf = N['Principled BSDF']
    tc = N.new('ShaderNodeTexCoord')
    mp = N.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (1 / 12, 1 / 12, 1 / 12)    # one texture tile is about 12 cm of card
    Lk.new(tc.outputs['Object'], mp.inputs['Vector'])
    def img(suffix, colour):
        t = N.new('ShaderNodeTexImage')
        t.image = bpy.data.images.load(f"{cfg['tex']}/Paper001/Paper001_2K-JPG_{suffix}.jpg")
        t.image.colorspace_settings.name = 'sRGB' if colour else 'Non-Color'
        t.projection, t.projection_blend = 'BOX', 0.3
        Lk.new(mp.outputs['Vector'], t.inputs['Vector'])
        return t
    col, nrm, rgh = img('Color', True), img('NormalGL', False), img('Roughness', False)
    nm = N.new('ShaderNodeNormalMap')
    nm.inputs['Strength'].default_value = 0.25
    Lk.new(nrm.outputs['Color'], nm.inputs['Color'])
    Lk.new(nm.outputs['Normal'], bsdf.inputs['Normal'])

    def math_node(op, a, b=None):
        n = N.new('ShaderNodeMath')
        n.operation = op
        for k, v in enumerate((a, b)):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                n.inputs[k].default_value = v
            else:
                Lk.new(v, n.inputs[k])
        return n.outputs[0]
    def noise(scale, detail, rough, vec=None):
        n = N.new('ShaderNodeTexNoise')
        n.inputs['Scale'].default_value = scale
        n.inputs['Detail'].default_value = detail
        n.inputs['Roughness'].default_value = rough
        Lk.new(vec if vec is not None else tc.outputs['Object'], n.inputs['Vector'])
        return n.outputs['Fac']
    def ramp(v, a, b):   # smoothstep of v from a to b
        n = N.new('ShaderNodeMapRange')
        n.interpolation_type = 'SMOOTHSTEP'
        Lk.new(v, n.inputs['Value'])
        n.inputs['From Min'].default_value, n.inputs['From Max'].default_value = a, b
        return n.outputs['Result']

    # tone: the paper's colour times black, times a slow +-7% drift across the board
    drift = math_node('ADD', math_node('MULTIPLY', noise(0.09, 2, 0.5), 1.1), 0.45)
    # rubbed edges: where the shading normal of a 0.04 cm round-over leaves the face normal, i.e. on folds and corners, broken up
    bev = N.new('ShaderNodeBevel')
    bev.inputs['Radius'].default_value = 0.04
    geo = N.new('ShaderNodeNewGeometry')
    dot = N.new('ShaderNodeVectorMath')
    dot.operation = 'DOT_PRODUCT'
    Lk.new(bev.outputs['Normal'], dot.inputs[0])
    Lk.new(geo.outputs['Normal'], dot.inputs[1])
    edge = math_node('MULTIPLY', ramp(math_node('SUBTRACT', 1, dot.outputs['Value']), 0.002, 0.03), ramp(noise(0.7, 3, 0.5), 0.4, 0.65))
    if corners:   # a box's corners take the most handling: its folds are rubbed palest there
        xyz0 = N.new('ShaderNodeSeparateXYZ')
        Lk.new(tc.outputs['Object'], xyz0.inputs['Vector'])
        near = math_node('MULTIPLY', ramp(math_node('ABSOLUTE', xyz0.outputs['X']), W / 2 - 3, W / 2),
                         ramp(math_node('ABSOLUTE', xyz0.outputs['Y']), H / 2 - 3, H / 2))
        edge = math_node('MINIMUM', math_node('ADD', edge, math_node('MULTIPLY', near, 0.8)), 1)
        edge = math_node('MULTIPLY', edge, ramp(math_node('SUBTRACT', 1, dot.outputs['Value']), 0.002, 0.03))
        # and the rolled top edge rubbed paler in broken lines along it, more so towards the corners
        pos = N.new('ShaderNodeSeparateXYZ')
        Lk.new(geo.outputs['Position'], pos.inputs['Vector'])
        fold = ramp(pos.outputs['Z'], RIM - 0.16, RIM - 0.02)
        streak = ramp(noise(0.9, 2, 0.5, geo.outputs['Position']), 0.38, 0.62)
        rub = math_node('MULTIPLY', fold, math_node('MAXIMUM', math_node('MULTIPLY', streak, 0.6), math_node('MULTIPLY', near, 0.9)))
        edge = math_node('MAXIMUM', edge, rub)
    wear = edge
    lift = math_node('ADD', math_node('MULTIPLY', wear, 5.0), 1)   # up to 6x paler where worn (still a dark grey)
    k = math_node('MULTIPLY', drift, lift)
    tint = N.new('ShaderNodeMix')
    tint.data_type, tint.blend_type = 'RGBA', 'MULTIPLY'
    tint.inputs['Factor'].default_value = 1
    Lk.new(col.outputs['Color'], tint.inputs['A'])
    scale_rgb = N.new('ShaderNodeVectorMath')
    scale_rgb.operation = 'SCALE'
    scale_rgb.inputs[0].default_value = (0.0055, 0.0040, 0.0047)
    Lk.new(k, scale_rgb.inputs['Scale'])
    Lk.new(scale_rgb.outputs['Vector'], tint.inputs['B'])
    if core:   # the board's grey core on the cut lip of each hole: where the face turns sideways
        sep = N.new('ShaderNodeSeparateXYZ')
        Lk.new(geo.outputs['Normal'], sep.inputs['Vector'])
        side = ramp(math_node('ABSOLUTE', sep.outputs['Z']), 0.9, 0.45)
        grey = N.new('ShaderNodeMix')
        grey.data_type = 'RGBA'
        Lk.new(math_node('MULTIPLY', side, ramp(noise(6, 3, 0.6), 0.2, 0.5)), grey.inputs['Factor'])
        Lk.new(tint.outputs['Result'], grey.inputs['A'])
        grey.inputs['B'].default_value = (0.035, 0.031, 0.029, 1)
        Lk.new(grey.outputs['Result'], bsdf.inputs['Base Color'])
        # and pressed down a little round each hole, where the pop was pushed through: a shallow dish, as a bump
        P = CELL + GAP
        def axis(coord, a0, sign, count):   # distance along one axis to the nearest slot centre
            off = math_node('MULTIPLY', math_node('SUBTRACT', coord, a0), sign)
            k = math_node('MINIMUM', math_node('MAXIMUM', math_node('ROUND', math_node('DIVIDE', off, P)), 0), count - 1)
            return math_node('SUBTRACT', off, math_node('MULTIPLY', k, P))
        xyz = N.new('ShaderNodeSeparateXYZ')
        Lk.new(tc.outputs['Object'], xyz.inputs['Vector'])
        dx = axis(xyz.outputs['X'], -IW / 2 + MARGIN + CELL / 2, 1, cols)
        dy = axis(xyz.outputs['Y'], IH / 2 - MARGIN - CELL / 2, -1, rows)
        d = math_node('SQRT', math_node('ADD', math_node('MULTIPLY', dx, dx), math_node('MULTIPLY', dy, dy)))
        bump = N.new('ShaderNodeBump')
        bump.inputs['Distance'].default_value = DISH
        Lk.new(ramp(d, HOLE, HOLE + DISH_W), bump.inputs['Height'])
        Lk.new(nm.outputs['Normal'], bump.inputs['Normal'])
        Lk.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    else:
        Lk.new(tint.outputs['Result'], bsdf.inputs['Base Color'])
    rmap = N.new('ShaderNodeMapRange')
    Lk.new(rgh.outputs['Color'], rmap.inputs['Value'])
    rmap.inputs['To Min'].default_value, rmap.inputs['To Max'].default_value = 0.7, 0.85
    Lk.new(math_node('SUBTRACT', rmap.outputs['Result'], math_node('MULTIPLY', wear, 0.3)), bsdf.inputs['Roughness'])
    bsdf.inputs['Specular IOR Level'].default_value = 0.2
    bsdf.inputs['Sheen Weight'].default_value = 0.08
    bsdf.inputs['Sheen Roughness'].default_value = 0.4
    bsdf.inputs['Sheen Tint'].default_value = (0.55, 0.45, 0.48, 1)
    return m

mat, mat_tray, mat_ins = card('card'), card('tray', corners=True), card('insert', core=True)
tray.data.materials.append(mat_tray)
sleeves.data.materials.append(mat)
ins.data.materials.append(mat_ins)
dark = bpy.data.materials.new('dark')
dark.use_nodes = True
dark.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.012, 0.009, 0.010, 1)
dark.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.9
board.data.materials.append(dark)

# ---- the probe ball, for the passes that need one
if PASS != 'picture':
    x, y = slots[cfg['probe']]
    bpy.ops.mesh.primitive_uv_sphere_add(segments=128, ring_count=64, radius=R, location=(x, y, ZB))
    ball = bpy.context.object
    bpy.ops.object.shade_smooth()
    m = bpy.data.materials.new('ball')
    m.use_nodes = True
    if PASS in ('contact', 'alone'):   # plain white, diffuse
        nt = m.node_tree
        nt.nodes.remove(nt.nodes['Principled BSDF'])
        d = nt.nodes.new('ShaderNodeBsdfDiffuse')
        d.inputs['Color'].default_value = (0.8, 0.8, 0.8, 1)
        nt.links.new(d.outputs['BSDF'], nt.nodes['Material Output'].inputs['Surface'])
    else:                              # a pop's mid tone, for the light it bounces
        m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.6, 0.45, 0.45, 1)
    ball.data.materials.append(m)
    if PASS == 'shadow':
        ball.visible_camera = False
        ball.visible_glossy = False
        ball.visible_transmission = False
    elif PASS == 'alone':
        for o in (tray, ins, sleeves, board):
            o.hide_render = True

# ---- light: a soft key from the upper left, high (as the guide's pops are lit), and an even, dim fill from the room
el, az = math.radians(cfg.get('el', 50)), math.radians(cfg.get('az', 125))   # az measured from +x (right) towards +y (the box's back, up the picture)
to_light = Vector((math.cos(el) * math.cos(az), math.cos(el) * math.sin(az), math.sin(el)))
bpy.ops.object.light_add(type='SUN')
sun = bpy.context.object
sun.data.energy = cfg.get('sun', 4.0)
sun.data.angle = math.radians(cfg.get('soft', 30))
sun.rotation_euler = (-to_light).to_track_quat('-Z', 'Y').to_euler()
world = bpy.data.worlds.new('room')
scene.world = world
world.use_nodes = True
world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.30, 0.27, 0.27, 1)
world.node_tree.nodes['Background'].inputs['Strength'].default_value = cfg.get('fill', 0.45)

# ---- camera: orthographic, straight down, framed on the box plus room for its shadow
bpy.ops.object.camera_add()
cam = bpy.context.object
scene.camera = cam
cam.data.type = 'ORTHO'
cam.data.sensor_fit = 'HORIZONTAL'
cam.rotation_euler = (0, 0, 0)
right, up = Vector((1, 0, 0)), Vector((0, 1, 0))
PAD = 0.07 * W
x0, x1, y0, y1 = -W / 2 - PAD, W / 2 + PAD * 1.15, -H / 2 - PAD * 1.25, H / 2 + PAD   # room for its shadow, a little more right and below
cam.location = Vector(((x0 + x1) / 2, (y0 + y1) / 2, 100))
cam.data.ortho_scale = x1 - x0
cam.data.clip_end = 400
r = scene.render
r.resolution_x = cfg['width']
r.resolution_y = round(cfg['width'] * (y1 - y0) / (x1 - x0))
r.resolution_percentage = 100
r.film_transparent = True
r.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = cfg.get('samples', 64)
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 6
scene.cycles.seed = 7
scene.view_settings.view_transform = 'Standard'
scene.view_settings.look = 'None'
r.image_settings.file_format = 'PNG'
r.image_settings.color_mode = 'RGBA'
r.image_settings.color_depth = '16'

Wp, Hp = r.resolution_x, r.resolution_y
def px(x, y):
    return [(x - x0) / (x1 - x0) * Wp, (y1 - y) / (y1 - y0) * Hp]
balls = [px(x, y) for (x, y) in slots]
rpx = R / (x1 - x0) * Wp
meta = {'width': Wp, 'height': Hp, 'ballR': rpx, 'holeR': HOLE / (x1 - x0) * Wp, 'balls': balls,
        'box': [*px(-W / 2, H / 2), *px(W / 2, -H / 2)], 'cmPerPx': (x1 - x0) / Wp}

if PASS != 'picture':   # only the square around the probe ball
    bx, by = balls[cfg['probe']]
    S = cfg['half'] * rpx
    r.use_border, r.use_crop_to_border = True, False
    r.border_min_x, r.border_max_x = max(0, (bx - S) / Wp), min(1, (bx + S) / Wp)
    r.border_max_y, r.border_min_y = min(1, 1 - (by - S) / Hp), max(0, 1 - (by + S) / Hp)

r.filepath = cfg['out']
bpy.ops.render.render(write_still=True)
with open(cfg['out'].rsplit('.', 1)[0] + '.json', 'w') as f:
    json.dump(meta, f)
print('wrote', cfg['out'], Wp, 'x', Hp)
