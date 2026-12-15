"""Blender 4.3 master. Run from the repo root with
blender -b --factory-startup -t 4 --python-exit-code 1 -P tools/model-torch.py
The game consumes only the baked strip. Each stage occupies a 320 x 960 cell.
"""
from pathlib import Path
from math import sin, cos, pi, tau
import bpy

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 8
scene.cycles.use_denoising = False
scene.cycles.max_bounces = 1
scene.render.film_transparent = True
scene.render.resolution_x = 1920
scene.render.resolution_y = 960
scene.render.resolution_percentage = 100
scene.view_settings.view_transform = 'Standard'
scene.render.image_settings.color_mode = 'RGBA'
scene.render.filepath = str(Path(__file__).resolve().parent.parent / 'art-source/weapon/torch.png')
bpy.ops.object.camera_add(location=(0,-35,3.5),rotation=(pi/2-.09967,0,0))
scene.camera = bpy.context.object
scene.camera.data.type = 'ORTHO'
scene.camera.data.ortho_scale = 21.6

# Stylised studio reflections, evaluated on the surface normal of the curved
# enamel, bevels, raised inlay and stones. Works from any camera direction.
def enamel(name, stops):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    link = mat.node_tree.links.new
    normal = nodes.new('ShaderNodeNewGeometry')
    gain = nodes.new('ShaderNodeVectorMath')
    gain.operation = 'DOT_PRODUCT'
    gain.inputs[1].default_value = (.88,.08,.45)
    link(normal.outputs['Normal'], gain.inputs[0])
    level = nodes.new('ShaderNodeMath')
    level.operation = 'MULTIPLY_ADD'
    level.inputs[1].default_value = .5
    level.inputs[2].default_value = .5
    link(gain.outputs['Value'],level.inputs[0])
    ramp = nodes.new('ShaderNodeValToRGB')
    r = ramp.color_ramp
    r.elements.remove(r.elements[1])
    for index,(x,h) in enumerate(stops):
        elem = r.elements.new(x) if index else r.elements[0]
        elem.position = x
        elem.color = [pow(int(h[i:i+2],16)/255,2.2) for i in (0,2,4)]+[1]
    link(level.outputs[0],ramp.inputs[0])
    light = nodes.new('ShaderNodeEmission')
    link(ramp.outputs[0], light.inputs[0])
    link(light.outputs[0],nodes['Material Output'].inputs['Surface'])
    return mat

def metal(name,colors):
    return enamel(name,zip([0,.065,.096,.14,.255,.31,.337,.37,.47,.65,.74,.84,.902,.916,1],colors.split()))

ruby = metal('Vermilion lacquer','250721 760e2f ff8850 bd1431 e32232 ff6148 fff6ce ff6d54 ed1230 8e0424 550b27 c81f2c ff6542 810e22 390921')
gold = metal('Sun gold','49202a a9480a ffee68 f08c16 ffb817 fffb85 fffff1 fffed3 ffc429 e9810c 943412 ffbb14 fff58a a3400a 592218')
silver = metal('Cloud silver','2b1946 614b87 c5c6eb 8f82ac e6eeff fdfcff ffffff ffffff f6e6ec b593ad 635486 a9b9dd f8faff 6d587f 332741')
ice = metal('Frosted jade','112743 164669 6ff3ee 2a8b98 53edf5 bffffe ffffff efffff 82fff4 18bcd4 155a86 22dcf5 99ffe1 0072a5 2a204d')
jade = metal('Kingfisher','02192b 005446 77ffc8 0ac37c 55ffc8 d3ffe2 ffffff deffec 35ffc9 05a998 005369 13cb82 a3ffca 068278 111b43')
ink = enamel('Plum lining',[(0,'270e27'),(1,'48102c')])
ember = enamel('Coal',[(0,'006aff'),(.42,'1afaff'),(.5,'eeffff'),(1,'79ffff')])

def mesh(name,verts,faces,mat,smooth=True):
    geo = bpy.data.meshes.new(name)
    geo.from_pydata(verts,[],faces)
    geo.update()
    obj = bpy.data.objects.new(name,geo)
    collection.objects.link(obj)
    obj.location.x = center
    obj.data.materials.append(mat)
    for face in geo.polygons:
        face.use_smooth = smooth
    return obj

def lathe(name,profile,mat,n=96):
    verts = [(r*sin(tau*i/n),-r*cos(tau*i/n),z) for z,r in profile for i in range(n)]
    faces = []
    for j in range(len(profile)-1):
        for i in range(n):
            a,b = j*n+i,j*n+(i+1)%n
            faces.append((a,b,b+n,a+n))
    return mesh(name,verts,faces,mat)

def band(z,r,height,mat,lip=.04):
    a,b = z-height/2,z+height/2
    k = min(height/4,lip)
    lathe('Chamfer',[(a,r-lip),(a+k,r),(a+k*1.3,r),(b-k*1.3,r),(b-k,r),(b,r-lip)],mat)

def radius(z):
    return .535+.038*(z+2.2)

# Raised ribbon with a variable bevel. Local x is measured as arc length
# around the tapered body so cloud tips continue around the back.
def scroll(samples,mat,offset=0,angle=0,depth=.042):
    n = 9
    verts = []
    for i,(x,z,w) in enumerate(samples):
        x0,z0,_ = samples[max(i-1,0)]
        x1,z1,_ = samples[min(i+1,len(samples)-1)]
        d = max(.0001,((x1-x0)**2+(z1-z0)**2)**.5)
        for j in range(n):
            t = j/(n-1)*2-1
            v = z+(x1-x0)/d*w*t
            a = angle+(x-(z1-z0)/d*w*t)/radius(v)
            r = radius(v)+offset+depth*min(1,w*10)*(1-abs(t)**3)
            verts.append((r*sin(a),-r*cos(a),v))
    faces = [(i,i+n,i+n+1,i+1) for i in range(len(verts)-n) if i%n!=n-1]
    mesh('Cloud relief',verts,faces,mat)

def cloud(z,sign,scale,mat,angle):
    pts=[]
    for i in range(100):
        t = i/99
        a = -pi*.46+t*tau*1.21
        r = (.65*(1-t)**1.38+.015)*scale
        pts.append((((cos(a)*r)-.12)*sign,z+sin(a)*r,(.17*(1-t)**.65+.003)*scale))
    x,y,w = pts[0]
    tail = [(x-sign*(1-u)*1.74*scale,y-(1-u)*(.63+.33*(1-u))*scale,w*(.55+.45*u)) for u in [i/40 for i in range(40)]]
    scroll(tail+pts,mat,.005,angle)

def stone(z,r,w,mat):
    # Lozenge-cut centre with a deep enamel shadow and a bright metal bezel.
    for shift,s,finish in [(0,1.2,ink),(.035,1.12,gold),(.08,.85,mat)]:
        h = w*s*1.27
        b = w*s
        verts=[(b*sin(i*pi/4),-r-shift,z+h*cos(i*pi/4)) for i in range(8)]
        verts += [(b*.58*sin(i*pi/4),-r-shift-.094,z+h*.55*cos(i*pi/4)) for i in range(8)]
        verts.append((-.05,-r-shift-.13,z+.02))
        mesh('Star cut',verts,[(i,i+8,8+(i+1)%8,(i+1)%8) for i in range(8)]+[(8+i,16,8+(i+1)%8) for i in range(8)],finish,False)

for stage in range(1,7):
    collection = bpy.data.collections.new('Relay %02d'%stage)
    scene.collection.children.link(collection)
    center = (stage-3.5)*3.6
    rim = silver if stage<4 else gold
    inlay = [silver,silver,ice,silver,gold,gold][stage-1]
    body = ruby if stage<=4 else jade if stage==5 else gold
    lathe('Lacquer', [(-4.89,.001),(-4.89,.37),(-4.86,.42),(-4.78,.46),(-4.55,.46),
                      (-3.99,.428),(-3,.45),(-2.18,.536),(4.47,radius(4.47)),(4.78,.8)], body)
    band(-4.81,.461,.15,ink)
    band(-4.8,.468,.095,rim)
    band(-2.26,.56,.73,ink)
    band(-2.26,.58,.64,rim)
    band(4.52,.845,.43,ink)
    band(4.54,.859,.338,rim)
    lathe('Rim',[(4.67,.85),(4.72,.81),(4.73,.688),(4.69,.66)],rim)
    lathe('Fire',[(4.69,.66),(4.75,.55),(4.79,.001)],ember)
    for index,h in enumerate([-.34,1.36,3.15]):
        cloud(h,1,[.71,.97,.84][index],inlay,[.18,.04,-.18][index])
        cloud(h-.85,-1,.5,inlay,.22)
        cloud(h,1,.74,inlay,pi)
    if stage>=2:
        for z in [-4.52,-2.77,-1.71,4.15]:
            band(z,max(.47,radius(z)+.055),.095,gold if stage>=3 else silver)
        for i in range(3):
            cloud(.19+i*1.78,-1,.52,rim,1.84)
        stone(-2.26,.573,.235,ice if stage==3 else ruby)
    if stage>=3:
        for z in [-3.95,-3.7,-3.45,-3.2]:
            band(z,.48,.068,rim)
        for z in [3.85,-1.45]:
            band(z,radius(z)+.077,.253,rim)
            band(z,radius(z)+.09,.114,ice if stage<5 else ruby)
        stone(3.86,.923,.32,ruby if stage>=5 else ice)
    if stage>=4:
        # Twin gold volutes curl outwards at the crown.
        for side in (-1,1):
            for lift,factor in [(0,1),(-.48,.69)]:
                path=[]
                for j in range(75):
                    t=j/74
                    a=-2.32+t*8.88
                    rr=.55*factor*(1-t)**1.01
                    path.append((side*(.98*factor+rr*cos(a)),-.42+rr*.35,4.28+lift+rr*sin(a),(.18-.15*t)*factor))
                curve=bpy.data.curves.new('Ruyi','CURVE')
                curve.dimensions='3D'
                curve.bevel_depth=1
                curve.bevel_resolution=4
                spline=curve.splines.new('POLY')
                spline.points.add(len(path)-1)
                for point,(x,y,z,w) in zip(spline.points,path):
                    point.co=(x,y,z,1)
                    point.radius=w
                obj=bpy.data.objects.new('Ruyi',curve)
                collection.objects.link(obj)
                obj.location.x=center
                obj.data.materials.append(gold)
    if stage>=5:
        for z in [-4.38,2.25,2.44]:
            band(z,max(.48,radius(z)+.066),.104,gold)
        stone(2.32,.818,.205,ruby)
    if stage==6:
        for z in [-3.54,-.06,1.72]:
            band(z,max(.476,radius(z)+.02),.31,ruby)
        stone(-.09,.708,.178,ruby)

bpy.ops.render.render(write_still=True)
