"""Original terrain joints, in Three.js metres. Run in Blender 4.5 LTS background."""
import json
from collections import Counter
from hashlib import sha256
from math import cos, sin, tau, sqrt, pi
from pathlib import Path
import sys

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
OUT = ROOT / 'web/world/scene-assets/models/arch/v4_terrain'
SPEC = ROOT / 'docs/v4-map-overhaul/design-spec/data/assets.v4.json'
MANIFEST = HERE / 'v4_manifests/arch_terrain.json'
sys.path.insert(0, str(HERE))
sys.dont_write_bytecode = True
import common as c
from mathutils import Vector

ASH, CAP, GREEN = 'retainAshlar', 'copingStone', 'moss'
ROCK, GROUT = 'weatheredStone', 'mortar'
STONE, IRON, WOOD = 'stone', 'iron', 'wood'
GR, TIDE, WET = 'granite', 'tidalWet', 'wetLine'
REGION = {
    'alden': ('aldenLoessWall', 'aldenPlinth'),
    'ashport': ('ashportTarGranite', 'ashportBarnacle'),
    'velk': ('velkIceBrick', 'iceCrack'),
    'kalmor': ('kalmorBasaltCol', 'kalmorSlagFoot'),
    'sylvane': ('sylvaneCarvedCedar', 'sylvaneMossFoot'),
    'blackwell': ('blackwellShale', 'blackwellDampFoot'),
    'mornhall': ('mornhallCutRock', 'mornhallOreVein'),
    'yoimi': ('yoimiIshigaki', 'yoimiBlackTile'),
}


def block(name, mat, x0, x1, y0, y1, z0, z1, bevel=0):
    return c.box(name, ((x0+x1)/2, (y0+y1)/2, (z0+z1)/2),
                 (x1-x0, y1-y0, z1-z0), mat, bevel, 1)


def loft(name, mat, rings):
    """CCW sections looking back down the sweep axis. Closed solid, shared arrises."""
    # Correct the winding for returns drafted from the opposite end.
    ring = list(map(Vector,rings[0]))
    normal = sum((a.cross(b) for a,b in zip(ring,ring[1:]+ring[:1])), Vector())
    if normal.dot(Vector(rings[-1][0])-ring[0]) < 0:
        rings = [r[::-1] for r in rings]
    n = len(rings[0])
    last = n*(len(rings)-1)
    faces = [tuple(reversed(range(n))), tuple(range(last, last+n))]
    for k in range(0, last, n):
        for i in range(n):
            a, b = k+i, k+(i+1)%n
            faces.append((a, b, b+n, a+n))
    return c.mesh(name, sum(rings, []), faces, mat)


def face(name, mat, poly, back, front):
    return loft(name, mat, [[(x,y,z) for x,y in poly] for z in (back,front)])


def slab(name, mat, poly, bottom, top):
    # CCW on paper (x,z) points toward -Y.
    return loft(name, mat, [[(x,y,z) for x,z in poly] for y in (top,bottom)])


def section(name, mat, xa, xb, yz):
    return loft(name, mat, [[(x,y,z) for y,z in yz] for x in (xa,xb)])


def intervals(a, b, n, shift=False):
    step = (b-a)/n
    cuts = [a] + [a+(i-.5*shift)*step for i in range(1,n+shift)] + [b]
    return zip(cuts, cuts[1:])


def torus(name, mat, x, y, z, r, gauge, count=12):
    # Vertical ring in the face of a quay or anchor plate.
    verts, faces = [], []
    for i in range(count):
        a = i*tau/count
        for j in range(5):
            b = j*tau/5
            rr = r + gauge*cos(b)
            verts.append((x+rr*cos(a), y+rr*sin(a), z+gauge*sin(b)))
            p,q = i*5+j, i*5+(j+1)%5
            faces.append((p,(p+5)%(5*count),(q+5)%(5*count),q))
    c.mesh(name, verts, faces, mat)


def seep(x,y,z,w,h,mat=GREEN):
    face('wick',mat,[(x-w*.51,y),(x-w*.32,y-h*.28),(x-w*.16,y-h*.21),
                     (x-w*.10,y-h),(x+w*.07,y-h*.36),(x+w*.38,y-h*.26),
                     (x+w*.47,y+.015)],z-.07,z)


def spout(x,y,z,stone,shadow):
    # Four jambs around a deep recess with a projecting drip sill.
    block('throat',shadow,x-.137,x+.137,y-.102,y+.102,z-.105,z-.071)
    for a in (x-.18,x+.12):
        block('cheek',stone,a,a+.06,y-.105,y+.105,z-.16,z+.015)
    block('brow',stone,x-.21,x+.21,y+.10,y+.17,z-.15,z+.045)
    block('lip',stone,x-.195,x+.195,y-.16,y-.10,z-.16,z+.065)
    seep(x,y-.15,z-.025,.29,.32,shadow)


def wall(v,w,h,d,rng):
    # A full-width sealed back follows the street edge. Facets on the
    # waterside bend independently, leaving the nominal chord at z=0.
    arc = {'curveR6':6, 'curveR12':12}.get(v)
    if arc:
        cuts = [-2+i*.5 for i in range(9)]
        def nose(x):
            return d - arc + sqrt(arc*arc-x*x)
    elif 'Corner' in v:
        inner = v=='innerCorner'
        cuts = [-2,-1.69,-1.54,0,1.54,1.69,2]
        def nose(x):
            t = min(1,max(0, (x-1.54 if inner else -1.54-x)/.15))
            return d-.43*(1-t if inner else t)
    else:
        cuts = [-2,0,.5,1.25,2] if v=='stepDown' else [-2,-1,0,1,2]
        def nose(x):
            return d

    def band(name,mat,a,b,low,high,inset,back=None,lip=0):
        rings = []
        for x in [a]+[t for t in cuts if a<t<b]+[b]:
            f = nose(x)-inset
            z = 0 if back is None else f-back
            ring = [(low,z),(high,z)]
            if lip:
                ring += [(high,f-lip),(high-lip,f),(low+lip,f),(low,f-lip)]
            else:
                ring += [(high,f),(low,f)]
            rings.append([(x,y,depth) for y,depth in ring])
        loft(name,mat,rings)

    band('buried footing',ROCK,-2,2,-h,-h+.37,.027)
    band('damp course',GREEN,-2,2,-h+.36,-h+.435,.063)
    spans = [(-2,.5,0),(.5,1.25,-.22),(1.25,2,-.44)] if v=='stepDown' else [(-2,2,0)]
    for left,right,top in spans:
        band('hearting',GROUT,left,right,-h+.42,top-.155,.192)
        band('coping bed',ROCK,left,right,top-.235,top-.147,.06)
        for a,b in intervals(left,right,max(1,round((right-left)/.78))):
            band('weathered coping',CAP,a+.006,b-.006,top-.151,top,0,None,.032)
        count = max(2,round((h+top-.65)/.482))
        for j,(bot,up) in enumerate(intervals(-h+.427,top-.222,count)):
            n = max(1,round((right-left)/(.92 if j%3 else 1.05)))
            for a,b in intervals(left,right,n,j%2==1 and n>1):
                band('bond',ROCK if rng.random()<.19 else ASH,a+.011,b-.011,
                     bot+.012,up-.011,rng.uniform(.094,.133),.134)
        for j in range(4 if right-left>1 else 1):
            x = rng.uniform(max(-1.36,left+.12), min(1.36,right-.12)) if right-left>1 else (left+right)/2
            y = top-.22 if not j%2 else -h+.44+(h+top-.65)/count
            seep(x,y,nose(x)-.073,.21+rng.random()*.18,rng.uniform(.13,.34))
    for x in (-.93,.92) if v!='stepDown' else (-.82,):
        spout(x,-h+.76,nose(x)-.077,ROCK,GREEN)


def regional(v,w,h,d,rng):
    bottom = -h+.45
    block('toe',ASH,-2,2,-h,bottom-.05,0,.975)
    block('salt band',GREEN,-2,2,bottom-.052,bottom+.035,0,.933)
    block('backfill',ASH,-2,2,bottom,-.14,0,.66)
    block('drip course',CAP,-2,2,-.24,-.138,0,.91)
    for a,b in intervals(-2,2,7 if v in ('velk','blackwell') else 5):
        section('crown',CAP,a+.006,b-.006,[(-.14,0),(0,0),(0,.952),(-.048,1),(-.11,1),(-.14,.965)])
    if v=='kalmor':
        # Fluted colonnade of fractured hexagonal basalt, alternating seams.
        for i,(a,b) in enumerate(intervals(-2,2,9)):
            f = rng.uniform(.84,.99)
            p = [(a+.01,.58),(b-.01,.58),(b-.01,f-.11),(b-.137,f),(a+.12,f),(a+.01,f-.12)]
            t = bottom*(-.15*(i%4)+.79)
            slab('column base',ASH,p,bottom,t)
            slab('column neck',ASH,p,t+.027,-.212)
            block('slag break',GREEN,a+.047,b-.047,t-.018,t+.05,.62,f-.041)
    elif v=='sylvane':
        for i,(a,b) in enumerate(intervals(-2,2,14)):
            face('split stave',ASH,[(a+.01,bottom),(b-.01,bottom),(b-.012,-.21),
                                   (a+.045,-.21)],.643,rng.uniform(.712,.76))
        for t in (.2,.74):
            y = t*bottom
            block('walers',CAP,-2,2,y-.065,y+.065,.727,.841)
        for i,x in enumerate((-1.56,-.38,.81,1.59)):
            s = (-1)**i
            path = [(x,-.18,.78),(x+.18*s,bottom*.48,.838),(x,bottom*.79,.86),(x-.24*s,bottom,.9)]
            for k,(a,b) in enumerate(zip(path,path[1:])):
                c.beam('root',a,b,.138-.023*k,ASH,7)
            c.beam('root spur',path[2],(x+.31*s,bottom,.897),.073,GREEN,6)
    elif v=='yoimi':
        # Interlocking tortoise-shell masonry, cut back to the joint at each end.
        rows = round((-bottom-.2)/.46)
        step = (-bottom-.2)/rows
        for j in range(rows):
            y = bottom+step*(j+.5)
            for i in range(5+j%2):
                x = -2+.8*(i+.5-.5*(j%2))
                p = [(max(-2,min(2,x+dx)),y+dy*step) for dx,dy in
                     [(-.387,-.313),(0,-.641),(.387,-.313),(.387,.313),(0,.641),(-.387,.313)]]
                if x<=-1.999: p = p[1:5]
                if x>=1.999: p = p[4:]+p[:2]
                p = [(u,max(bottom,min(-.18,t))) for u,t in p]
                face('shell',ASH,p,.63,.78+.17*j/max(1,rows-1)+rng.uniform(-.024,.024))
    elif v=='mornhall':
        # Quarry faces divided by jagged ore faults, with shallow chisel picks.
        rows = 5 if h>3 else 3
        for j,(low,up) in enumerate(intervals(bottom,-.2,rows)):
            for a,b in intervals(-2,2,3,j%2==1):
                z = rng.uniform(.78,.9)
                face('hewn rock',ASH,[(a+.01,low+.137),(a+.11,low+.012),(b-.08,low+.02),
                    (b-.015,low+.27),(b-.04,up-.012),(a+.03,up-.013)],.61,z)
                for k in range(3):
                    x = a+.18+k*.087
                    face('chisel',CAP,[(x,up-.17),(x+.032,up-.22),(x+.111,up-.062)],z-.02,z+.017)
        for sign in (-1,1):
            c.trim('vein',[(sign*x,t*bottom,.909) for x,t in
                  [(1.66,.99),(1.28,.78),(1.57,.62),(.86,.32),(.99,.17)]],.045,.15,GREEN)
    else:
        pitch,cols = {'alden':(.55,4),'ashport':(.72,3),'velk':(.45,4),'blackwell':(.256,3)}[v]
        rows = round((-bottom-.23)/pitch)
        for j,(y,t) in enumerate(intervals(bottom,-.22,rows)):
            for a,b in intervals(-2,2,cols,j%2==1):
                z = rng.uniform(.76,.825)
                if v=='blackwell':
                    face('split shale',ASH,[(a+.014,y+.022),(b-.071,y+.007),(b-.014,t-.029),
                                          (a+.08,t-.006)],.65,z+.052*(j%3))
                elif v=='velk':
                    section('ice course',ASH,a+.009,b-.009,[(y+.01,.64),(t-.01,.64),(t-.01,z-.042),
                            (t-.052,z),(y+.051,z),(y+.01,z-.038)])
                else:
                    block('rubble',ASH,a+.012,b-.012,y+.011,t-.011,.641,z)
        if v=='alden':
            for x in (-1.29,0,1.29):
                for s in (-1,1):
                    block('adobe pier',ASH,x+s*.471-.083,x+s*.471+.083,bottom,-.88,.75,.933)
                c.arch('sun course',(x,-.88,.844),.942,.461,.164,.195,CAP,steps=4)
                face('key',ASH,[(x-.073,-.499),(x+.073,-.499),(x+.123,-.248),(x-.123,-.248)],.71,.993)
        elif v=='ashport':
            for x in (-1.46,1.46):
                block('tar fender',ASH,x-.146,x+.146,bottom,-.19,.69,.944,.03)
                for y in (-.57,bottom+.41):
                    block('strap',GREEN,x-.173,x+.173,y-.078,y+.078,.733,.967)
                    c.beam('spike',(x,y,.942),(x,y,.997),.052,CAP,6)
            torus('mooring',CAP,0,-.71,.916,.156,.03)
            block('eye',ASH,-.11,.11,-.613,-.46,.74,.964)
        elif v=='velk':
            for i in range(17):
                x = -1.86+i*.23
                face('ice tooth',CAP,[(x-.085,-.193),(x,-rng.uniform(.34,.82)),(x+.072,-.193)],.788,.897)
        else:
            for x in (-1.33,.95):
                for t in (.28,.7):
                    y = t*bottom
                    face('tie plate',CAP,[(x-.194,y),(x,y-.237),(x+.194,y),(x,y+.237)],.735,.945)
                    c.beam('dog',(x,y,.915),(x,y,.99),.062,ASH,6)
    for x in (-1.11,.48,1.24):
        seep(x,bottom+.13,.956,.46,.205)
    spout(.22,bottom+.39,.919,CAP,GREEN)


def terrace(v,w,h,d,rng):
    block('foot',STONE,0,w,0,.14,-.2,.2,.019)
    for x in (.146,w-.146):
        block('newel',STONE,x-.131,x+.131,.118,.912,-.154,.154,.018)
        block('neck',IRON,x-.138,x+.138,.775,.834,-.17,.17)
        block('finial',STONE,x-.146,x+.146,.896,h,-.19,.19,.027)
        seep(x,.235,.162,.151,.092,'grass')
    if v=='planter':
        for sign in (-1,1):
            z = sign*.15
            block('trough',WOOD,.238,w-.238,.13,.58,z-.047,z+.047)
            block('rolled rim',IRON,.26,w-.26,.542,.614,z-.05,z+.05)
            for i in range(1,int(w*2)):
                x = i*.5
                block('hoop',IRON,x-.028,x+.028,.14,.56,z-.05,z+.05)
        block('sod','grass',.264,w-.264,.484,.62,-.12,.12)
        for i in range(round(w*5)):
            x = rng.uniform(.45,w-.45)
            for s in (-1,1):
                end = x+s*rng.uniform(.11,.21)
                y = rng.uniform(.73,1.028)
                z = rng.uniform(-.115,.115)
                face('spear','grass',[(x-.047,.59),(x+.046,.59),(end,y)],z-.019,z+.019)
    else:
        block('handrail',WOOD,.16,w-.16,.889,1.014,-.123,.123,.022)
        if v=='balustrade':
            for i in range(int(w*2)):
                x = .31+(w-.62)*(i+.5)/(w*2)
                c.lathe('baluster',(x,.131,0),[(0,.104),(.092,.104),(.135,.066),(.28,.11),
                        (.535,.043),(.618,.074),(.698,.071),(.72,.107),(.771,.107)],STONE,7)
        elif v=='lowWall':
            block('parapet',STONE,.25,w-.25,.135,.78,-.086,.086)
            for j,(lo,hi) in enumerate(intervals(.14,.766,3)):
                for a,b in intervals(.266,w-.266,round(w*1.5),j%2==1):
                    block('brick',STONE,a+.009,b-.009,lo+.01,hi-.009,-.13,.13)
            block('cap',STONE,.241,w-.241,.756,.876,-.165,.165,.013)
            for x in (.46,w-.46):
                block('rail block',IRON,x-.055,x+.055,.87,.91,-.088,.088)
        else:
            for y in (.251,.797):
                block('rail',IRON,.248,w-.248,y-.026,y+.026,-.039,.039)
            for i,(a,b) in enumerate(intervals(.281,w-.281,round(w*2))):
                x = (a+b)/2
                c.cylinder('picket',(x,.512,0),.023,.776,IRON,6)
                c.trim('lozenge',[(x,.262,0),(b-.029,.525,0),(x,.796,0),(a+.029,.525,0),(x,.262,0)],
                       .029,.04,IRON)
                face('rosette',IRON,[(x-.063,.524),(x,.444),(x+.063,.524),(x,.604)],-.05,.05)


def plinth(v,w,h,d,rng):
    r = w/2
    # Foundation thickness varies with terrain. Continuous flat load bed at y=0.
    block('load bed',ASH,-r,r,-.166,0,0,d)
    block('stringer',GROUT,-r+.023,r-.023,-.23,-.16,.025,d-.025)
    runs = [(-r,-r*.33,-h,-h),(-r*.33,r*.33,-1.44,-1.44),(r*.33,r,-1.07,-1.07)] if v=='stepped' else [
            (-r,r,-h,-.83 if v=='sloped' else -h)]
    for x0,x1,y0,y1 in runs:
        def level(x):
            return y0+(y1-y0)*(x-x0)/(x1-x0)
        face('foundation',GROUT,[(x0,y0+.24),(x1,y1+.24),(x1,-.21),(x0,-.21)],.135,d-.162)
        face('toe',ASH,[(x0,y0),(x1,y1),(x1,y1+.36),(x0,y0+.36)],.04,d-.034)
        face('damp line',GREEN,[(x0,y0+.31),(x1,y1+.31),(x1,y1+.395),(x0,y0+.395)],.029,d-.027)
        n = 3 if v!='stepped' else max(1,round((-y0-.6)/.38))
        for j in range(n):
            def course(x,k):
                return (level(x)+.385)*(1-k/n)-.226*k/n
            for a,b in intervals(x0,x1,round((x1-x0)/1.54),j%2==1):
                a+=.009
                b-=.009
                p = [(a,course(a,j)+.012),(b,course(b,j)+.012),
                     (b,course(b,j+1)-.012),(a,course(a,j+1)-.012)]
                # Through stones dress both faces without a second row of shells.
                face('header',ASH,p,rng.uniform(.045,.087),d-rng.uniform(.092,.139))
        for x in (x0+.21,x1-.21):
            low = level(x)+.35
            block('bond pier',ASH,x-.169,x+.169,low,-.212,.02,d-.046)
            for y in (low+.076,-.295):
                block('quoin',GROUT,x-.177,x+.177,y-.057,y+.057,.016,d-.038)
        for x in (x0+.66,x1-.57):
            seep(x,level(x)+.53,d-.063,.42,.23)
    if v=='cellarWindow':
        for a,b in intervals(-r,r,int(w/5)):
            x = (a+b)/2
            block('reveal',GROUT,x-.702,x+.702,-1.213,-.497,d-.159,d-.064)
            block('sill',ASH,x-.836,x+.836,-1.293,-1.175,d-.145,d-.012)
            for e in (-1,1):
                u = x+e*.666
                block('jamb',ASH,u-.08,u+.08,-1.195,-.579,d-.144,d-.026)
            c.arch('relieving arch',(x,-.589,d-.078),1.33,.246,.156,.144,ASH,steps=3)
            for i in range(-2,3):
                u = x+i*.21
                block('grille',ASH,u-.025,u+.025,-1.19,-.483,d-.077,d-.02)
            block('crossbar',ASH,x-.675,x+.675,-.879,-.824,d-.056,d-.009)
    elif v=='flat':
        for i in range(int(w/2)):
            x = -r+1+i*2
            spout(x,-.692,d-.073,ASH,GREEN)


def landing(v,w,h,d,rng):
    r = w/2
    if v=='round':
        p = [(r*cos(tau*i/24),r*sin(tau*i/24)) for i in range(24)]
    elif v=='corner':
        p = [(-r,-r),(.23*r,-r),(.23*r,-.34*r),(.34*r,-.23*r),(r,-.23*r),(r,r),(-r,r)]
    elif v=='tee':
        p = [(-r,-r),(r,-r),(r,.1*r),(.54*r,.1*r),(.44*r,.2*r),(.44*r,r),
             (-.44*r,r),(-.44*r,.2*r),(-.54*r,.1*r),(-r,.1*r)]
    else:
        a = r-.195
        p = [(-a,-r),(a,-r),(r,-a),(r,a),(a,r),(-a,r),(-r,a),(-r,-a)]
    def scale(f):
        return [(x*f,z*f) for x,z in p]
    slab('raft',STONE,scale(.97),0,.124)
    slab('shadow',CAP,scale(.945),.122,.189)
    slab('paving',STONE,scale(.915),.178,h-.006)
    slab('bed',STONE,p,.166,.246)
    for (x,z),(u,t) in zip(p,p[1:]+p[:1]):
        n = max(1,round(sqrt((x-u)**2+(z-t)**2)/.7))
        for i in range(n):
            def point(s,k):
                return ((x+(u-x)*s)*k,(z+(t-z)*s)*k)
            a,b = (i+.016)/n,(i+.984)/n
            slab('rim',CAP,[point(a,1),point(b,1),point(b,.927),point(a,.927)],.238,h)
    if v=='round':
        for j in range(8):
            a = tau*j/8
            def star(angle,length):
                return (r*cos(angle)*length,r*sin(angle)*length)
            slab('compass',CAP,[star(a,.083),star(a-.32,.21),star(a,.77 if j%2==0 else .56),
                               star(a+.32,.21)],.27,h)
        c.cylinder('hub',(0,.284,0),r*.078,.032,CAP,12)
    else:
        for angle in {'corner':[0,pi/2], 'tee':[0,pi,pi/2], 'square':[0,pi,pi/2,-pi/2]}[v]:
            for i in range(3):
                a = (.36+i*.18)*r
                pts = [(a,-.146),(a+.122,0),(a,.146),(a-.086,.146),(a+.036,0),(a-.086,-.146)]
                slab('chevron',CAP,[(x*cos(angle)-z*sin(angle),z*cos(angle)+x*sin(angle))
                     for x,z in pts],.259,h)


def ramp(v,w,h,d,rng):
    # Work in horizontal run t=-z. Toe closes to a line at t=0.
    pitch = h/d
    mat = {'cobble':'cobble','gravel':'mud','plank':WOOD}[v]
    section('fill','mud',-1.49,1.49,[(0,-d),(h-.036,-d),(0,0)])
    section('threshold',mat,-1.34,1.34,[(.007,-.48),(.48*pitch,-.48),(0,0)])
    def strip(name,material,x0,x1,a,b,rise=0):
        section(name,material,x0,x1,[(max(.002,b*pitch-.067),-b),(b*pitch+rise,-b),
                                     (a*pitch+rise,-a),(max(.002,a*pitch-.067),-a)])
    # Kerbs fade back into the deck before the top joint.
    for x in (-1.5,1.3):
        section('kerb',WOOD if v!='cobble' else 'cobble',x,x+.2,
                [(0,-d),(h,-d),(h-.014,.89-d),(.109,-.48),(0,0)])
        for i in range(1,int(d)):
            a = i-.15
            strip('key',WOOD if v=='cobble' else 'cobble',x+.028,x+.172,a,a+.129,.081)
    if v=='plank':
        for i,(a,b) in enumerate(intervals(.48,d-.054,round(d/.34))):
            strip('board',WOOD,-1.326,1.326,a+.006,b-.006)
            if i%3==0:
                for x in (-1.11,1.11):
                    strip('plug','cobble',x-.032,x+.032,a+.111,a+.175,.008)
    elif v=='cobble':
        for j,(a,b) in enumerate(intervals(.48,d-.054,round(d/.58))):
            for x,u in intervals(-1.326,1.326,4,j%2==1):
                strip('sett','cobble',x+.011,u-.011,a+.009,b-.009)
    else:
        for a,b in intervals(.48,d-.054,round(d/.68)):
            strip('gravel','mud',-1.316,1.316,a,b)
            for x in (-.826,.826):
                strip('wheel track','cobble',x-.103,x+.103,a+.01,b-.01,.005)
            for j in range(2):
                x = rng.uniform(-.61,.61)
                strip('pebble','cobble',x,x+rng.uniform(.056,.164),a+.162*j+.051,a+.162*j+.145,.01)
    strip('crest',mat,-1.317,1.317,d-.054,d)


def quay(v,w,h,d,rng):
    r = w/2
    def mooring(x,y,z):
        block('waling',WOOD,x-.203,x+.203,y-.28,y+.225,z-.23,z-.105)
        block('iron plate',IRON,x-.158,x+.158,y-.151,y+.158,z-.136,z-.073)
        c.beam('eye pin',(x,y,z-.142),(x,y,z-.006),.069,IRON,7)
        torus('bow',IRON,x,y-.168,z-.045,.172,.033,10)
        for u in (x-.108,x+.108):
            c.beam('lug',(u,y+.095,z-.101),(u,y+.095,z-.05),.022,IRON,5)

    def batter(a,b,z,high):
        block('submerged',TIDE,a,b,-h,-1.862,0,z-.021)
        block('tidemark',WET,a,b,-1.87,-1.419,0,z-.045)
        block('quay',GR,a,b,-1.44,high,0,z-.104)
        for j,(y,t) in enumerate(intervals(-1.47,high,3)):
            for x,u in intervals(a,b,max(1,round((b-a)/1.4)),j%2==1):
                block('dressed block',GR,x+.015,u-.015,y+.014,t-.014,z-.147,z-rng.uniform(.01,.055))
        for x in (a+.323,b-.472):
            seep(x,-1.263,z,.39,.56,WET)

    def pier(x,z):
        c.cylinder('piling',(x,-1.027,z),.163,1.873,WOOD,6)
        c.cylinder('water stain',(x,-1.67,z),.181,.46,WET,6)
        c.cylinder('pile shoe',(x,-2.112,z),.189,.576,TIDE,6)
        for y in (-.316,-1.279):
            c.cylinder('band',(x,y,z),.181,.114,IRON,6)

    if v=='fingerPier':
        batter(-r,r,.626,-.084)
        block('apron',GR,-r,r,-.157,0,0,.604)
        for a,b in intervals(-r,r,round(w/.424)):
            block('board',WOOD,a+.007,b-.007,-.148,0,.604,3)
        for z in (.803,2.73):
            block('stringer',WOOD,-r,r,-.325,-.14,z-.095,z+.095)
        for x in (-r+.384,0,r-.384):
            pier(x,2.739)
            c.beam('knee',(x,-1.29,2.739),(x,-.186,1.287),.099,WOOD,5)
        for x in (-r+.938,r-.938):
            mooring(x,-.269,2.993)
    elif v in ('wetSteps','slipway'):
        for x in (-r,r-1.122):
            batter(x,x+1.122,2.868,-.177)
            block('coping',GR,x,x+1.122,-.182,0,0,3,.036)
            block('rub rail',WOOD,x+.072,x+1.05,-.566,-.211,2.72,2.885)
            mooring(x+.562,-.394,3)
        a,b = -r+1.11,r-1.11
        block('sill',TIDE,a,b,-h,-1.871,.027,2.993)
        block('wash',WET,a,b,-1.884,-1.721,.03,2.946)
        block('threshold',GR,a,b,-1.73,0,0,.328)
        if v=='wetSteps':
            for j in range(1,10):
                z = .321+(j-1)*.291
                y = -.178*j
                block('tread',GR if j<7 else TIDE,a,b,-1.744,y,z,z+.291)
                for l,u in intervals(a,b,round((b-a)/2.16)):
                    block('nosing',WET,l+.006,u-.006,y-.045,y+.007,z+.201,z+.307)
        else:
            section('launch bed',TIDE,a,b,[(-1.738,.32),(-.009,.32),(-1.689,2.957),(-1.738,2.957)])
            for x in (-.72,.72):
                for half,rise,mat in ((.142,.04,WOOD),(.053,.084,IRON)):
                    section('runner',mat,x-half,x+half,[(-1.757,2.951),(-1.69+rise,2.951),
                        (-.118+rise,.491),(-.178,.491)])
    elif v=='jettyHead':
        batter(-r,r,1.806,-.165)
        block('cope',GR,-r,r,-.192,0,0,1.838)
        for x,u in intervals(-r,r,round(w/1.23)):
            z = rng.uniform(2.67,2.976)
            low = rng.uniform(-1.23,-.84)
            slab('wave toe',TIDE,[(x,1.43),(u,1.43),(u,2.56),(u-.23,3),(x+.162,3),(x,2.65)],-h,-1.61)
            slab('breaker',WET,[(x+.074,1.53),(u-.016,1.618),(u-.037,z-.25),
                               (u-.369,z),(x+.147,z-.08)],-1.69,low)
            section('baffle',GR,x+.169,u-.088,[(low-.076,1.629),(-.257,1.641),(-.253,1.981),
                    (low+.226,z-.212),(low-.076,z-.212)])
        for x in (-r+.75,r-.75):
            mooring(x,-.364,2.243)
    else:
        batter(-r,r,2.795,-.205)
        for a,b in intervals(-r,r,int(w)+1):
            section('coping',GR,a+.006,b-.006,[(-.209,0),(0,0),(0,2.91),(-.09,3),(-.209,3)])
        if v=='quayWall':
            for a,b in intervals(-r,r,int(w/2)):
                x = (a+b)/2
                block('buffer',WOOD,x-.136,x+.136,-1.814,-.198,2.636,2.893)
                for y in (-.29,-1.297):
                    block('shoe',IRON,x-.157,x+.157,y-.081,y+.081,2.627,2.923)
        else:
            for x in (-.345,.345):
                block('ladder stile',IRON,x-.037,x+.037,-2.061,-.191,2.865,2.958)
                for y in (-.44,-1.874):
                    block('lug',IRON,x-.046,x+.046,y-.046,y+.046,2.622,2.902)
            for j in range(7):
                c.beam('rung',(-.345,-.33-j*.267,2.931),(.345,-.33-j*.267,2.931),.033,IRON,6)
            block('wale',WOOD,-r,r,-.896,-.616,2.686,2.827)
            for x in (-r+.212,r-.212):
                block('water gauge',GR,x-.115,x+.115,-1.936,-.212,2.653,2.855)
                for j in range(9):
                    block('mark',WET,x-.103,x+.096-.087*(j%2),-.321-j*.184,-.267-j*.184,2.849,2.875)
        for x in (-r+.536,r-.536):
            mooring(x,-.479,2.968)


def bridge(v,w,h,d,rng):
    # Mitred cheek returns carry the end of the span. Bearings are below datum.
    block('raft',STONE,-3,3,-h,-h+.35,0,3.178)
    block('course',STONE,-2.866,2.866,-h+.33,-.221,0,2.686)
    block('bed',STONE,-3,3,-.297,0,0,2.907)
    for j,(y,t) in enumerate(intervals(-h+.335,-.268,round(h/.788))):
        for a,b in intervals(-2.268,2.268,4,j%2==1):
            block('stone bond',STONE,a+.013,b-.013,y+.011,t-.012,2.597,rng.uniform(2.707,2.773))
    for s in (-1,1):
        x = 2.52*s
        section('wing',STONE,x-.461,x+.461,[(-h,2.126),(-h,4),(-h+.597,4),(-.235,3.214),(-.235,2.126)])
        section('raking coping',STONE,x-.48,x+.48,[(-h+.499,3.798),(-h+.579,4),
                (-.168,3.292),(-.168,3.036)])
        block('bearing',WOOD,x-.448,x+.448,-.42,-.11,2.398,3.42)
        block('plate',IRON,x-.473,x+.473,-.14,-.054,2.481,3.454)
        for u in (x-.351,x+.351):
            c.cylinder('stud',(u,-.044,3.177),.073,.073,IRON,6)
    if v=='stoneArch':
        base = -1.966
        for i in range(13):
            a,b = pi*(i+.012)/13,pi*(i+.988)/13
            def pt(t,f):
                return (f*1.711*cos(t),base+f*1.221*sin(t))
            outer = 1.32 if i==6 else 1.208
            face('voussoir',STONE,[pt(a,1),pt(a,outer),pt(b,outer),pt(b,1)],2.644,3.196 if i==6 else 3.093)
        for s in (-1,1):
            x = s*1.893
            block('pier',STONE,x-.21,x+.21,-h+.273,base,2.6,3.136)
            block('impost',STONE,x-.259,x+.259,base-.087,base+.097,2.653,3.207,.022)
        torus('boss',IRON,0,-1.48,2.896,.37,.047)
        c.beam('pin',(0,-1.48,2.635),(0,-1.48,2.949),.302,STONE,8)
        for sign in (-1,1):
            c.beam('brace',(sign*.282,-1.762,2.906),(-sign*.282,-1.198,2.906),.031,IRON,5)
    elif v=='ironTruss':
        for x in (-1.915,0,1.915):
            block('web',IRON,x-.059,x+.059,-h+.312,-.164,2.579,3.046)
            block('flange',IRON,x-.146,x+.146,-h+.321,-.195,2.965,3.065)
        for s in (-1,1):
            for y,t in intervals(-h+.523,-.386,2 if h>4 else 1):
                for a,b in ((y,t),(t,y)):
                    c.beam('cross tie',(0,a,3.077),(s*1.916,b,3.077),.081,IRON,5)
                for x in (0,1.915*s):
                    if x==0 and s<0: continue
                    block('gusset',IRON,x-.165,x+.165,y-.138,y+.138,3.004,3.161)
                    c.beam('rivet',(x,y,3.142),(x,y,3.228),.073,IRON,6)
        block('transom',WOOD,-2.061,2.061,-.544,-.173,2.768,3.271)
    elif v=='timber':
        for i,(y,t) in enumerate(intervals(-h+.273,-.222,round(h/.294))):
            block('crib',WOOD,-2.143,2.143,y+.012,t-.008,2.671,2.866+.063*(i%2))
        for x in (-1.86,-.506,.506,1.86):
            c.cylinder('pile',(x,-h*.5,3.019),.174,h-.12,WOOD,9)
            for y in (-.396,-h+.62):
                c.cylinder('hoop',(x,y,3.019),.191,.125,IRON,9)
        for s in (-1,1):
            c.beam('knee',(s*.506,-h+.546,3.114),(s*1.862,-.387,3.114),.119,WOOD,6)
    else:
        for s in (-1,1):
            x = s*1.516
            block('deadman',WOOD,x-.19,x+.19,-h+.279,-.121,2.654,3.112,.042)
            c.beam('clevis',(x,-.675,2.827),(x,-.675,3.544),.122,IRON,8)
            torus('shackle',IRON,x,-.939,3.388,.273,.054)
            for j in range(4):
                c.beam('lashing',(x,-1.161,3.397+j*.085),(s*.485,-h+.498,2.974+j*.075),.049,WOOD,6)
            block('anchor',IRON,.485*s-.212,.485*s+.212,-h+.287,-h+.736,2.658,3.278)
        block('saddle',WOOD,-1.934,1.934,-.349,-.139,2.703,3.271)


BUILD = dict(retainWall=wall, retainWallRegional=regional, terraceEdge=terrace,
             plinth=plinth, landing=landing, ramp=ramp, quayEdge=quay, bridgeAbutment=bridge)


def mount(spec):
    w,h,d = spec['dims']
    family = spec['family']
    info = {}
    if spec['anchor']=='top-front-edge':
        info.update(topY=0, embed=.3, drop=round(h-.3,3))
    if family=='retainWallRegional':
        main,base = REGION[spec['variant']]
        info['materialMap'] = {ASH:main,GREEN:base}
    if spec['walk']=='deck':
        info['deckY'] = 0 if family=='quayEdge' else h
    if family=='ramp':
        info.update(axis='-Z',clearWidth=2.6,run=d)
    if family=='terraceEdge':
        info.update(axis='X',length=w)
    return info


def check_mesh(ident):
    # Each cast, stone, or timber is a solid. Also catch assemblies whose
    # separate parts would hang in mid-air after placing the asset.
    from mathutils.bvhtree import BVHTree
    graph = c.bpy.context.evaluated_depsgraph_get()
    trees, groups = {}, []
    for obj in c.bpy.context.scene.objects:
        data = obj.data
        verts = [v.co for v in data.vertices]
        edges = Counter()
        volume = 0.
        for tri in data.loop_triangles:
            i,j,k = tri.vertices
            edges.update([(i,j),(j,k),(k,i)])
            volume += verts[i].dot(verts[j].cross(verts[k]))
        assert volume>1e-9, (ident,obj.name,volume)
        assert all(n==1 and edges[b,a]==1 for (a,b),n in edges.items()), (ident,obj.name)
        evaluated = obj.evaluated_get(graph)
        tree = BVHTree.FromPolygons([evaluated.matrix_world @ u.co for u in evaluated.data.vertices],
                [t.vertices[:] for t in evaluated.data.loop_triangles],all_triangles=True,epsilon=.0001)
        trees[obj.name] = tree
        merged = {obj.name}
        for group in groups[:]:
            if any(tree.overlap(trees[key]) for key in group):
                merged.update(group)
                groups.remove(group)
        groups.append(merged)
    assert len(groups)==1, (ident,sorted(groups,key=len)[:-1])


def inspect_file(spec,raw):
    from kit_architecture import parse_glb
    name, batches = parse_glb(raw)
    assert name==spec['id']
    points = [p for b in batches for p in b[1]]
    lo,hi = [list(map(fn,zip(*points))) for fn in (min,max)]
    w,h,d = spec['dims']
    target = {'ground-center':[-w/2,0,-d/2], 'stair-bottom-center':[-w/2,0,-d],
              'span-start':[0,0,-d/2],'top-front-edge':[-w/2,-h,0]}[spec['anchor']]
    dims = [b-a for a,b in zip(lo,hi)]
    assert max(abs(a-b) for a,b in zip(lo+dims,target+spec['dims']))<.00001, (name,lo,hi,dims)
    assert sorted(spec['materials'])==sorted(b[0] for b in batches), name
    assert 0<len(raw)<=1500000
    count = 0
    for mat,p,n,uv,ao,idx,_ in batches:
        for k in range(0,len(idx),3):
            ii = [t[0] for t in idx[k:k+3]]
            a,b,g = (Vector(p[i]) for i in ii)
            normal = (b-a).cross(g-a)
            assert normal.length>1e-10 and all(normal.dot(Vector(n[i]))>0 for i in ii), (name,mat,k,a,b,g)
            count += 1
    assert 0<count<=1500,(name,count)
    return dict(bytes=len(raw),dimensions=spec['dims'],materials=spec['materials'],
                triangles={'lod0':count},sha256=sha256(raw).hexdigest())


def build():
    assert c.bpy.app.version[:3]==(4,5,14)
    specs = [s for s in json.loads(SPEC.read_text('utf8'))['assets']
             if s['kit']=='arch' and s['family'] in BUILD]
    assert len(specs)==len({s['id'] for s in specs})==94
    manifest = {}
    for s in specs:
        ident,family,v = s['id'],s['family'],s['variant']
        assert not s['lod1']
        rng = c.reset(int(sha256(ident.encode()).hexdigest()[:8],16))
        BUILD[family](v,*s['dims'],rng)
        check_mesh(ident)
        path = OUT/s['file']
        result = c.export_glb(path,ground=s['anchor']!='top-front-edge',name=ident,
                              max_triangles=1500,max_bytes=1500000)
        meta = inspect_file(s,path.read_bytes())
        assert result['triangles']==meta['triangles']['lod0'] and result['bytes']==meta['bytes']
        manifest[ident] = dict(file='v4_terrain/'+s['file'],**meta,part=None,tier=2,variant=v,
            family=family,anchor=s['anchor'],collider=s['collider'],walk=s['walk'],mount=mount(s),
            lights=[],pivots=[],fallback='box')
        print(ident,result['triangles'],result['bytes'],flush=True)
    assert {p.name for p in OUT.glob('*.glb')}=={s['file'] for s in specs}
    assert len({a['sha256'] for a in manifest.values()})==len(specs)
    MANIFEST.parent.mkdir(exist_ok=True)
    MANIFEST.write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
    rows = json.loads(MANIFEST.read_text('utf8'))
    for s in specs:
        a = rows[s['id']]
        assert a['sha256']==sha256((OUT.parent/a['file']).read_bytes()).hexdigest()
    print('Verified',len(rows),'SHA-256, bytes',sum(a['bytes'] for a in rows.values()),
          'peak',max(a['bytes'] for a in rows.values()),flush=True)


if __name__=='__main__':
    build()
