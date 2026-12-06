import sys, gzip
from pmtiles.reader import MmapSource, all_tiles
from tilestats_lib import fields
z0=int(sys.argv[2]); out={}
with open(sys.argv[1],"rb") as f:
    for (z,x,y),data in all_tiles(MmapSource(f)):
        if z!=z0: continue
        for fn,l in fields(gzip.decompress(data)):
            if fn!=3: continue
            name=None; ids=[]
            for lf,lv in fields(l):
                if lf==1: name=bytes(lv).decode()
                elif lf==2:
                    for ff,fv in fields(lv):
                        if ff==1: ids.append(fv)
            out.setdefault(name,set()).update(ids)
import pickle; pickle.dump(out,open(sys.argv[3],"wb"))
