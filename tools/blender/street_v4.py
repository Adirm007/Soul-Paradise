"""Street furniture for v4. Run in Blender 4.5 in background mode.
Use -- --check to read back the shipped GLBs, or -- --family tradeSet to rebuild a family.
All dimensions are metres, front +Z. The spec gives placement envelopes, e.g. a rail
and locomotive share a nominal box. Register measured mesh bounds for placement.
"""
import hashlib
import json
from math import pi, tau, sin, cos
from pathlib import Path
import struct
import sys

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
OUT = ROOT / "web/world/scene-assets/models/street"
MANIFEST = HERE / "v4_manifests/street.json"
SPEC = ROOT / "docs/v4-map-overhaul/design-spec/data/assets.v4.json"
ROWS = [a for a in json.loads(SPEC.read_bytes())["assets"] if a["kit"] == "street"]
if "--check" not in sys.argv:
    sys.dont_write_bytecode = True
    sys.path.insert(0, str(HERE))
    import common as c
    from mathutils import Vector, Matrix

SIDES = (-1, 1)
X, Y, Z = (1,0,0), (0,1,0), (0,0,1)
LIGHTS = {
    "cone": ("#ffbc59", 4.8, 1.6, 1),
    "wall": ("#ffdfa0", 4.8, 1.4, 2),
    "cold": ("#8fd6ff", 6.4, 1.2, 2),
    "candle": ("#ff7c00", 3.2, .8, 2),
    "furnace": ("#ff8a3a", 6.4, 2.2, 2),
}
FALLBACK = dict(tradeSet="marketStall.t2", streetLight="gasLamp.t2", signage="signboard.t2",
                mooring="mooringPost", drainage="pipes.t2", transitProp="cart",
                civicMonument="drawWell", fenceRail="rope")

def light(p, kind):
    color, distance, intensity, decay = LIGHTS[kind]
    lights.append(dict(point=p, kind=kind, color=color, distance=distance, intensity=intensity,
                       decay=decay, pool=round(distance*.4, 3)))

def box(m, p, size, bevel=0, angle=0, axis=Z):
    o = c.box(m, p, size, m, 0 if far else bevel, 1)
    if angle:
        o.rotation_mode = "QUATERNION"
        o.rotation_quaternion = Matrix.Rotation(angle, 3, c.to_blender(axis)).to_quaternion()
    return o

def rod(m, a, b, r=.03, n=6):
    return c.beam(m, a, b, r, m, 4 if far else n)

def path(m, ps, r=.03, n=5):
    for a,b in zip(ps, ps[1:]):
        rod(m,a,b,r,n)

def turn(m, p, profile, n=8):
    return c.lathe(m, p, profile, m, max(4,n//2) if far else n)

def disc(m, p, r, h, n=8):
    return turn(m, p, [(-h/2,r),(h/2,r)], n)

def bead(m, p, r, n=6):
    return turn(m,p,[(-r,.34*r),(0,r),(r,.34*r)],n)

def loop(m, p, radius, tube, axis=Y, n=12, k=4):
    # A single continuous ring, no endcaps on rope coils and wheel rims.
    if far:
        n,k = max(6,n//2),3
    rot = c.UP.rotation_difference(Vector(axis))
    pts, faces = [], []
    for i in range(n):
        for j in range(k):
            a,b = tau*i/n, tau*j/k
            r = radius + tube*cos(b)
            pts.append(Vector(p)+rot @ Vector((r*cos(a), tube*sin(b), -r*sin(a))))
            t,u = i*k,(i+1)%n*k
            v = (j+1)%k
            faces.append((t+j,u+j,u+v,t+v))
    return c.mesh("hoop",pts,faces,m)

def badge(m, x,y,z, outline, d=.035):
    # Extruded heraldry and cast plates, outline specified in the front plane.
    count = len(outline)
    if sum(a*v-b*u for (a,b),(u,v) in zip(outline,outline[1:]+outline[:1])) < 0:
        outline = outline[::-1]
    pts = [(x+a,y+b,z+t*d/2) for t in SIDES for a,b in outline]
    faces = [tuple(reversed(range(count))),tuple(range(count,count*2))]
    for i in range(count):
        j=(i+1)%count
        faces.append((i,j,j+count,i+count))
    return c.mesh("relief",pts,faces,m)

def crate(x,y,z,w=.68,m="wood",strap=True):
    box(m,(x,y+w*.46,z),(w,.92*w,w))
    for h in (.09,.82):
        box("darkWood",(x,y+w*h,z),(w*1.05,w*.115,w*1.045))
    if strap:
        for s in SIDES:
            box("ropeHemp",(x+s*.29*w,y+w*.48,z),(.04,w*.96,w*1.06))
    box("cedarWood",(x,y+.46*w,z+.52*w),(w,.096*w,.042),angle=.65)

def keg(x,y,z,h=.88):
    turn("wood",(x,y,z),[(0,.32*h),(.45*h,.39*h),(h,.32*h)],10)
    for v in (.14,.83):
        disc("castIron",(x,y+h*v,z),.365*h,h*.092,10)
    disc("darkWood",(x,y+h,z),.28*h,.024)

def net(x,y,z,w,h):
    # Knotted seine with diamond meshes clipped to the hanging rectangle.
    for s in SIDES:
        for j in range(-3,4):
            a,b = max(0,j/4),min(1,j/4+1)
            def knot(t):
                return (x+s*w*(t-.5),y+h*(t-j/4),z+s*.007)
            rod("ropeHemp",knot(a),knot(b),.014,4)
    for s in SIDES:
        box("ropeHemp",(x+s*w*.5,y+h*.5,z),(.03,h,.04))

def rack(width, height, z, m="darkWood"):
    for s in SIDES:
        u=s*(width/2-.13)
        box(m,(u,height*.5,z),(.102,height,.11))
        box("iron",(u,.085,z),(.15,.17,.58))
        box(m,(u-.14*s,height-.24,z),(.085,.55,.082),angle=-s*.72)
    box(m,(0,height-.08,z),(width,.12,.134))

def awning(w, top, z, drop, fabric, panels=7):
    # Curved fabric runs over a ridge. Scallops are cut in the same stripe.
    for i in range(panels):
        x = -w/2+i*w/panels
        m = fabric if i%2==0 else "linen"
        verts = []
        for j in range(5):
            t = j/4
            for u in (0,.5,1):
                verts.append((x+w/panels*u,top-drop*t-.10*sin(pi*t)-.03*sin(pi*u),z+1.64*t))
        for u in (0,.5,1):
            verts.append((x+w/panels*u,top-drop-.12-.088*sin(pi*u),z+1.67))
        c.mesh("flounce",verts,c._grid(2,5),m,double_sided=True)
    box("wood",(0,top-drop-.033,z+1.61),(w,.075,.065))
    for s in SIDES:
        u=s*(w/2-.14)
        rod("bamboo",(u,0,z+1.61),(u,top-drop,z+1.61),.039)
        rod("ropeHemp",(u,top-.02,z),(u,top-drop,z+1.61),.021,4)

def counter(w,z,h=.8):
    for s in SIDES:
        for t in SIDES:
            box("darkWood",(s*(w/2-.14),h*.5,z+t*.32),(.11,h,.1))
    box("boardwalk",(0,h-.065,z),(w,.13,.85),.024)
    box("wood",(0,h*.41,z+.32),(w-.15,.46,.076))

def fish(x,y,z,scale=1):
    badge("frostedGlass",x,y,z,[(u*scale,v*scale) for u,v in
          [(-.105,.22),(.105,.22),(.035,.11),(.102,-.07),(.072,-.18),(0,-.25),
           (-.08,-.17),(-.104,-.05),(-.03,.11)]],.086)
    rod("obsidian",(x,y-.134*scale,z+.034),(x,y-.134*scale,z+.054),.024,5)

def paper_lamp(x,y,z,r,m="lacquerRed"):
    turn(m,(x,y,z),[(-r*1.26,r*.59),(-r*.63,r),(r*.63,r),(r*1.26,r*.59)],8)
    for s in SIDES:
        disc("darkWood",(x,y+s*r*1.25,z),r*.65,.063)
    disc("gold",(x,y,z),r*1.022,.043)
    rod("ropeHemp",(x,y-r*1.25,z),(x,y-r*2,z),.022)

def trade(k,m):
    if k == "fishLine":
        rack(2.88,2.17,-.39)
        if m:
            net(-.81,.42,-.415,.85,1.54)
            counter(1.94,.17)
            for j in range(5):
                box("ice",(j*.33-.66,.89,.21),(.26,.15,.58),angle=.12*sin(j),axis=Y)
            keg(1.12,0,.45,.77)
        else:
            for i in range(3):
                crate(-.96+.94*i,0,.23,.75,"ashportFloorDeck")
            for i in range(12):
                bead("saltCrust",(-1.177+(i//4)*.94+(i%4)*.159,.73,.24),.134+.03*sin(i),4)
            for x in (-.94,0,.94):
                box("slate",(x,.607,.633),(.441,.181,.037))
                for j in range(3):
                    box("paper",(x+(j-1)*.109,.61,.656),(.051,.077+.034*sin(j),.022))
            for s in SIDES:
                rod("bamboo",(s*1.283,.241,-.385),(s*.94,.796,.253),.036)
        for j in range(5 if m else 8):
            x=(.44 if m else 0)+.31*(j-(2 if m else 3.5))
            y=1.54+.12*cos(j*2.6)
            rod("ropeHemp",(x,2.08,-.31),(x,y+.17,-.31),.016,4)
            fish(x,y,-.31,1+.18*sin(j))
    elif k == "unloading":
        if m:
            for s in SIDES:
                box("wood",(s*.88,.915*cos(.19)+.09*sin(.19),-.64),(.18,1.83,.17),angle=-s*.19)
            box("darkWood",(0,1.86,-.64),(2.9,.19,.2))
            for x in (-.28,.28):
                rod("ropeHemp",(0,1.91,-.52),(x,.97,-.52))
            crate(0,.3,-.49,.77)
            keg(.99,0,.18)
            crate(-.89,0,.37)
            for j in range(3):
                box("boardwalk",(.312,.055+j*.11,.73),(2.116,.11,.258),angle=.047*j,axis=Y)
            loop("ropeHemp",(.452,.408,.73),.251,.058)
            loop("iron",(0,1.754,-.508),.147,.042,Z)
            box("iron",(0,1.94,-.64),(.28,.25,.33))
        else:
            for i in range(3):
                for j in range(3-i):
                    crate(-1.0+i*.79,j*.742,-.49,.79)
            keg(.99,0,.38,1.08)
            crate(-.54,0,.46,.8,"rattan")
            crate(.16,0,.54,.48)
    elif k == "drying":
        rack(2.94,2.14,-.48,"cedarWood")
        if m:
            for j in range(4):
                c.cloth("linen",(-.91+j*.61,1.44+.06*cos(j),-.42),.59,1+.12*sin(j),
                        ("linen","velvet","canvas","brocade")[j],folds=2,rows=4,sag=.054)
            keg(-.96,0,.24,.73)
            turn("rattan",(.914,0,.317),[(0,.287),(.493,.384),(.493,.321),(.307,.262)],10)
            for j in range(3):
                disc("linen",(.895,.392+j*.084,.301),.283-j*.012,.095,10)
        else:
            net(-.61,.35,-.42,1.2,1.67)
            for i in range(3):
                c.cloth("hide",(.25+i*.385,1.47,-.42),.36,1.16,"leather",folds=1,rows=4)
            crate(.85,0,.46,.67,"rattan")
            loop("ropeHemp",(-.871,.056,.153),.277,.06)
            for i in range(3):
                box("leather",((i-1)*.338,.327,.46),(.301,.097,.444),angle=.13*i,axis=Y)
        box("wood",(0,.21,.46),(1.32,.14,.51))
        for s in SIDES:
            box("iron",(s*.51,.1,.46),(.08,.21,.43))
    elif k == "cartRepair":
        rack(2.85,2.13,-.64)
        counter(1.95,-.18)
        for i in range(4):
            x=.41*i-.61
            box("wood",(x,1.72,-.54),(.061,.68-.06*i,.062))
            box("rivetSteel",(x,1.41+.03*i,-.54),(.27,.13,.12),angle=.08*i)
        for i in range(5):
            box("iron",(-.619+.229*i,.838,-.171),(.136,.074,.417),angle=.153*sin(i),axis=Y)
        if m:
            keg(-1.12,0,.24)
            # Portable striped barricade on folding legs at the repair bay.
            for x in (-.469,.038):
                for s in SIDES:
                    box("wood",(x,.291,.693+s*.09),(.077,.592,.066),angle=-s*.311,axis=X)
            box("lacquerRed",(-.214,.531,.755),(.842,.212,.065),.011)
            for i in range(4):
                box("linen",(-.533+.209*i,.531,.794),(.103,.183,.021),angle=.441)
            turn("iron",(.38,.8,0),[(0,.35),(.12,.18),(.35,.19),(.47,.36)],6)
        for u in ([.71] if m else [-.77,.67]):
            loop("iron",(u,.59,.53),.53,.06,Z,14)
            rod("brass",(u,.59,.4),(u,.59,.68),.12)
            for j in range(5):
                box("wood",(u,.59,.53),(.063,1.03,.058),angle=j*pi/5)
    elif k == "slagPile":
        if m:
            turn("brick",(-.76,0,-.32),[(0,.65),(.85,.63),(1.3,.29),(2.14,.25)],10)
            disc("castIron",(-.76,2.08,-.32),.31,.18)
            c.arch("hearth",(-.76,.42,.296),.63,.34,.13,.15,"kalmorBasaltCol",steps=4)
            box("light",(-.76,.36,.307),(.49,.48,.044))
            light((-.76,.45,.42),"furnace")
            turn("iron",(.93,0,-.38),[(0,.41),(.18,.27),(.59,.26),(.81,.53)],6)
            box("rivetSteel",(.93,.88,-.38),(1.05,.18,.59),.033)
        else:
            crate(-.95,0,-.39,.84,"kalmorFloorPlate")
            box("darkWood",(.61,.94,-.62),(.097,1.92,.099),angle=-.24)
            box("iron",(.43,.26,-.62),(.48,.51,.15),angle=-.24)
        for i in range(18 if m else 32):
            x=(i%6-2.5)*.405
            radius=.21+.055*cos(5*i)
            y=radius+.264*(i//12)
            z=.37+.36*(i//6%2)-(.17 if i>=12 else 0)
            bead(("basalt","rust","lavaGlass","cinder")[i%4],(x+.09*sin(i),y,z),radius,5)
    elif k == "stallCanopy":
        rack(2.89,2.19,-.77)
        awning(3,2.18,-.77,.26 if m else .11,"felt" if m else "velvet")
        counter(2.49,.18)
        for i in range(3):
            x=(i-1)*.78
            box("rattan",(x,.893,.18),(.72,.186,.72))
            for j in range(9):
                fruit=("leaf","thatch","moss") if m else ("lacquerRed","gold","terracotta")
                bead(fruit[i],(x+.213*(j%3-1),1.041+.045*sin(j),.18+.21*(j//3-1)),.135,5)
            box("paper",(x,.955,.536),(.31,.13,.028),angle=.12*i)
        crate(-.77,0,-.48,.63)
        if m:
            crate(1,0,-.51,.54)
    elif k == "ropeCoil":
        if m:
            net(.4,.34,-.54,1.55,1.41)
            keg(-.78,0,-.497,.897)
            for y in (.977,1.093):
                loop("ropeHemp",(-.78,y,-.497),.294,.068,Y,10)
            rack(2.94,1.86,-.56)
        else:
            keg(.87,0,-.51,1.16)
            crate(-.55,0,-.47,.96)
            loop("ropeHemp",(-.55,1.01,-.46),.405,.067)
        for i in range(6):
            x=-.77 if i<4 else .62
            loop("ropeHemp",(x,.08+i%4*.135,.39),.41+.04*cos(i),.08,Y,13)
        path("ropeHemp",[(-.35,.49,.53),(-.22,.13,.68),(.06,.075,.71),(.24,.083,.52)],.061)
    elif k == "cornerClutter":
        for i in range(4):
            a=.15*(i-1)
            h=2.09-.18*i
            box("boardwalk",(-.65+.32*i,.5*h*cos(a)+.045*abs(sin(a)),-.54),
                (.27,h,.09),angle=a,axis=X)
        if m:
            for i in range(3):
                keg(.91-.77*i,0,.16+.28*sin(i),1.1-.16*i)
            crate(-1.04,0,.28,.61)
        else:
            for i in range(3):
                crate(.78,i*.61,-.36,.65)
            keg(.13,0,.44)
            crate(-.68,0,.23,.88,"rattan")
            c.canopy("weeds",(-.69,.86,.22),.57,"leaf",cards=7,layers=3)
    elif k == "grainScale":
        counter(2.27,.14)
        rod("bronze",(0,.8,.14),(0,2.17,.14),.067)
        box("brass",(0,1.92,.14),(1.97,.093,.11),angle=.14 if m else -.19)
        for s in SIDES:
            x=.86*s
            y=1.92+s*(.12 if m else -.165)
            for j in range(3):
                rod("iron",(x,y,.14),(x+.31*cos(j*tau/3),y-.52,.14+.31*sin(j*tau/3)),.015,4)
            turn("bronze",(x,y-.68,.14),[(0,.17),(.16,.34),(.19,.34)])
            if s==(-1 if m else 1):
                bead("thatch",(x,y-.54,.14),.195)
        for i in range(5 if m else 3):
            x=(i-2)*.57
            h=.51+.11*cos(i)
            turn("canvas",(x,0,.63),[(0,.21),(.31,.27),(h,.08),(h+.127,.132)])
            disc("ropeHemp",(x,h,.63),.106,.05)
        if not m:
            crate(1,0,-.36)
    elif k == "oreCart":
        for s in SIDES:
            box("iron",(0,.07,s*.46),(3,.14,.09))
            for t in SIDES:
                rod("castIron",(.62*t,.426,.34*s),(.62*t,.426,.56*s),.286,12)
                rod("brass",(.62*t,.426,.54*s),(.62*t,.426,.61*s),.094)
            box("wood",(-1.07,.82,.4*s),(.087,1.31,.086),angle=.41)
            box("iron",(0,1.22,.55*s),(2.11,.17,.08))
        box("kalmorFloorPlate",(0,.917,0),(1.97,.74,1.06),.054)
        for j in range(19):
            bead("mornhallOreVein" if m else "cinder",
                 ((j%5-2)*.344,1.31+.21*(j//15),.37*(j//5%3-1)),.224+.06*sin(j),5)
        if m:
            box("wood",(.41,1.69,-.25),(.06,1.08,.067),angle=-.69)
            box("rivetSteel",(.71,2.07,-.25),(.6,.098,.13),angle=.58)
        else:
            crate(1.06,0,.67,.53)
            for s in SIDES:
                box("wood",(1.272,.889,.336*s),(1.02,.087,.091),angle=-.173)
                box("leather",(1.682,.818,.336*s),(.241,.116,.113),angle=-.173)
    elif k == "lanternRack":
        rack(2.89,2.19,-.25,"lacquerRed" if m else "bamboo")
        for i in range(5):
            x=(i-2)*.492
            y=1.56+.15*(cos(i*pi) if m else -.65*cos(i))
            rod("ropeHemp",(x,2.1,-.25),(x,y,-.25),.019,4)
            paper_lamp(x,y,-.25,.216,"paper" if i%2==m else "lacquerRed")
        if m:
            counter(2.18,.19,.76)
            for x in (-.55,0,.5):
                disc("washiPanel",(x,.89,.27),.172,.26)
        else:
            crate(-.86,0,.34)
            crate(.82,0,.26,.89,"rattan")
    elif k == "bookStall":
        rack(2.69,2.2,-.72)
        if m:
            awning(2.86,2.2,-.72,.21,"brocade",5)
        counter(2.53,.23)
        for j in range(2 if m else 3):
            h=.75+j*.414
            box("darkWood",(0,h,-.55),(2.44,.055,.38))
            for i in range(13):
                box(("bookSpines","leather","felt","velvet","brocade")[(i+2*j)%5],
                    ((i-6)*.173,h+.192,-.51),(.154,.324+.064*sin(i+2*j),.286))
        for i in range(4):
            for j in range(2+(i+(1 if m else 0))%3):
                box("parchment",((i-1.5)*.546,.862+.124*j,.26),(.42,.121,.49),angle=.16*cos(i+j),axis=Y)
                box("leather",((i-1.5)*.546,.919+.124*j,.26),(.438,.018,.502),angle=.16*cos(i+j),axis=Y)
    else:
        raise KeyError(k)


def lamp(k,m):
    # The two sconces have a wall plate with its base on the local datum.
    if k in ("doorLamp","wallBracket"):
        door=k=="doorLamp"
        box("lacquer" if door else "castIron",(0,.388,-.259),(.27,.776,.074),.02)
        for y in (.08,.68):
            rod("brass",(0,y,-.23),(0,y,-.18),.047)
        box("wood" if door else "iron",(0,.762,-.028),(.089,.082,.524),.012)
        rod("brass",(0,.498,-.23),(0,.735,.083),.032)
        if door:
            paper_lamp(0,.392,.089,.19,"light")
            for y in (.265,.51):
                disc("lacquerRed",(0,y,.089),.198,.029)
            rod("brass",(0,.63,.089),(0,.76,.089))
        else:
            loop("bronze",(0,.69,.071),.077,.018,Z)
            turn("light",(0,.103,.071),[(0,.128),(.46,.201)],6)
            turn("verdigrisCopper",(0,.552,.071),[(0,.23),(.05,.213),(.113,.06)])
            disc("castIron",(0,.095,.071),.16,.088)
            bead("gold",(0,.036,.071),.035)
            for i in range(6):
                x,z=cos(i*pi/3),sin(i*pi/3)
                rod("iron",(.137*x,.117,.071+.137*z),(.208*x,.55,.071+.208*z),.018,4)
        light((0,.392 if door else .342,.089 if door else .071),"wall")
        return
    if k=="lanternPole":
        turn("lacquerRed",(0,0,-.204),[(0,.091),(3.42,.061)])
        disc("stone",(0,.132,-.204),.115,.264)
        box("timberFrame",(0,3.31,.012),(.13,.107,.604))
        rod("gold",(0,2.97,-.2),(0,3.29,.094),.033)
        rod("ropeHemp",(0,3.33,.08),(0,2.14,.08),.024)
        paper_lamp(0,2.93,.08,.209,"light")
        paper_lamp(0,2.197,.08,.159,"velkRedLacquer")
        bead("gold",(0,3.47,-.204),.086)
        light((0,2.93,.08),"cone")
        return
    if k=="boundaryPost":
        turn("granite",(0,0,0),[(0,.286),(.17,.29),(.31,.18),(1.01,.142),(1.145,.26)],8)
        disc("bronze",(0,.97,0),.176,.071)
        box("light",(0,1.361,0),(.287,.454,.287))
        for x in SIDES:
            for z in SIDES:
                box("weatheredStone",(.15*x,1.376,.15*z),(.055,.47,.055))
        turn("slate",(0,1.57,0),[(0,.305),(.082,.286),(.191,.1)])
        turn("snow",(0,1.637,0),[(0,.291),(.117,.224),(.213,.074)],12)
        light((0,1.361,0),"wall")
        return
    if k=="minerLamp":
        turn("kalmorBasaltCol",(0,0,0),[(0,.27),(.18,.29),(.29,.196),(1.7,.141),(1.88,.249)],6)
        for y in (.23,1.54,1.86,2.546):
            disc("rust",(0,y,0),.27,.106)
        turn("crystal",(0,1.86,0),[(0,.064),(.37,.194),(.731,.041)],6)
        for i in range(6):
            a=tau*i/6
            rod("rivetSteel",(.218*cos(a),1.86,.218*sin(a)),(.218*cos(a),2.57,.218*sin(a)),.023)
        loop("castIron",(0,2.712,0),.15,.028,Z)
        light((0,2.24,0),"cold")
        return
    gas = k=="gasLamp"
    assert gas or k=="post"
    turn("castIron",(0,0,0),[(0,.29),(.147,.29),(.267,.21),(.69,.176),
            (.89,.096),(2.44,.066),(2.62,.18),(2.71,.19)],12)
    for h,r in ((.185,.264),(.746,.18),(2.395,.101),(2.68,.22)):
        disc("brass",(0,h,0),r,.048,12)
    if gas:
        for s in SIDES:
            path("copperPipe",[(.09*s,.25,0),(.134*s,1.13,0),(.134*s,2.24,0),(.078*s,2.38,0)],.025)
        turn("light",(0,2.69,0),[(0,.122),(.186,.238),(.38,.224),(.55,.096)],12)
        loop("brass",(0,2.909,0),.238,.024)
        turn("verdigrisCopper",(0,3.198,0),[(0,.267),(.069,.233),(.14,.136),(.22,.108)])
    else:
        turn("light",(0,2.69,0),[(0,.178),(.547,.261)],8)
        turn("slate",(0,3.217,0),[(0,.3),(.077,.291),(.209,.08)],8)
    for i in range(4 if gas else 8):
        a=i*tau/(4 if gas else 8)
        r=.236 if gas else .18
        rod("iron",(r*cos(a),2.687,r*sin(a)),(.264*cos(a),3.23,.264*sin(a)),.021)
    bead("brass",(0,3.481,0),.086,8)
    light((0,2.953,0),"cone")


def sign(k,m):
    if k in ("flag","noren"):
        for s in SIDES:
            box("iron",(.483*s,.915,.083),(.068,.14,.166))
        rod("wood",(-.6,.927,.134),(.6,.927,.134),.046,8)
        if k=="noren":
            for i in range(3):
                x=(i-1)*.375
                c.cloth("panel",(x,.512,.151),.367,.832,"velvet" if i!=1 else "brocade",
                        amplitude=.034,sag=.035,folds=2,rows=4)
                rod("paper",(x,.533,.154),(x,.533,.224),.117,8)
                box("lacquerRed",(x,.53,.226),(.085,.085,.015),angle=pi/4)
        else:
            c.cloth("pennant",(0,.512,.157),1.035,.823,"felt",amplitude=.056,sag=.057,folds=3,rows=5)
            badge("gold",0,.53,.224,[(-.31,.17),(0,0),(.31,.17),(0,-.216)],.021)
            for x in (-.39,.39):
                box("brass",(x,.926,.155),(.085,.121,.135))
        return
    if k=="posterColumn":
        for s in SIDES:
            box("wood",(.472*s,.424,.073),(.115,.85,.144),.013)
        box("darkWood",(0,.493,.102),(1.061,.682,.094))
        for i in range(5):
            x=(i%3-1)*.323
            y=.635-.281*(i//3)
            box(("paper","parchment","linen")[i%3],(x,y,.163),(.246,.237,.026),angle=.14*cos(i))
            rod("rust",(x,y+.082,.174),(x,y+.082,.209),.018)
            for j in range(2):
                box("leather",(x,y-.073*j,.183),(.171-.04*j,.022,.011))
        box("cedarShingle",(0,.881,.154),(1.2,.111,.277),angle=.29,axis=X)
        badge("lacquerRed",.32,.365,.176,[(-.12,.044),(.01,.044),(.01,.112),(.145,0),(.01,-.12),(.01,-.044),(-.12,-.044)])
        return
    if k in ("lintelBoard","ironPlaque"):
        metal=k=="ironPlaque"
        box("castIron" if metal else "lacquer",(0,.247,.073),(1.2,.494,.146),.035)
        box("bronze" if metal else "wood",(0,.247,.134),(1.1,.393,.073),.021)
        for i in range(3):
            x=(i-1)*.302
            if metal:
                badge("gold",x,.247,.182,[(-.105,.136),(.035,.136),(.134,0),(.035,-.136),(-.105,-.136),(-.014,0)])
            else:
                box("brass",(x,.247,.179),(.185,.185,.044),angle=pi/4)
                box("lacquer",(x,.247,.204),(.111,.111,.022),angle=pi/4)
        for s in SIDES:
            for t in SIDES:
                rod("brass",(.534*s,.247+t*.19,.141),(.534*s,.247+t*.19,.189),.029)
        return
    city = k.removesuffix("Bracket")
    panel, edge, sides = {
        "alden":("aldenRoofOchre","gold",12), "ashport":("ashportTarGranite","copper",8),
        "velk":("velkRedLacquer","frost",6), "kalmor":("basalt","copperPipe",4),
        "sylvane":("sylvaneCarvedCedar","leaf",10), "blackwell":("blackwellShale","brass",16),
        "mornhall":("obsidian","rivetSteel",5), "yoimi":("lacquerRed","gold",8),
        "hangingSign":("felt","brass",12)}[city]
    box("iron",(0,.896,.067),(1.114,.105,.133),.013)
    for s in SIDES:
        box(edge,(.502*s,.89,.119),(.097,.216,.233))
        rod("iron",(.209*s,.896,.142),(.209*s,.433,.142),.023)
    rod(edge,(0,.353,.07),(0,.353,.195),.361,sides)
    rod(panel,(0,.353,.194),(0,.353,.222),.309,sides)
    def draw(ps,mat="gold",r=.024):
        path(mat,[(x,.353+y,.242) for x,y in ps],r)
    if city=="alden":
        draw([(0,-.229),(0,.217)])
        for i in range(3):
            for t in SIDES:
                h=i*.092-.124
                draw([(0,h),(t*(.148-i*.023),h+.125)],"gold",.037)
    elif city=="ashport":
        loop("paper",(0,.534,.244),.069,.023,Z)
        draw([(0,.12),(0,-.213)],"paper")
        draw([(-.206,-.039),(-.175,-.16),(0,-.213),(.175,-.16),(.206,-.039)],"paper")
        draw([(-.137,.045),(.137,.045)],"paper")
    elif city=="velk":
        for i in range(6):
            a=i*pi/3
            draw([(0,0),(.251*cos(a),.251*sin(a))],"ice")
            for s in SIDES:
                draw([(.132*cos(a),.132*sin(a)),(.196*cos(a+.37*s),.196*sin(a+.37*s))],"paper",.015)
    elif city=="kalmor":
        box("wood",(-.029,.304,.248),(.061,.42,.044),angle=-.65)
        box("gold",(.075,.467,.256),(.291,.121,.058),angle=-.65)
    elif city=="sylvane":
        badge("leaf",0,.35,.24,[(-.15,-.17),(-.191,.043),(-.09,.168),(.202,.222),(.14,-.07),(.02,-.17)])
        draw([(-.197,-.212),(.124,.139)])
    elif city=="blackwell":
        c.arch("span",(0,.309,.244),.421,.19,.048,.048,"brass",steps=5)
        for j in range(2):
            draw([(i*.086-.215,-.087-.071*j+.019*cos(pi*i)) for i in range(6)],"frost",.016)
    elif city=="mornhall":
        badge("crystal",0,.35,.24,[(0,.234),(.13,.021),(0,-.216),(-.13,.021)])
        draw([(0,.186),(0,-.157)],"paper",.015)
    elif city=="yoimi":
        for i in range(5):
            rod("paper",(.141*sin(tau*i/5),.35+.141*cos(tau*i/5),.22),
                (.141*sin(tau*i/5),.35+.141*cos(tau*i/5),.258),.089,7)
        rod("gold",(0,.35,.219),(0,.35,.272),.071)
    else:
        draw([(-.23,.085),(0,.222),(.23,.085)])
        draw([(-.165,.105),(-.165,-.16),(.165,-.16),(.165,.105)])
        box("paper",(0,.274,.241),(.116,.16,.048))


def quay(k,m):
    if k=="bollard":
        box("ashportTarGranite",(0,.09,0),(.913,.18,.912),.046)
        turn("castIron",(0,.17,0),[(0,.331),(.1,.302),(.15,.184),(.58,.21),(.67,.32),(.78,.289)],12)
        for s in SIDES:
            for t in SIDES:
                disc("rivetSteel",(.315*s,.201,.326*t),.058,.057,6)
        for y in (.406,.513,.62):
            loop("ropeHemp",(0,y,0),.244,.054)
        path("ropeHemp",[(.201,.594,.125),(.274,.39,.318),(.329,.217,.449)],.045)
    elif k=="ring":
        turn("granite",(0,0,0),[(0,.474),(.37,.483),(.465,.376)],8)
        box("iron",(0,.48,0),(.534,.12,.531),.027)
        for s in SIDES:
            box("rust",(.181*s,.61,0),(.094,.217,.219),.021)
        rod("rivetSteel",(-.27,.671,0),(.27,.671,0),.067,10)
        loop("iron",(0,.773,.122),.223,.054,X,16,6)
        path("ropeHemp",[(.412,.53,.294),(.016,.791,.163),(-.323,.48,.24)],.062)
    elif k=="buoy":
        turn("lacquerRed",(0,0,0),[(0,.11),(.19,.347),(.49,.337),(.73,.111)],12)
        turn("linen",(0,.239,0),[(0,.361),(.19,.359)],12)
        for y in (.195,.466):
            loop("ropeHemp",(0,y,0),.348,.026)
        loop("rust",(0,.835,0),.111,.028,Z)
        for i in range(6):
            a=tau*i/6
            path("ropeHemp",[(r*cos(a),y,r*sin(a)) for y,r in
                             [(0,.118),(.212,.348),(.47,.35),(.731,.114)]],.022,4)
    else:
        # A swept open hull with continuous gunwales, seats and oarlocks.
        w,l,end,rise = {"skiff":(.76,1.82,.07,.28),"ferry":(1.09,2.53,.39,.19),
                        "barge":(1.31,2.97,.84,.08)}[k]
        pts, faces = [], []
        for i in range(9):
            z=i/4-1
            r=w*(1-(1-end)*z**4)
            h=.64+rise*z*z
            pts.extend([(u*r,v*h,l*z) for u,v in
                        [(-1,1),(-.68,0),(.68,0),(1,1),(.892,1),(.6,.21),(-.6,.21),(-.892,1)]])
            if i:
                for j in range(8):
                    a=(i-1)*8+j
                    b=(i-1)*8+(j+1)%8
                    faces.append((a,b,b+8,a+8))
        faces += [tuple(reversed(range(8))),tuple(range(64,72))]
        c.mesh("clinker",pts,faces,"boardwalk")
        for s in SIDES:
            path("darkWood",[pts[j*8+(0 if s<0 else 3)] for j in range(9)],.062)
            badge("wood",0,0,l*s,[(-end*w*.68,0),(end*w*.68,0),
                  (end*w,.64+rise),(-end*w,.64+rise)],.078)
        if k=="barge":
            box("ashportFloorDeck",(0,.51,0),(2.04,.19,5.49))
            for i in range(4):
                crate(.49*(-1)**i,.61,(i-1.5)*1.18,.91)
                keg(-.47*(-1)**i,.61,(i-1.5)*1.13,1.08)
        else:
            for z in (-.54,0,.54):
                box("wood",(0,.54,l*z),(w*1.83,.1,.351))
            if k=="ferry":
                for s in SIDES:
                    for t in SIDES:
                        box("darkWood",(.96*s,1.43,t*1.36),(.092,1.78,.092))
                c.roof("roof",(0,2.25,0),2.49,3.31,.48,"cedarShingle",tiles=5,rows=2,lift=.092)
                loop("ropeHemp",(0,.68,1.35),.262,.051)
            else:
                for s in SIDES:
                    rod("wood",(-.35*s,.638,-1.19),(.46*s,.739,1.24),.044)
                    box("cedarWood",(.383*s,.719,1.09),(.158,.065,.59),angle=.321*s,axis=Y)
                loop("ropeHemp",(0,.648,-.915),.315,.05)

def drain(k,m):
    if k in ("gutterCover","heatGrate"):
        heat=k=="heatGrate"
        box("soot",(0,.037,0),(.942,.074,.985))
        for s in SIDES:
            box("wetCobble" if not heat else "basalt",(s*.431,.124,0),(.138,.248,1),.017)
            if heat:
                rod("copperPipe",(s*.176,.124,-.5),(s*.176,.124,.5),.06)
            else:
                box("wetLine",(s*.296,.075,0),(.144,.052,1))
        for i in range(9):
            box("rivetSteel" if heat else "castIron",(0,.21,.11*(i-4)),(.768,.069,.055))
        for x in (-.282,.282):
            box("iron",(x,.172,0),(.047,.076,1))
    elif k=="downpipe":
        # Modular 40 cm elbow, with half-round catch trough and fixing clips.
        box("granite",(0,.046,.037),(.72,.092,.91),.021)
        for s in SIDES:
            box("wetLine",(.293*s,.119,.037),(.113,.155,.91))
        path("copperPipe",[(0,.4,-.323),(0,.276,-.323),(0,.194,-.191),(0,.194,.073)],.114,12)
        rod("verdigrisCopper",(0,.195,.034),(0,.195,.103),.137,12)
        rod("soot",(0,.195,.103),(0,.195,.109),.106,12)
        disc("iron",(0,.357,-.323),.141,.063,12)
        box("water",(0,.095,.29),(.453,.023,.39))
    elif k=="outlet":
        box("wetCobble",(0,.177,-.2),(1,.354,.59),.023)
        rod("iron",(0,.197,.045),(0,.197,.306),.189,12)
        loop("copperPipe",(0,.197,.307),.168,.026,Z)
        rod("soot",(0,.197,.3),(0,.197,.311),.149,12)
        for i in range(-2,3):
            box("rust",(.059*i,.197,.328),(.024,.31-.031*i*i,.032))
        for s in SIDES:
            box("mossJoint",(.401*s,.082,.267),(.154,.164,.466))
    else:
        assert k=="rainWell"
        turn("wood",(0,0,0),[(0,.419),(.32,.469),(.396,.468),(.396,.411),(.25,.39)],12)
        for y in (.083,.321):
            loop("iron",(0,y,0),.431+.089*y,.029)
        disc("water",(0,.318,0),.397,.036,16)
        rod("copperPipe",(0,.177,.373),(0,.177,.534),.06)
        box("brass",(0,.236,.5),(.21,.047,.041))

def fence(k,m):
    length = 4 if m else 2
    mat = {"ironRail":"castIron","woodFence":"wood","bambooFence":"bamboo",
           "stoneBalustrade":"copingStone","ropeRail":"darkWood","pipeRail":"copperPipe"}[k]
    posts = [.099 + i*(length-.198)/(length//2) for i in range(length//2+1)]
    for x in posts:
        if k in ("bambooFence","pipeRail","ironRail"):
            disc(mat,(x,.501,0),.066,1.002,8)
            for h in (.093,.906):
                disc("ropeHemp" if k=="bambooFence" else "iron",(x,h,0),.089,.123)
            if k=="ironRail":
                bead("brass",(x,.963,0),.086)
        else:
            box(mat,(x,.49,0),(.163,.98,.166))
            box("stone" if k=="stoneBalustrade" else "iron",(x,.98,0),(.197,.14,.198))
    if k=="ropeRail":
        for a,b in zip(posts,posts[1:]):
            for y in (.51,.866):
                path("ropeHemp",[(a+(b-a)*i/6,y-.179*sin(pi*i/6),0) for i in range(7)],.037,5)
        for x in posts:
            for y in (.51,.866):
                disc("ropeHemp",(x,y,0),.099,.111)
    elif k=="stoneBalustrade":
        for y in (.107,.863):
            box(mat,(length/2,y,0),(length,.174,.184),.012)
        for a,b in zip(posts,posts[1:]):
            for j in range(1,6):
                turn("marble",(a+(b-a)*j/6,.194,0),[(0,.09),(.127,.066),(.22,.099),(.47,.05),(.59,.095)],6)
    elif k=="woodFence":
        for y in (.226,.723):
            box("darkWood",(length/2,y,-.045),(length,.103,.093))
        for a,b in zip(posts,posts[1:]):
            for j in range(1,8):
                badge(mat,a+(b-a)*j/8,.086,.043,[(-.083,0),(.083,0),(.083,.75),(0,.868+.053*sin(j)),(-.083,.75)],.087)
    elif k=="bambooFence":
        for y in (.264,.742):
            rod(mat,(0,y,-.055),(length,y,-.055),.043)
        for a,b in zip(posts,posts[1:]):
            for j in range(1,6):
                x=a+(b-a)*j/6
                for t in SIDES:
                    rod(mat,(x+t*.194,.093,.04),(x-t*.194,.947,.04),.032,5)
                box("ropeHemp",(x,.52,.04),(.116,.083,.111))
    elif k=="pipeRail":
        for y in (.443,.91):
            rod(mat,(0,y,0),(length,y,0),.059,8)
            for x in posts:
                rod("castIron",(x-.099,y,0),(x+.099,y,0),.083)
    else:
        for y in (.181,.761):
            box(mat,(length/2,y,0),(length,.059,.088))
        for a,b in zip(posts,posts[1:]):
            for j in range(1,8):
                x=a+(b-a)*j/8
                box(mat,(x,.49,0),(.034,.823,.044))
                turn("brass" if j%2 else mat,(x,.847,0),[(0,.032),(.06,.079),(.18,.012)],4)
            loop("bronze",((a+b)/2,.474,.024),.229,.024,Z,10)


def rounded(p):
    return [round(v,6) for v in p]

def bounds(points):
    return [Vector(mapper(col) for col in zip(*points)) for mapper in (min,max)]

def fit(row, target):
    # Freeze transforms before AO and unwrap. Center asymmetric props, align back
    # plates to Z=0 and fence ends to X=0. Match LOD extents after simplification.
    scene = c.bpy.context.scene
    c.bpy.context.view_layer.update()
    objects = list(scene.objects)
    lo,hi = bounds([c.to_three(o.matrix_world @ v.co) for o in objects for v in o.data.vertices])
    size = hi-lo
    if not target:
        target = [min(a,b) for a,b in zip(row["dims"],size)]
        if row["variant"] in ("ferry","barge","skiff"):
            target = list(size)
        if row["anchor"]=="span-start":
            target[0]=row["dims"][0]
    scale = Vector(t/s for s,t in zip(size,target))
    start = Vector(((lo.x+hi.x)*.5,lo.y,(lo.z+hi.z)*.5))
    if row["anchor"]=="wall-back-center":
        start.z=lo.z
    if row["anchor"]=="span-start":
        start.x=lo.x
    s = Matrix.Diagonal((scale.x,scale.z,scale.y,1.0))
    mat = s @ Matrix.Translation(-c.to_blender(start))
    for o in objects:
        # Leave radial projection local on rigid cylinders. Non-uniform scaling
        # on a sloping beam requires a full matrix bake (includes shear).
        if max(scale)-min(scale)<1e-6:
            o.matrix_world = mat @ o.matrix_world
        else:
            o.data.transform(mat @ o.matrix_world)
            o.matrix_world=Matrix.Identity(4)
            o["projection"]="box"
    for light_spec in lights:
        point = rounded(c.to_three(mat @ c.to_blender(light_spec["point"])))
        light_spec.update(point=point,at=point)

def build(row, distant=False, target=None):
    global far, lights
    far,lights=distant,[]
    c.reset()
    group = row["family"]
    fn = {"tradeSet":trade, "streetLight":lamp, "signage":sign, "mooring":quay,
          "drainage":drain, "fenceRail":fence, "transitProp":transit,
          "civicMonument":monument}[group]
    fn(row["variant"],row["size"] in ("m","l4"))
    fit(row,target)
    file = "v4/"+row["lod1" if far else "file"]
    result = c.export_glb(OUT/file, name=row["id"], max_bytes=1500000, max_triangles=9000)
    lo,hi = result["bounds"]
    dims=rounded([v-u for u,v in zip(lo,hi)])
    data=dict(file=file,bytes=result["bytes"],materials=result["materials"],dimensions=dims,
              bounds=[rounded(lo),rounded(hi)],sha256=hashlib.sha256((OUT/file).read_bytes()).hexdigest())
    n=result["triangles"]
    if distant:
        return data,n
    data.update(part=None,tier=2,variant=row["variant"],family=group,size=row["size"],
                nominalDimensions=row["dims"],anchor=row["anchor"],walk=row["walk"],
                collider=row["collider"],lights=lights,pivots=[],triangles=dict(lod0=n),
                fallback="street."+FALLBACK[group],usedBy=[])
    if row["lod1"]:
        lod,count=build(row,True,dims)
        data.update(lod1=lod)
        data["triangles"]["lod1"]=count
        print(row["id"],n,count,round(count/n,3),dims,flush=True)
    else:
        print(row["id"],n,dims,flush=True)
    return data

def verify(records):
    assert len(records)==len(ROWS)==87
    hashes=set()
    total=peak=0
    ratios=[]
    for row in ROWS:
        item=records[row["id"]]
        assert item["part"] is None and item["anchor"]==row["anchor"]
        assert item["tier"]==2 and item["walk"]==row["walk"] and item["collider"]==row["collider"]
        assert item["variant"]==row["variant"] and item["family"]==row["family"]
        assert bool(row["lod1"])==("lod1" in item)
        assert item["family"]!="streetLight" or item["lights"]
        for l in item["lights"]:
            assert l["point"]==l["at"] and l["pool"]>0
            assert tuple(l[k] for k in ("color","distance","intensity","decay"))==LIGHTS[l["kind"]]
            assert all(a<=u<=b for a,u,b in zip(item["bounds"][0],l["point"],item["bounds"][1]))
        if row["lod1"]:
            ratios.append(item["triangles"]["lod1"]/item["triangles"]["lod0"])
            assert ratios[-1]<=.4,(row["id"],ratios[-1])
        else:
            assert item["triangles"]["lod0"]<=1500,row["id"]
        for lod in item["triangles"]:
            data=item if lod=="lod0" else item[lod]
            assert data["file"]=="v4/"+row["file" if lod=="lod0" else "lod1"]
            raw=(OUT/data["file"]).read_bytes()
            assert len(raw)==data["bytes"]<=1500000
            digest=hashlib.sha256(raw).hexdigest()
            assert digest==data["sha256"] and digest not in hashes
            hashes.add(digest)
            total+=len(raw)
            peak=max(peak,len(raw))
            magic,version,size,n,chunk=struct.unpack_from("<4sIII4s",raw)
            assert (magic,version,size,chunk)==(b"glTF",2,len(raw),b"JSON")
            doc=json.loads(raw[20:20+n])
            access=doc["accessors"]
            parts=doc["meshes"][0]["primitives"]
            assert [m["name"] for m in doc["materials"]]==data["materials"]
            assert sum(access[p["indices"]]["count"] for p in parts)==3*item["triangles"][lod]
            assert all({"POSITION","NORMAL","TEXCOORD_0","COLOR_0"}<=set(p["attributes"]) for p in parts)
            pos=[access[p["attributes"]["POSITION"]] for p in parts]
            low=list(map(min,zip(*(a["min"] for a in pos))))
            high=list(map(max,zip(*(a["max"] for a in pos))))
            assert abs(low[1])<.00002
            for expected,actual in zip(item["bounds"],[low,high]):
                assert max(abs(u-v) for u,v in zip(expected,actual))<.001,(row["id"],actual,expected)
            if row["anchor"]=="span-start":
                assert abs(low[0])<.00002 and abs(high[0]-row["dims"][0])<.00002
            if row["anchor"]=="wall-back-center":
                assert abs(low[2])<.00002
    expected_files={a["file"] for a in ROWS} | {a["lod1"] for a in ROWS if a["lod1"]}
    assert expected_files=={p.name for p in (OUT/"v4").glob("*.glb")}
    assert len(hashes)==106 and len(ratios)==19
    print(f"Street OK: 87 IDs, {len(hashes)} unique SHA-256, {len(ratios)} LOD1, "
          f"largest ratio {max(ratios):.3%}, peak {peak}, total {total} bytes",flush=True)

def main():
    if "--check" in sys.argv:
        return verify(json.loads(MANIFEST.read_bytes())["assets"])
    selected=sys.argv[sys.argv.index("--family")+1].split(",") if "--family" in sys.argv else None
    records = json.loads(MANIFEST.read_bytes())["assets"] if selected and MANIFEST.exists() else {}
    if selected and not set(selected) <= {r["family"] for r in ROWS}:
        raise ValueError(f"Unknown street family in {selected}")
    for row in ROWS:
        if not selected or row["family"] in selected:
            records[row["id"]]=build(row)
    if len(records)==len(ROWS):
        verify(records)
        entries={r["id"]:records[r["id"]] for r in ROWS}
        output=dict(version=1,kit="street",unit="m",front="+Z",up="+Y",assets=entries)
        MANIFEST.parent.mkdir(parents=True,exist_ok=True)
        MANIFEST.write_bytes((json.dumps(output,ensure_ascii=False,allow_nan=False,indent=2)+"\n").encode())


def wheel(x,y,z,r,s):
    # Wheel plane YZ. Brass axle cap and rim remain visible from the front.
    if far:
        loop("castIron",(x,y,z),r-.058,.068,X,20)
        rod("bronze",(x-.124,y,z),(x+.124,y,z),.258*r)
        for i in range(3):
            box("wood" if r>.4 else "iron",(x,y,z),(.08,.08,1.86*r),angle=pi*i/3,axis=X)
        return
    loop("castIron",(x,y,z),r-.054,.057,X,16,5)
    rod("bronze",(x-.124,y,z),(x+.124,y,z),.215*r,10)
    rod("brass",(x,y,z),(x+.145*s,y,z),.113*r,8)
    for i in range(6):
        box("wood" if r>.4 else "iron",(x,y,z),(.062,.066,1.86*r),angle=pi*i/6,axis=X)

def coach(k):
    cable = k=="cableCar"
    d,w = (1.31,1.02) if cable else (2.47,1.154)
    frame,paint = ("castIron","brocade") if cable else ("timberFrame","lacquerRed")
    base=.09 if cable else .431
    top=1.83 if cable else 2.231
    sill=base+.862
    box("iron",(0,base,0),(2*w+.115,.18,2*d+.21),.046)
    box(paint,(0,base+.431,0),(2*w,.842,2*d),.045)
    box("frostedGlass",(0,(top+sill)/2,0),(2*w-.09,top-sill,2*d-.094))
    box(frame,(0,top,0),(2*w+.111,.14,2*d+.11),.031)
    box("zincRoof",(0,top+.101,0),(2*w+.29,.149,2*d+.364),.044)
    for s in SIDES:
        if not cable:
            for t in SIDES:
                wheel(w*s,.332,d*.631*t,.332,s)
        for t in SIDES:
            box(frame,(s*(w-.023),(sill+top)/2,t*(d-.043)),(.122,top-sill,.142))
        if far:
            for j in range(1,4 if cable else 7):
                z=d*(2*j/(4 if cable else 7)-1)
                box(frame,(s*w,(top+sill)/2,z),(.109,top-sill,.123))
            box("brass",(0,sill-.084,0),(w*2+.069,.056,d*2+.095))
            box(frame,(0,(sill+top)/2,s*d),(.097,top-sill,.089))
            for t in SIDES:
                x=w*t*.643
                rod("stainedAmber",(x,base+.477,d*s),(x,base+.477,(d+.147)*s),.144)
            continue
        for j in range(1,4 if cable else 7):
            z=d*(2*j/(4 if cable else 7)-1)
            box(frame,(s*w,(sill+top)/2,z),(.09,top-sill,.086),.011)
        for y in (base+.151,sill-.084):
            box("brass",(0,y,0),(w*2+.069,.056,d*2+.095))
        for j in range(5 if cable else 8):
            z=(j+.5)*d*2/(5 if cable else 8)-d
            box("darkWood",(s*(w+.022),base+.454,z),(.045,.4,.371 if cable else .457),.018)
        box(frame,(0,(sill+top)/2,s*d),(.097,top-sill,.089))
        for t in SIDES:
            x=w*t*.643
            rod("iron",(x,base+.477,d*s),(x,base+.477,(d+.113)*s),.164,10)
            rod("stainedAmber",(x,base+.477,(d+.109)*s),(x,base+.477,(d+.147)*s),.127,10)
    if cable:
        for s in SIDES:
            rod("rivetSteel",(.824*s,top+.16,0),(0,2.341,0),.064)
            rod("castIron",(-.142,2.34,.327*s),(.142,2.34,.327*s),.159,12)
        box("iron",(0,2.315,0),(.132,.136,.843))
        if not far:
            for s in SIDES:
                for t in SIDES:
                    rod("bronze",(s*.127,2.341,t*.327),(s*.209,2.341,t*.327),.068,10)
                    rod("brass",(s*.777,.258,1.332*t),(s*.777,.789,1.332*t),.031)
    else:
        box("verdigrisCopper",(0,2.436,0),(1.314,.128,4.41),.033)
        if not far:
            for s in SIDES:
                box("iron",(0,.393,s*(d+.227)),(1.86,.124,.241),.017)
                for t in SIDES:
                    rod("brass",(t*.817,.463,s*(d+.208)),(t*.817,1.26,s*(d+.208)),.047)
                    rod("brass",(t*.817,1.26,s*(d+.208)),(t*.817,1.26,s*d),.047)

def transit(k,m):
    if k in ("tram","cableCar"):
        coach(k)
    elif k=="railSegment":
        for s in SIDES:
            x=s*.881
            box("iron",(x,.173,0),(.118,.189,6))
            box("rivetSteel",(x,.274,0),(.163,.072,6),.016)
            if not far:
                box("iron",(x,.142,0),(.265,.044,6))
                for z in (-2.69,2.69):
                    box("rust",(x+.073*s,.203,z),(.034,.091,.483))
        for j in range(11):
            z=(j-5)*.544
            box("darkWood" if j%3 else "boardwalk",(0,.067,z),(2.71,.134,.269),.02)
            for s in SIDES:
                box("rust",(.881*s,.141,z),(.55,.051,.201))
                if far:
                    continue
                for t in SIDES:
                    disc("rivetSteel",(.881*s+t*.198,.186,z),.064,.066,6)
    elif k=="locomotive":
        box("castIron",(0,.601,0),(2.166,.281,5.24),.041)
        for s in SIDES:
            for z in (-1.69,-.291,1.421):
                wheel(1.074*s,.457,z,.457,s)
            if not far:
                box("rivetSteel",(1.229*s,.381,-.138),(.089,.119,3.29),.022)
                for z in (-1.69,-.291,1.421):
                    rod("brass",(1.245*s,.381,z),(1.311*s,.381,z),.074)
                path("copperPipe",[(s*.739,.814,2.197),(s*.739,1.465,2.197),
                                   (s*.739,1.465,-1.421)],.061,8)
        rod("castIron",(0,1.31,-1.14),(0,1.31,2.345),.709,16)
        if not far:
            for z in (-.63,.336,1.271,2.252):
                loop("brass",(0,1.31,z),.705,.044,Z,16)
            rod("iron",(0,1.31,2.32),(0,1.31,2.436),.54,16)
            rod("stainedAmber",(0,1.31,2.431),(0,1.31,2.531),.214,12)
            for j in range(-6,7):
                box("lacquerRed",(j*.177,.435,2.608),(.116,.128,.816),angle=.562,axis=X)
        else:
            box("lacquerRed",(0,.435,2.608),(2.16,.128,.816),angle=.562,axis=X)
        turn("soot",(0,1.91,1.558),[(0,.261),(.33,.195),(.49,.329),(.584,.339)],12)
        bead("bronze",(0,2.01,.011),.294,12)
        box("felt",(0,1.019,-1.797),(2.102,.732,1.586),.055)
        box("glass",(0,1.804,-1.797),(1.962,.852,1.49))
        for s in SIDES:
            for t in SIDES:
                box("iron",(.986*s,1.812,-1.797+.741*t),(.131,.935,.139))
        box("zincRoof",(0,2.305,-1.797),(2.471,.219,2.103),.058)
    elif k in ("wagon","rickshaw"):
        wagon=k=="wagon"
        w,d,r=(.969,1.654,.531) if wagon else (.763,.771,.664)
        box("boardwalk",(0,.801,0),(w*2,.211,d*2),.033)
        for s in SIDES:
            for z in ([-1.084,1.084] if wagon else [0]):
                wheel((w+.124)*s,r,z,r,s)
            box("wood",(s*.69,.711,d+.96),(.103,.13,2.52),angle=-.111,axis=X)
            box("leather",(s*.69,.839,d+2.047),(.138,.168,.385),angle=-.111,axis=X)
            box("darkWood",(s*w,1.098,0),(.13,.462,2*d))
            if not far:
                for z in (-d*.872,0,d*.872):
                    box("iron",(s*(w+.078),1.039,z),(.06,.623,.135))
                for t in SIDES:
                    rod("brass",(w*s,.831,t*d),(w*s,1.487,t*d),.063)
                    bead("brass",(w*s,1.487,t*d),.077)
        if wagon:
            for z in (-1.084,1.084):
                rod("castIron",(-1.119,r,z),(1.119,r,z),.096)
                for s in SIDES:
                    box("iron",(.699*s,.617,z),(.13,.242,.263))
            box("wood",(0,1.11,-d),(2*w,.491,.091))
            crate(-.478,.91,.561,.761,"rattan",False)
            if not far:
                keg(.426,.91,.737,.929)
                crate(-.438,.91,-.587,.863)
                keg(.479,.91,-.621,.821)
        else:
            box("velvet",(0,1.071,0),(1.413,.391,1.23),.066)
            box("brocade",(0,1.481,-.591),(1.463,.968,.332),.073,-.218,X)
            for s in SIDES:
                box("lacquer",(s*.556,.387,.635),(.07,.781,.082),angle=-.225,axis=X)
                rod("bronze",(.762*s,1.177,.333),(.762*s,2.206,-.227),.047)
            if not far:
                for i in range(9):
                    bead("gold",((i-4)*.144,1.54,-.396),.031)
                c.cloth("fringe",(0,2.143,.296),1.47,.219,"velvet",folds=6,rows=3,amplitude=.032,sag=.05)
        # Canvas roof supported by the actual curved yokes.
        count=6 if far else 16
        zs=([-d,d] if wagon else [-.98,.281]) if far else (
            [-d,-d/2,0,d/2,d] if wagon else [-.98,-.56,-.141,.281])
        pts=[]
        for j,z in enumerate(zs):
            curve=[]
            for i in range(count+1):
                a=pi*i/count
                curve.append((w*cos(a),1.256+1.14*sin(a) if wagon else 1.843+.554*sin(a),z))
            if not far:
                path("darkWood" if wagon else "brass",curve,.046,5)
            pts+=curve
        c.mesh("hood",pts,c._grid(count,len(zs)-1),"canvas" if wagon else "velvet",double_sided=True)
    elif k=="zipHook":
        # Twin running pulleys with an open safety hook and sprung catch.
        for s in SIDES:
            z=s*.53
            rod("castIron",(-.186,2.091,z),(.186,2.091,z),.375,16)
            if far:
                for t in SIDES:
                    loop("bronze",(.183*t,2.091,z),.35,.052,X,20)
                    rod("rivetSteel",(.184*t,2.091,z),(.398*t,2.091,z),.124)
                    rod("iron",(.267*t,2.091,z),(.267*t,1.461,0),.118)
            else:
                for t in SIDES:
                    loop("bronze",(.183*t,2.091,z),.35,.052,X,16,6)
                    rod("rivetSteel",(.184*t,2.091,z),(.398*t,2.091,z),.124,10)
                    rod("iron",(.267*t,2.091,z),(.267*t,1.461,0),.118,8)
        for s in SIDES:
            box("rust",(.262*s,1.887,0),(.128,.505,1.46),.043)
        box("iron",(0,1.511,0),(.652,.267,.554),.058)
        turn("bronze",(0,.856,0),[(0,.153),(.153,.144),(.231,.244),(.376,.244),(.54,.193)],12)
        curve=[(0,1.074,0),(-.372,.846,0)]
        for j in range(5 if far else 13):
            a=pi+j*pi/(4 if far else 12)
            curve.append((.39*cos(a),.531+.391*sin(a),0))
        path("rivetSteel",curve,.137,10)
        rod("brass",(.366,.56,0),(.011,.954,0),.055)
    else:
        raise KeyError(k)


def dais(k,m):
    # Match the footprint to the trade: memorial stairs, cruciform clock court,
    # octagonal scale dais, paved well apron and radial water / sun terraces.
    if k in ("clockPillar","obelisk","wellHouse"):
        clock = k=="clockPillar"
        memorial = k=="obelisk"
        mat = ("blackwellShale" if m else "aldenPlinth") if clock else (
            ("granite" if m else "mornhallCutRock") if memorial else ("mossJoint" if m else "wetCobble"))
        step = "weatheredStone" if m else "copingStone"
        for j in range(3):
            w=4-j*(.51 if memorial else .382)
            y=.071+j*.142
            if clock:
                box(mat,(0,y,0),(w,.142,w*.647),.036)
                for s in SIDES:
                    box(step,(0,y,w*.409*s),(w*.647,.142,w*.184),.022)
            elif memorial:
                box(mat if j!=1 else step,(0,y,0),(w,.142,3.28-j*.351),.033)
            else:
                box(step if j==1 else mat,(0,y,0),(w,.142,2.95-.39*j),.025)
                for s in SIDES:
                    box(step,(0,y,s*(1.62-.195*j)),(2.016-.092*j,.14,.292))
        if far:
            return
        if memorial:
            for s in SIDES:
                for t in SIDES:
                    box("bronze",(1.262*s,.449,t*.944),(.131,.053,.475),.019)
                    box("bronze",(1.12*s,.448,t*1.118),(.411,.051,.124),.016)
                for j in range(7):
                    box("stairNosing",((j-3)*.48,.151,s*1.539),(.457,.027,.14),.01)
        elif clock:
            for s in SIDES:
                for t in SIDES:
                    turn("bronze",(.991*s,.138,1.471*t),[(0,.124),(.161,.104),(.317,.075),(.364,.119)])
                    bead("gold",(.991*s,.581,1.471*t),.089)
                box("bronze",(1.409*s,.437,0),(.117,.027,1.812))
        else:
            for s in SIDES:
                for j in range(7):
                    x=(j-3)*.373
                    box("riverPebble",(x,.427,s*.962),(.336,.05,.225),.022)
                box("boardwalk",(0,.437,s*1.211),(1.804,.036,.223),.015)
        return
    if k=="scaleStatue":
        turn("granite",(0,0,0),[(0,2),(.159,2),(.159,1.716),(.294,1.716),(.294,1.491),(.423,1.491)],8)
        for s in SIDES:
            turn("weatheredStone",(1.402*s,.282,0),[(0,.55),(.182,.55),(.237,.418)],12)
            disc("brass",(1.402*s,.53,0),.33,.033,12)
            if not far:
                loop("gold",(1.402*s,.524,0),.392,.021,Y,12)
                for j in range(7):
                    box("bronze",((j-3)*.261,.428,1.089*s),(.154,.043,.379-.035*abs(j)),.012)
        return
    n=(16 if m else 24) if k=="sundialDais" else (12 if m else 20)
    turn("retainAshlar" if m else "marble",(0,0,0),
         [(0,2),(.139,2),(.139,1.783),(.282,1.783),(.282,1.54),(.427,1.54)],n)
    if far:
        return
    for y,r in ((.091,2),(.224,1.783),(.365,1.54)):
        disc("bronze",(0,y,0),r+.004,.034,n)
    for i in range(n):
        a=i*tau/n
        box("gold" if i%3==0 else "stone",(1.314*sin(a),.431,1.314*cos(a)),
            (.109 if i%3==0 else .054,.021,.343),angle=a,axis=Y)
    loop("bronze",(0,.432,0),1.125,.026,Y,n)

def sundial(m):
    turn("aldenFloorSun" if m else "sandstone",(0,.419,0),[(0,.889),(.157,.883),
        (.311,.593),(.924,.413),(1.081,.987),(1.17,1.317)],16)
    disc("bronze",(0,1.637,0),1.417,.122,24)
    disc("marble",(0,1.709,0),1.279,.052,24)
    if m:
        loop("gold",(0,2.751,0),1.014,.069,Z,32,6)
        loop("bronze",(0,2.751,0),.947,.044,(.8,.47,.22),28)
        rod("brass",(-.681,1.871,0),(.697,3.651,0),.055)
        bead("aldenRoofOchre",(0,2.751,0),.265,12)
    else:
        badge("bronze",0,1.711,0,[(-.91,0),(.634,0),(.634,1.55)],.128)
        badge("gold",0,1.765,.064,[(-.493,0),(.514,0),(.514,1.018)],.04)
        rod("gold",(-.961,1.694,0),(.751,3.341,0),.067)
        bead("stainedAmber",(.731,3.341,0),.149,12)
    for i in range(12 if far else 36):
        a=tau*i/(12 if far else 36)
        box("bronze",(1.063*sin(a),1.744,1.063*cos(a)),(.063,.034,.341 if far or i%3==0 else .14),
            angle=a,axis=Y)
    if not far:
        loop("gold",(0,1.747,0),.795,.032,Y,24)
        for i in range(8):
            a=tau*i/8
            bead("gold",(.683*cos(a),1.758,.683*sin(a)),.069)

def fountain(m):
    mat="verdigrisCopper" if m else "marble"
    # Concentric flared bowls. Return lip extends below the water surface.
    for i,(h,r) in enumerate([(0.413,1.739),(1.752,1.068),(2.793,.59)]):
        turn(mat,(0,h,0),[(0,r*.68),(.292,r),(.412,r),(.412,r-.098),(.26,r-.114)],16)
        disc("water",(0,h+.333,0),r-.086,.026,16)
        if not far:
            loop("bronze",(0,h+.313,0),r,.041,Y,16)
        if i:
            n=4 if far else (8 if m else 6)
            for j in range(n):
                a=tau*(j/n+i*.07)
                bottom=.757 if i==1 else 2.095
                pts=[]
                for q in range(3 if far else 6):
                    t=q/(2 if far else 5)
                    d=r-.058+.412*t
                    y=h+.337+.508*t-(h+.845-bottom)*t*t
                    pts.append((d*cos(a),y,d*sin(a)))
                path("water",pts,.038,4)
    turn("bronze",(0,.719,0),[(0,.43),(.863,.216),(1.032,.451),(1.413,.238),(2.078,.122)],12)
    if m:
        for i in range(5):
            a=tau*i/5
            rod("copper",(0,3.121,0),(.381*cos(a),3.723,.381*sin(a)),.067)
        bead("stainedAmber",(0,3.579,0),.237,12)
        disc("bronze",(0,3.356,0),.153,.487)
    else:
        turn("water",(0,3.097,0),[(0,.182),(.451,.071),(.63,.157),(.771,.028)],12)

def clocktower(m):
    stone="blackwellShale" if m else "aldenLoessWall"
    box(stone,(0,1.224,0),(1.28,1.62,1.28),.065)
    for h in (.54,1.97,3.202):
        box("copingStone",(0,h,0),(1.701,.209,1.701),.054)
    for s in SIDES:
        for t in SIDES:
            if not far:
                turn("bronze",(.631*s,.638,.631*t),[(0,.149),(.144,.11),(.226,.077),(1.112,.077),(1.261,.141)],10)
        if not far:
            box("darkWood",(0,1.26,.646*s),(.81,1.046,.095),.023)
            for i in range(4):
                box("brass",(0,.996+i*.181,.701*s),(.526-.052*i,.042,.032))
    if m:
        for s in SIDES:
            for t in SIDES:
                box("darkWood",(.641*s,2.605,.641*t),(.138,1.22,.138))
        turn("bronze",(0,2.23,0),[(0,.554),(.116,.483),(.221,.39),(.711,.267),(.796,.073)],16)
        disc("iron",(0,3.066,0),.065,.204)
        bead("gold",(0,2.189,0),.126)
        loop("gold",(0,2.361,0),.462,.038)
        turn("blackwellRoofSlate",(0,3.264,0),[(0,1.37),(.39,.176)],8)
        # Silhouette of a copper swallow-tail wind vane above the bell opening.
        disc("brass",(0,3.783,0),.033,.426)
        badge("gold",0,3.863,0,[(-.584,0),(-.33,-.121),(-.33,-.032),(.228,-.032),(.559,-.124),
                                (.48,0),(.559,.124),(.228,.032),(-.33,.032),(-.33,.121)])
    else:
        box("darkWood",(0,2.597,0),(1.41,1.171,1.41))
        for s in SIDES:
            rod("brass",(0,2.583,.674*s),(0,2.583,.789*s),.567,20)
            rod("marble",(0,2.583,.782*s),(0,2.583,.819*s),.491,20)
            for a,l in ((-.927,.279),(.631,.398)):
                rod("iron",(0,2.583,.841*s),(l*sin(a)*s,2.583+l*cos(a),.841*s),.036)
            if not far:
                for i in range(12):
                    a=i*pi/6
                    box("iron",(.425*sin(a),2.583+.425*cos(a),.821*s),(.034,.09,.038),angle=-a)
        turn("verdigrisCopper",(0,3.304,0),[(0,1.318),(.448,.284)],8)
        bead("gold",(0,3.818,0),.169,10)

def memorial(m):
    turn("granite",(0,.411,0),[(0,1.237),(.244,1.237),(.316,.972),(.712,.893)],8)
    if m:
        badge("obsidian",0,1.061,0,[(-.91,0),(.91,0),(.91,1.654),(.653,2.093),(0,2.361),
                                         (-.653,2.093),(-.91,1.654)],.771)
        loop("gold",(0,2.62,.422),.451,.054,Z,24)
        for s in SIDES:
            disc("weatheredStone",(1.023*s,.756,0),.319,.674)
            turn("bronze",(1.023*s,1.072,0),[(0,.179),(.234,.342),(.283,.342)],10)
            for j in range(3 if not far else 1):
                bead("paper",(1.023*s+.139*(j-1),1.386,.033),.107)
        badge("bronze",0,2.571,.404,[(0,-.281),(.18,.031),(0,.335),(-.18,.031)])
    else:
        turn("mornhallCutRock",(0,1.049,0),[(0,.834),(2.284,.486),(2.811,.047)],4)
        turn("bronze",(0,3.283,0),[(0,.517),(.63,.038)],4)
        for i in range(4):
            a=i*pi/2
            rod("gold",(.814*cos(a),1.083,.814*sin(a)),(.481*cos(a),3.326,.481*sin(a)),.043)
        for s in SIDES:
            for t in SIDES:
                turn("bronze",(.891*s,.411,.891*t),[(0,.229),(.077,.181),(.381,.103),(.566,.19)],8)
                bead("crystal",(.891*s,1.054,.891*t),.152,8)
    for s in SIDES:
        z=.412 if m else .671
        box("bronze",(0,1.538,s*z),(.918,.681,.086),.042)
        for i in range(4):
            box("gold",(0,1.374+i*.115,s*(z+.049)),(.626-.113*(i%3),.035,.018))

def well(m):
    turn("stone",(0,.406,0),[(0,1.063),(.781,1.063),(.781,.814),(.201,.814)],16)
    disc("water",(0,.755,0),.832,.048,16)
    loop("copingStone",(0,1.166,0),.959,.159,Y,16,6)
    for s in SIDES:
        box("cedarWood",(s*1.22,1.637,0),(.224,2.516,.255),.031)
        box("darkWood",(s*.953,2.543,0),(.127,.879,.191),angle=s*.713)
        if not far:
            box("bronze",(s*1.221,.581,0),(.32,.335,.355),.033)
    rod("wood",(-1.462,2.043,0),(1.462,2.043,0),.134,12)
    rod("ropeHemp",(-.461,2.043,0),(.461,2.043,0),.223,14)
    rod("ropeHemp",(0,2.043,.166),(0,.798,.166),.031)
    path("iron",[(1.407,2.043,0),(1.407,1.64,.236),(1.761,1.64,.236)],.065)
    box("darkWood",(0,2.851,0),(2.949,.176,.214))
    if m:
        turn("verdigrisCopper",(0,2.913,0),[(0,1.866),(.554,1.024),(.793,.223)],12)
        bead("gold",(0,3.801,0),.145)
        if not far:
            for j in range(12):
                a=tau*j/12
                path("brass",[(1.859*cos(a),2.933,1.859*sin(a)),(1.024*cos(a),3.48,1.024*sin(a)),
                              (.163*cos(a),3.728,.163*sin(a))],.032)
    elif far:
        for s in SIDES:
            box("clayRoofTile",(0,3.233,s*.679),(3.463,.139,1.574),angle=s*.441,axis=X)
    else:
        c.roof("eaves",(0,2.916,0),3.463,2.782,.716,"clayRoofTile",lift=.174,tiles=12,rows=4)
        rod("terracotta",(-1.799,3.647,0),(1.799,3.647,0),.112,10)
    turn("wood",(-.233,1.225,.968),[(0,.175),(.418,.227),(.418,.169),(.091,.14)],10)
    if not far:
        c.arch("bail",(-.233,1.614,.968),.444,.264,.036,.036,"iron",steps=5)

def scales(m):
    turn("marble",(0,.417,0),[(0,.916),(.196,.87),(.274,.427),(.536,.289),
                             (1.938,.203),(2.127,.431),(2.282,.407)],16)
    disc("bronze",(0,2.954,0),.114,.732,12)
    box("bronze",(0,3.25,0),(3.27,.184,.182),.03,.142 if m else 0)
    if m:
        loop("brass",(0,3.359,0),.44,.055,Z,20)
        for s in SIDES:
            badge("gold",s*.603,3.328,.074,[(-.394*s,0),(.319*s,.398),(.107*s,-.023)])
    else:
        bead("gold",(0,3.521,0),.316,16)
        loop("brass",(0,3.541,0),.402,.042,Z,24)
    for s in SIDES:
        x=1.402*s
        y=3.25+(.199*s if m else 0)
        bead("brass",(x,y,0),.157,10)
        for j in range(3):
            a=tau*j/3
            rod("bronze",(x,y,0),(x+.473*cos(a),y-1.141,.473*sin(a)),.032,8)
        turn("bronze",(x,y-1.386,0),[(0,.106),(.194,.496),(.262,.499),(.217,.396)],16)
        if not far:
            loop("gold",(x,y-1.159,0),.503,.033,Y,16)
            if m and s<0:
                for i in range(3):
                    bead("crystal",(x+.191*(i-1),y-1.021,.04*sin(i)),.174)
    if not far:
        for i in range(12):
            a=tau*i/12
            rod("bronze",(.28*cos(a),.869,.28*sin(a)),(.226*cos(a),2.39,.226*sin(a)),.036)

def monument(k,m):
    dais(k,m)
    {"sundialDais":sundial, "fountainTiered":fountain, "clockPillar":clocktower,
     "obelisk":memorial, "wellHouse":well, "scaleStatue":scales}[k](m)


if __name__=="__main__":
    main()
