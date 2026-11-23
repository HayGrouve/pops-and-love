"""Stamp a PNG with its print resolution (a pHYs chunk) and print its size. Standard library only.
Usage: python3 png-dpi.py file.png 300 [1004x650]   (with an expected size it exits 1 if the PNG is not that size)"""
import struct, sys, zlib

path, dpi = sys.argv[1], int(sys.argv[2])
data = open(path, 'rb').read()
assert data[:8] == b'\x89PNG\r\n\x1a\n', 'not a PNG'
chunks, i = [], 8
while i < len(data):
    n, kind = struct.unpack('>I4s', data[i:i + 8])
    chunks.append((kind, data[i + 8:i + 8 + n]))
    i += 12 + n
ppm = round(dpi / 0.0254)
phys = struct.pack('>IIB', ppm, ppm, 1)
chunks = [c for c in chunks if c[0] != b'pHYs']
chunks.insert(1, (b'pHYs', phys))  # right after IHDR
out = bytearray(data[:8])
for kind, body in chunks:
    out += struct.pack('>I', len(body)) + kind + body + struct.pack('>I', zlib.crc32(kind + body) & 0xffffffff)
open(path, 'wb').write(out)
w, h = struct.unpack('>II', chunks[0][1][:8])
print(f'{path.rsplit("/", 1)[-1]}: {w} x {h} px at {dpi} dpi = {w / dpi * 25.4:.1f} x {h / dpi * 25.4:.1f} mm')
if len(sys.argv) > 3 and sys.argv[3] != f'{w}x{h}':
    sys.exit(f'expected {sys.argv[3]}')
