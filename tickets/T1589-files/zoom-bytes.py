import sys, collections
from pmtiles.reader import Reader, MmapSource
from pmtiles.tile import tileid_to_zxy, deserialize_directory
f=open(sys.argv[1],'rb'); r=Reader(MmapSource(f)); h=r.header()
ents=[]
def walk(o,l):
    for e in deserialize_directory(bytes(r.get_bytes(o,l))):
        if e.run_length==0: walk(h['leaf_directory_offset']+e.offset,e.length)
        else: ents.append(e)
walk(h['root_offset'],h['root_length'])
seen=set(); by=collections.Counter(); n=collections.Counter(); raw=collections.Counter()
for e in ents:
    z=tileid_to_zxy(e.tile_id)[0]; n[z]+= e.run_length
    if e.offset in seen: continue
    seen.add(e.offset); by[z]+=e.length
print({z:(n[z], round(by[z]/1e6,1)) for z in sorted(by)}, "total MB", round(sum(by.values())/1e6,1))
