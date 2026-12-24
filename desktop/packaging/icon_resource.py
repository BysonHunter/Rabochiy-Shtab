"""Generate a Microsoft .res containing a static app icon from an ICO file."""
import struct as s
import sys
from pathlib import Path
src,dst=map(Path,sys.argv[1:]); raw=src.read_bytes()
header=s.unpack_from("<HHH",raw)
assert header[:2]==(0,1)
def res(kind,name,payload,flags=0):
    return s.pack("<IIHHHHIHHII",len(payload),32,0xffff,kind,0xffff,name,0,flags,0,0,0)+payload+b"\0"*((-len(payload))%4)
out=res(0,0,b""); group=raw[:6]
for i in range(header[2]):
    off=6+16*i
    n,pos=s.unpack_from("<II",raw,off+8)
    assert 0<pos<len(raw) and pos+n<=len(raw)
    out+=res(3,10+i,raw[pos:pos+n],0x1010)
    group+=raw[off:off+12]+s.pack("<H",10+i)
out+=res(14,1,group,0x1030)
dst.write_bytes(out)
