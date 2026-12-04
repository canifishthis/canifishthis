# (T1155 Work 3) WHO THE PHONE TALKED TO: the hosts in an emulator capture (`emulator -tcpdump <file>`, via the test
# bed's TESTBED_EMU_ARGS): every DNS name asked and every TLS server name (SNI) in a ClientHello, with counts and the
# bytes sent to / received from each TLS host. Standard library only.
#
#   python3 app/tools/testbed/h2h/pcap_hosts.py <capture.pcap>   -> JSON on stdout
import collections, json, struct, sys

def frames(path):
    b = open(path, "rb").read()
    magic = struct.unpack("<I", b[:4])[0]
    e = "<" if magic in (0xA1B2C3D4, 0xA1B23C4D) else ">"
    link = struct.unpack(e + "I", b[20:24])[0]
    o = 24
    while o + 16 <= len(b):
        _, _, incl, _ = struct.unpack(e + "IIII", b[o:o + 16])
        yield link, b[o + 16:o + 16 + incl]
        o += 16 + incl

def ip(link, f):
    if link == 1:
        t = struct.unpack(">H", f[12:14])[0]; p = f[14:]
    elif link == 101: t, p = (0x0800 if f[0] >> 4 == 4 else 0x86DD), f
    else: return None
    if t == 0x0800:
        hl = (p[0] & 15) * 4; return p[9], p[12:16], p[16:20], p[hl:]
    if t == 0x86DD: return p[6], p[8:24], p[24:40], p[40:]
    return None

def qname(d, o):
    parts = []
    while o < len(d) and d[o]:
        if d[o] & 0xC0: break
        parts.append(d[o + 1:o + 1 + d[o]].decode("ascii", "replace")); o += 1 + d[o]
    return ".".join(parts)

def sni(p):
    if len(p) < 43 or p[0] != 0x16 or p[5] != 0x01: return None
    o = 43; o += 1 + p[o]                                   # session id
    o += 2 + struct.unpack(">H", p[o:o + 2])[0]             # cipher suites
    o += 1 + p[o]                                           # compression
    end = o + 2 + struct.unpack(">H", p[o:o + 2])[0]; o += 2
    while o + 4 <= min(end, len(p)):
        t, n = struct.unpack(">HH", p[o:o + 4])
        if t == 0: return p[o + 9:o + 9 + struct.unpack(">H", p[o + 7:o + 9])[0]].decode("ascii", "replace")
        o += 4 + n
    return None

dns, tls = collections.Counter(), collections.Counter()
flows, bytes_ = {}, collections.defaultdict(lambda: [0, 0])
for link, f in frames(sys.argv[1]):
    r = ip(link, f)
    if not r: continue
    proto, src, dst, p = r
    if proto == 17 and len(p) > 8:
        sp, dp = struct.unpack(">HH", p[:4])
        if dp == 53 and len(p) > 20: dns[qname(p[8:], 20)] += 1
    elif proto == 6 and len(p) > 20:
        sp, dp = struct.unpack(">HH", p[:4]); off = (p[12] >> 4) * 4; pl = p[off:]
        key, back = (src, sp, dst, dp), (dst, dp, src, sp)
        if pl and dp == 443:
            h = sni(pl)
            if h: tls[h] += 1; flows[key] = h
        if key in flows: bytes_[flows[key]][0] += len(pl)
        elif back in flows: bytes_[flows[back]][1] += len(pl)
print(json.dumps({"dns": dict(dns.most_common()), "tls_hellos": dict(tls.most_common()),
                  "tls_bytes_up_down": {h: v for h, v in sorted(bytes_.items())}}, indent=1))
