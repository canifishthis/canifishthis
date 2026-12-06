import sys, gzip, collections, struct
sys.path.insert(0,'.')
from tilestats_lib import fields
from pmtiles.reader import MmapSource, all_tiles
want=set(sys.argv[2].split(","))
geo=collections.Counter(); n=0
with open(sys.argv[1],"rb") as f:
    for (z,x,y),data in all_tiles(MmapSource(f)):
        if z not in (12,13): continue
        n+=1
        if n%3: continue
        raw=gzip.decompress(data)
        for fn,layer in fields(raw):
            if fn!=3: continue
            name=None; keys=[]; vals=[]; feats=[]
            for lf,lv in fields(layer):
                if lf==1: name=lv.decode()
                elif lf==3: keys.append(lv.decode())
                elif lf==4:
                    v=None
                    for vf,vv in fields(lv):
                        if vf==1: v=vv.decode()
                    vals.append(v)
                elif lf==2: feats.append(lv)
            if name not in want: continue
            ki=keys.index("kind_detail") if "kind_detail" in keys else -1
            for ft in feats:
                tags=[];g=0;typ=0
                for ff,fv in fields(ft):
                    if ff==2:
                        i=0;b=fv;arr=[]
                        while i<len(b):
                            r=s=0
                            while True:
                                c=b[i];i+=1;r|=(c&0x7f)<<s;s+=7
                                if c<0x80:break
                            arr.append(r)
                        tags=arr
                    elif ff==4: g=len(fv)
                    elif ff==3: typ=fv
                kind=None
                for a in range(0,len(tags),2):
                    if tags[a]==ki: kind=vals[tags[a+1]]
                geo[(z,name,["?","pt","line","poly"][typ],kind)]+=g
import itertools
ks=sorted(set(k[1:] for k in geo), key=str)
t12=sum(v for k,v in geo.items() if k[0]==12); t13=sum(v for k,v in geo.items() if k[0]==13)
rows=[(geo.get((13,)+k,0)/t13, geo.get((12,)+k,0)/t12, k) for k in ks]
for a,b,k in sorted(rows,reverse=True)[:30]: print(f"z13 {100*a:5.1f}%  z12 {100*b:5.1f}%  {k}")
