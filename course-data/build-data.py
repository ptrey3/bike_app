"""Generate the two illustrative Fullerton tracks from open geographic data.
Uses Python 3.9+ only. Run in this directory or specify --out PATH.
The bundled USGS samples make the default build offline and reproducible.
"""
import argparse, bisect, hashlib, json, math, pathlib, struct
from math import sin, cos, pi, radians, hypot, sqrt
P = pathlib.Path(__file__).resolve().parent
M = 17_780.5
SECONDS = 4410
SCENE = 18_231.66
CREDIT = """// Fullerton Loop • illustrated sample, with simulated distance and timing.
// Map data © OpenStreetMap contributors, ODbL 1.0. https://www.openstreetmap.org/copyright
// Via OpenFreeMap https://openfreemap.org/ and OpenMapTiles https://openmaptiles.org/
// Bare-earth elevations courtesy of USGS 3DEP. See PUBLIC-DATA.md.
"""

def hav(a,b):
    lat,lon = map(radians,a[:2])
    y,x = map(radians,b[:2])
    return 12742000*math.asin(sqrt(sin((y-lat)/2)**2+cos(lat)*cos(y)*sin((x-lon)/2)**2))

def lengths(path):
    d = [0.]
    for p,q in zip(path,path[1:]):
        d.append(d[-1]+hav(p,q))
    return d

def between(x,domain,values):
    j = min(len(domain)-1,max(1,bisect.bisect_right(domain,x)))
    f = min(1,max(0,(x-domain[j-1])/(domain[j]-domain[j-1])))
    return [u+(v-u)*f for u,v in zip(values[j-1],values[j])]

def resample(path,d,n,tail=0):
    return [between(i*(d[-1]-tail)/(n-1),d,path) for i in range(n)]

def tune(fn,target,a,b,increasing,close=False):
    for _ in range(28):
        mid = (a+b)/2
        pts = fn(mid)
        value = lengths(pts)[-1]+(hav(pts[-1],pts[0]) if close else 0)
        if (value<target)==increasing:
            a=mid
        else:
            b=mid
    assert abs(value-target)<.05, (value,target)
    return [[round(y,8),round(x,8)] for y,x in pts],mid

def routes(points,ties):
    raw = lengths(points)
    # The public map is the OSM centerline with gently rounded bends.
    # Interpolate between the raw and low-pass curves until it reaches the
    # selected example distance. Keep both endpoints on the same trailhead.
    n = 3001
    base = resample(points,raw,n)
    mask = [math.exp(-.5*(i/4.8)**2) for i in range(-14,15)]
    filt = []
    for k in range(n):
        Q = [base[min(n-1,max(0,k+i))] for i in range(-14,15)]
        filt.append([sum(w*q[j] for w,q in zip(mask,Q))/sum(mask) for j in range(2)])
    def smoothed(f):
        return [[a+(q-a)*f*min(1,k/10,(n-1-k)/10) for a,q in zip(src,dst)]
                for k,(src,dst) in enumerate(zip(base,filt))]
    line,amount = tune(smoothed,M,0,1,False)
    cumul = lengths(line)
    offset = [[s*M/cumul[-1]] for s in cumul]
    index = [k*raw[-1]/(n-1) for k in range(n)]
    stations = [[s,round(between(raw[k],index,offset)[0],3)] for s,k in ties]
    assert stations[0]==[0,0] and stations[-1]==[SCENE,M]
    assert all(a[0]<b[0] and a[1]<b[1] for a,b in zip(stations,stations[1:]))
    # The scene has a separate internal metre ruler. This synthetic centreline
    # uses the same OSM path, with a few metres of lateral movement to fit it.
    # The 1,379th point stops short of the start for the engine's closure.
    scaffold = resample(points,raw,1379,2.28)
    normals=[]
    for i,(y,x) in enumerate(scaffold):
        a,b=scaffold[max(0,i-1)],scaffold[min(len(scaffold)-1,i+1)]
        E,N=111195*cos(radians(y)),111195
        u,v=(b[1]-a[1])*E,(b[0]-a[0])*N
        z=(.78*sin(i*.89)+.48*sin(i*.57))*min(1,i/10,(len(scaffold)-1-i)/10)/hypot(u,v)
        normals.append([u*z/N,-v*z/E])
    def ripple(k):
        return [[a+b*k for a,b in zip(point,shift)] for point,shift in zip(scaffold,normals)]
    route,amp=tune(ripple,SCENE,0,10,True,True)
    print('OSM path %.2f m. Public map %.2f m. Scene %.2f m.'%(
        raw[-1],cumul[-1],lengths(route+[route[0]])[-1]))
    print('Map rounding %.3f. Maximum shift %.2f m. Scene wave scale %.2f m.'%(
        amount,max(hav(a,b) for a,b in zip(base,line)),amp))
    return route,line,stations

def load_dem(file):
    # Read the USGS uncompressed, tiled, single-band WGS84 export described
    # in PUBLIC-DATA.md. Optional when refreshing the bundled height samples.
    raw=file.read_bytes()
    assert raw[:4]==b'II*\x00'
    def read(fmt,pos):return struct.unpack_from('<'+fmt,raw,pos)
    pointer=read('I',4)[0]
    tags={}
    for i in range(read('H',pointer)[0]):
        key,kind,n,value=read('HHII',pointer+2+i*12)
        if key not in (256,257,258,259,322,323,324,33550,33922,339):continue
        fmt={3:'H',4:'I',12:'d'}[kind]
        tags[key]=read(str(n)+fmt,value) if n*struct.calcsize(fmt)>4 else value
    assert tags[339]==3 and tags[258]==32 and tags[259]==1
    dx,dy,_=tags[33550]
    _,_,_,west,north,_=tags[33922]
    W,H=tags[256],tags[257]
    tw,th=tags[322],tags[323]
    def pixel(x,y):
        assert 0<=x<W and 0<=y<H
        block=tags[324][(y//th)*((W+tw-1)//tw)+x//tw]
        val=read('f',block+4*((y%th)*tw+x%tw))[0]
        assert math.isfinite(val) and 0<val<500
        return val
    def height(p):
        x=(p[1]-west)/dx-.5
        y=(north-p[0])/dy-.5
        sw=sz=0
        for i in range(round(x)-4,round(x)+5):
            for j in range(round(y)-4,round(y)+5):
                w=math.exp(-.5*((i-x)**2+(j-y)**2)/1.5**2)
                sz+=w*pixel(i,j)
                sw+=w
        return round(sz/sw,2)
    print('USGS raster SHA-256',hashlib.sha256(raw).hexdigest())
    return height

def json_text(obj):
    return json.dumps(obj,separators=(',',':'),allow_nan=False)

def generate(out,dem):
    src=json.loads((P/'junctions.json').read_text())
    route,line,stations=routes(src['points'],src['ties'])
    digest=hashlib.sha256(json_text([route,line]).encode()).hexdigest()
    grid=[*range(0,int(M)+1,10),M]
    heights=P/'usgs-heights.json'
    if dem:
        h=load_dem(dem)
        dist=lengths(line)
        raw=[h(between(d*dist[-1]/M,dist,line)) for d in grid]
        data={'source':'United States Geological Survey, 3DEP', 'geometry':digest,
              'samples':raw,'reference':[h(p) for p in route]}
        heights.write_text(json_text(data)+'\n')
    data=json.loads(heights.read_text())
    assert data['geometry']==digest,'Route has changed. Refresh USGS samples with --dem.'
    assert len(data['reference'])==len(route)==1379
    assert len(data['samples'])==len(grid)
    profile=list(zip(grid,data['samples']))
    # Approximate deck heights through short crossings where bare terrain
    # represents the embankment or channel instead of the bike path.
    for lo,hi in [(14115,14162),(14376,14476),(15572,15643)]:
        a,b=[between(d,[s[0] for s in stations],[[s[1]] for s in stations])[0] for d in (lo,hi)]
        i=max(0,bisect.bisect_left(grid,a)-1)
        j=min(len(grid)-1,bisect.bisect_right(grid,b))
        for k in range(i+1,j):
            f=(grid[k]-grid[i])/(grid[j]-grid[i])
            profile[k]=(grid[k],round(profile[i][1]*(1-f)+profile[j][1]*f,2))
    assert line[0]==line[-1] and profile[0][1]==profile[-1][1]
    assert abs(lengths(route+[route[0]])[-1]-SCENE)<.08
    assert abs(lengths(line)[-1]-M)<.08
    assert all(hav(a,b)>.001 for pts in [line,route] for a,b in zip(pts,pts[1:]))
    loop=dict(distance=M,seconds=SECONDS,line=line,stations=stations,profile=profile)
    reference=[p+[z] for p,z in zip(route,data['reference'])]
    out.mkdir(parents=True,exist_ok=True)
    for name,key,content in [('loop','LOOP',loop),('route','ROUTE',reference)]:
        path=out/(name+'.js')
        path.write_text(CREDIT+'window.'+key+' = '+json_text(content)+';\n')
        print(path.name,hashlib.sha256(path.read_bytes()).hexdigest())

if __name__=='__main__':
    a=argparse.ArgumentParser(description=__doc__)
    a.add_argument('--out',type=pathlib.Path,default=P)
    a.add_argument('--dem',type=pathlib.Path)
    args=a.parse_args()
    generate(args.out,args.dem)
