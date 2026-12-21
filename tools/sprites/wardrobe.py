"""Clothing drawn around the projected skeleton. All offsets in native pixels."""
from pixel import Pen, steel, ink, night, linen, gold, shine, hide, rim, skin, tones, ribbon


def boots(a,k):
    p = Pen(a.im)
    side = a.side
    sign = side or (1 if k=='L' else -1)*(-1 if a.back else 1)
    hip, knee, joint = (a.j[k+t] for t in 'hka')
    shadow = side and ((k=='R')==(side<0))
    joint = (joint[0],min(56,joint[1]))
    x,y = joint
    cloth = night if a.look.hem!='pleat' else a.main
    p.line(ink,hip,knee,joint,width=5)
    p.line(cloth[1 if shadow else 2],hip,knee,joint,width=4)
    p.line(cloth[2 if shadow else 3],(hip[0]-1,hip[1]),(knee[0]-1,knee[1]))
    # Pin the sole to the floor even when the ankle rises on the opposing leg.
    b = Pen(a.im,x,y,-sign)
    b.grid(-2,-4,hide,"""
.3221
.3321
.2211
.3211
.3211
43221
22111
""")
    b.line(ink,(-2,-5),(2,-5))
    b.line(hide[1],(-2,-1),(1,-1))
    if not a.back:
        b.grid(-3,0,hide,"..32. .4321 32211")
        b.pixel(gold[3 if not shadow else 1],-1,-1)
    b.line(hide[1],(-2 if a.back else -3,2),(1,2))
    b.pixel(hide[3],0,1)
    if shadow:
        b.line(hide[1],(-2,-2),(1,-2))
    if not a.back:
        b.pixel(rim if not shadow else hide[3],-3,1)
    b.line(hide[3 if shadow else 4],(-2,-4),(0,-4))
    if not shadow:
        b.pixel(rim,-2,1)


def trail(a):
    """Wind, braid and the outside of the coat, behind the thigh line."""
    side, w = a.side, a.wind
    c, v, h = a.main, a.trim, tones[a.look.hair]
    dx = 1 if not side else -side
    p = Pen(a.im,*a.j['collar'],dx)
    if a.look.cape:
        tip = max(4, (14 if side else 13) + w)
        length = 58-a.j['collar'][1]
        drop = min(12-w,length-4)
        p.poly(c[1],(2,1),(tip-2,2),(tip+1,5-w),(tip-3,5-w),
               (tip,8-w),(tip,drop),(tip-4,drop+2))
        p.line(c[3],(tip-6,2),(tip-2,3-w),(tip,5-w))
        p.line(c[2],(tip-5,5),(tip-1,9-w))
        p.poly(c[0],(-4,0),(4,-1),(tip-3,2),(tip,drop-3),(tip-2,drop+3),
               (5,min(16,length)),(-3,min(14,length)),(-8 if not side else -3,min(13,length)))
        p.poly(c[1],(1,0),(tip-4,3),(tip-1,drop-2),(tip-4,drop+1),
               (tip-3,drop+2),(5,min(14,length)),(7,10))
        p.poly(c[2],(3,1),(tip-5,3),(tip-1,drop-3),(tip-5,drop-5),(5,5))
        p.line(c[3],(4,1),(tip-5,4),(tip-3,6))
        p.line(c[3],(6,6),(tip-3,drop-1))
        p.line(c[0],(tip-3,5-w),(tip,8-w))
        p.line(gold[2],(5,min(15,length)),(tip-3,drop+2),(tip-2,drop))
    if a.look.collar=='scarf':
        tip = (13 if side else 11)+w
        p.poly(v[1],(1,-1),(6,-2),(tip,2-w),(tip-3,3-w),(tip,5-w),(7,3),(4,4))
        p.line(v[3],(3,-2),(7,-1),(tip,2-w))
        p.line(v[2],(6,0),(10,2-w))
        p.line(v[4],(8,0),(tip-2,1-w))
    if a.look.tail in ('long','braids','ponytail'):
        p = Pen(a.im,*a.j['head'],dx)
        for sign in ([-1,1] if not side and a.look.tail!='ponytail' else [1]):
            x = (6 if side or a.look.tail!='ponytail' else 3)*sign
            end = (x+w*sign+1,min(55-a.j['head'][1],18 if a.look.tail!='long' else 22))
            path = [(x,0),(x+sign*2,7),(x+sign,13),end]
            width = 4 if a.look.tail=='braids' else 7
            p.line(h[0],*path,width=width)
            p.line(h[2],*path,width=width-2)
            p.line(h[3],(x,3),(x+sign,7),(x,13))
            if a.look.tail=='braids':
                for y in range(6,17,3):
                    p.line(h[1],(x,y+1),(x+2*sign,y))
                p.line(gold[3],(end[0]-2,end[1]-1),(end[0]+1,end[1]-1))


def outfit(a):
    tx,ty = a.j['collar']
    hx,hy = a.j['hip']
    body = Pen(a.im,tx,ty, -a.side or 1)
    v,c = a.trim,a.main
    side = a.side
    width = (4 if side else 5)+a.look.wide
    post = (hx-tx)*body.f
    end = hy-ty
    waist = end-2
    # Continuous silhouette accommodates the forward bend and planted knee.
    body.poly(ink,(-width,-1),(width,-1),(post+width,waist),
              (post+width+1,end+2),(post-width-1,end+2))
    body.poly(c[2],(-width,0),(width-1,0),(post+width-1,end),
              (post-width,end),(post-width+1,waist-2))
    body.poly(c[1],(width-2,1),(width,0),(post+width,waist),(post+2,waist))
    panel = 1-width if side else 0
    if not a.back:
        body.poly(night[0],(panel-2,0),(panel+2,0),(post+panel+1,end),(post+panel-2,end))
        body.poly(linen[3],(panel-2,0),(panel+2,0),(panel,5))
        body.line(linen[5],(panel-1,1),(panel,3))
        body.line(c[4],(width-1,1),(panel+2,4),(post+panel+1,waist))
        if not side:
            body.line(c[3],(-width+1,1),(panel-3,4),(post-3,waist))
            body.line(c[4],(-width,1),(-width+1,3))
            body.pixel(gold[4],1,5)
    else:
        body.line(c[3],(-width+1,2),(post-2,waist-1))
        body.poly(c[1],(1,3),(5,2),(post+3,waist))
    if a.look.bag:
        d = -1 if a.back else 1
        start, stop = (-4*d if not side else -3,1),(post+4*d if not side else post+3,waist+1)
        body.line(hide[0],start,stop,width=3)
        body.line(hide[3],start,stop)
        body.pixel(gold[4],start[0]+d*2,3)
    # Draw the hanging panels locally so the belt and its pouch move with the pelvis.
    p = Pen(a.im,hx,hy, -side or 1)
    wind = a.wind
    slit = a.look.hem
    depth = min(56-hy,{'split':5,'pleat':5,'robe':9,'apron':8,'short':3}.get(slit,5))
    flare = width + (2 if slit=='short' else 3)
    tip = flare+wind//2
    col = v if slit=='pleat' else c
    p.poly(col[0],(-width,-2),(width,-2),(tip,depth-1),(tip-3,depth+1),
           (0,depth),(-flare+2,depth+1),(-flare,depth-1))
    if slit=='split':
        p.poly(night[1],(-3,0),(3,0),(3,depth),(0,depth+1),(-3,depth))
    for sign in [-1,1]:
        u = tip if sign>0 else flare
        q = Pen(a.im,hx,hy,p.f*sign)
        short = 1 if side and sign<0 else 0
        q.poly(col[2],(2,-1),(width,0),(u-1,depth-1-short),
               (u-4,depth-short),(1,depth-2-short))
        q.poly(col[3],(3,0),(width,0),(u-3,depth-2-short),(u-5,depth-1-short))
        q.line(col[1],(4,1),(u-3,depth-1-short))
        if slit not in ('apron','short'):
            q.line(gold[2],(u-4,depth-short),(u-1,depth-1-short))
            q.pixel(gold[4],u-4,depth-short)
    if slit in ('pleat','robe','apron'):
        p.poly(col[2],(-2,0),(2,0),(3,depth-1),(-2,depth-1))
        p.line(col[3],(-1,1),(-2,depth-1))
        p.line(col[1],(1,1),(1,depth-2))
        p.line(linen[3] if slit=='pleat' else gold[2],(-4,depth-1),(3,depth-1))
        if slit=='robe' and not a.back:
            p.line(col[0],(panel,0),(panel-1,depth-1))
            p.grid(panel-1,1,gold,'421 ... ... 421')
    if slit=='apron' and not a.back:
        p.poly(linen[2],(-3,-7),(2,-7),(4,depth-1),(-5,depth))
        p.poly(linen[4],(-2,-6),(1,-5),(0,depth-2),(-4,depth-1))
        p.line(linen[3],(1,0),(2,depth-2))
    p.rect(hide[0],-width,-3,width,-1)
    p.line(hide[3],(-width,-2),(width-1,-2))
    p.grid(panel-1,-3,gold,'443 402 322' if not a.back else '211 121 122')
    p.line(ribbon[0],(3,-2),(6,0))
    p.line(ribbon[2],(3,-2),(5,-1))
    p.pixel(ribbon[3],4,-2)
    p.pixel(ribbon[4],3,-2)
    if a.look.bag:
        pouch = Pen(a.im,hx,hy,-1 if a.back else -side or 1)
        pouch.grid(3,-2,hide,"""
.1111.
234432
333322
211112
231122
.1111.
""")
        pouch.grid(5,0,gold,'43 21')
    if a.back and a.look.cape:
        length = min(13,58-ty)
        body.poly(c[2],(-5,-1),(5,-1),(post+8,10),(post+1,length),(post-8,11))
        body.poly(c[3],(-5,0),(-2,1),(post-5,10),(post-7,10))
        body.poly(c[1],(1,1),(post+6,10),(post+2,11))
        body.line(gold[2],(post-7,11),(post,length),(post+7,10))
        body.grid(-2,4,gold,'..4.. .343. 23132 .232. ..2..')


def collar(a):
    tx,ty = a.j['collar']
    p = Pen(a.im,tx,ty,-a.side or 1)
    c = a.trim
    n = -3 if a.side else 0
    if a.look.collar=='fur':
        p.poly(linen[1],(-7,-1),(-4,-3),(3,-3),(6,-2),(8,2),(5,1),(5,3),(0,1),(-6,3),(-5,1),(-8,2))
        p.grid(-7,-2,linen,"""
..44433.33333..
.5544443444443.
554443232334443
4.43..1.1..32.4
.3..........3..
""")
        p.grid(n-2,0,gold,'..4.. .343. 45322 .232. ..2..')
        p.pixel(shine,n,2)
        p.line(linen[5],(-6,-1),(-5,-2))
        p.pixel(ink,5,2)
    elif a.look.collar=='scarf':
        p.poly(c[1],(-6,-1),(-4,-3),(4,-3),(6,-1),(n,4),(-5,1))
        p.poly(c[3],(-6,-1),(-2,-1),(4,-2),(5,-1),(n,2),(-4,1))
        p.line(c[2],(-4,-1),(n,1),(4,-1))
        p.line(c[4],(-5,-1),(-3,0),(n,0))
        p.line(c[2],(n-1,2),(n,3),(4,0))
        p.pixel(c[4],n,2)
        p.grid(3,0,gold,'43 21')
        if a.look.beard:
            p.line(linen[1],(4,-1),(7,1),(5,4),width=2)
            p.line(linen[3],(4,-1),(7,1),(5,4))
            p.line(linen[4],(4,0),(5,1))
            p.pixel(linen[5],6,3)
    elif a.look.collar=='plate':
        for sign in (-1,1):
            g = Pen(a.im,tx,ty,sign)
            g.grid(1,-2,steel,'..4432. .454432 3433321 22111..')
            g.pixel(gold[4],4,1)
        p.grid(n-1,-1,gold,'343 212 .2.')
    else:
        p.poly(c[2],(-6,-2),(6,-2),(n,3))
        p.line(c[4],(-5,-2),(n,2),(5,-2))
        p.pixel(gold[5],n,2)


def sleeve(a,k):
    p = Pen(a.im)
    (x,y),(ex,ey),(wx,wy) = [a.j[k+v] for v in 'sew']
    c = a.main
    dark = a.side and (a.side==-1)==(k=='R')
    m = 1 if dark else 2
    path = [(x,y),(ex,ey),(wx,wy)]
    p.line(c[0],*path,width=6)
    p.line(c[m],*path,width=4)
    p.line(c[m+1],(x-1,y),(ex-1,ey),(wx-1,wy))
    p.line(c[m+2],(x-1,y),(x-1,y+1))
    p.line(c[m-1],(ex-1,ey),(ex+1,ey-1))
    if not dark:
        p.line(c[3],(x,y+1),(ex,ey-1))
        p.line(c[4],(x-1,y+1),(ex-1,ey-2))
        p.pixel(gold[3] if a.look.gloves else linen[3],ex-1,ey-1)
        p.pixel(c[0],ex+1,ey+1)
    # Banded glove follows the forearm even when the hand goes over the head.
    u,v = round(.47*ex+.53*wx),round(.47*ey+.53*wy)
    horizontal = abs(ex-wx)>abs(ey-wy)
    dx,dy = (0,1) if horizontal else (1,0)
    p.line(hide[0],(u-2*dx,v-2*dy),(u+2*dx,v+2*dy),width=3)
    p.line(hide[3],(u-dx,v-dy),(u+dx,v+dy))
    p.pixel(gold[4],u-dx,v-dy)
    mitten = hide if a.look.gloves else skin[a.look.skin]
    p = Pen(a.im,wx,wy,-a.side or 1)
    p.grid(-2,-1,mitten,".431 4321 .21.")
    if a.look.gloves and a.look.collar=='fur':
        p.grid(-2,-1,steel,'.431 4321 .21.')
    p.pixel(ink,1,1)
    if a.slot in (49,52,67,72,73,74):
        p.pixel(mitten[4],-2,-1)


def lamp(a):
    x,y = a.j['Rw']
    p = Pen(a.im,x,y,1 if a.side<0 or a.face==0 else -1)
    p.grid(-4,0,gold,"""
..211..
..4.2..
..321..
.34432.
4322221
.22221.
.22221.
.22221.
.22221.
3433221
.11111.
""")
    p.grid(-2,5,gold,"343 454 555 344")
    p.pixel(shine,-1,7)
    p.line(hide[0],(-4,5),(-4,8))
    p.line(hide[0],(2,5),(2,8))
    p.line(gold[4],(-3,4),(-2,4))
    p.pixel(rim,-3,9)
