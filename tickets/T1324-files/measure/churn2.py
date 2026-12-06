import sys, gzip, hashlib
from pmtiles.reader import MmapSource, all_tiles
from tilestats_lib import fields
def norm(data):
    h=hashlib.md5()
    for fn,l in sorted(fields(gzip.decompress(data)), key=lambda x: bytes(x[1]) if not isinstance(x[1],int) else b""):
        if fn!=3: continue
        name=None; feats=[]; keys=[]; vals=[]
        for lf,lv in fields(l):
            if lf==1: name=bytes(lv)
            elif lf==2:
                g=t=b""; ty=0
                for ff,fv in fields(lv):
                    if ff==4: g=bytes(fv)
                    elif ff==2: t=bytes(fv)
                    elif ff==3: ty=fv
                feats.append((ty,g,t))
            elif lf==3: keys.append(bytes(lv))
            elif lf==4: vals.append(bytes(lv))
        h.update(name); h.update(repr((sorted(feats),keys,vals)).encode())
    return h.digest()
def load(p):
    d={}
    with open(p,"rb") as f:
        for k,data in all_tiles(MmapSource(f)): d[k]=(norm(data),len(data))
    return d
a,b=load(sys.argv[1]),load(sys.argv[2])
chg=[v[1] for k,v in b.items() if a.get(k,(0,))[0]!=v[0]]
print(f"{sys.argv[3]}: ignoring feature ids, changed tiles {len(chg)} of {len(b)}, {sum(chg)/1e6:.1f} MB")
