#!/usr/bin/env python3
import json, struct, sys
from pathlib import Path
from PIL import Image

COMPONENTS = {5121: ('B', 1), 5123: ('H', 2), 5125: ('I', 4), 5126: ('f', 4)}
TYPE_COUNT = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}

def read_accessor(gltf, blob, index):
    acc = gltf['accessors'][index]
    view = gltf['bufferViews'][acc['bufferView']]
    fmt, size = COMPONENTS[acc['componentType']]
    count = TYPE_COUNT[acc['type']]
    stride = view.get('byteStride', size * count)
    base = view.get('byteOffset', 0) + acc.get('byteOffset', 0)
    out = []
    for i in range(acc['count']):
        off = base + i * stride
        values = struct.unpack_from('<' + fmt * count, blob, off)
        out.append(values[0] if count == 1 else values)
    return out

def main(src, obj_path, bmp_path):
    data = Path(src).read_bytes()
    magic, version, length = struct.unpack_from('<4sII', data, 0)
    if magic != b'glTF' or version != 2:
        raise RuntimeError('not a GLB 2 file')
    pos = 12; gltf = None; blob = None
    while pos < length:
        size, kind = struct.unpack_from('<II', data, pos)
        chunk = data[pos + 8:pos + 8 + size]
        if kind == 0x4E4F534A:
            gltf = json.loads(chunk.decode('utf-8').rstrip(' '))
        elif kind == 0x004E4942:
            blob = chunk
        pos += 8 + size
    if gltf is None or blob is None:
        raise RuntimeError('missing GLB chunks')
    mesh = gltf['meshes'][0]
    primitive = mesh['primitives'][0]
    positions = read_accessor(gltf, blob, primitive['attributes']['POSITION'])
    uvs = read_accessor(gltf, blob, primitive['attributes']['TEXCOORD_0'])
    indices = read_accessor(gltf, blob, primitive['indices'])
    images = gltf.get('images', [])
    base_image = images[0]
    view = gltf['bufferViews'][base_image['bufferView']]
    image_bytes = blob[view.get('byteOffset', 0):view.get('byteOffset', 0) + view['byteLength']]
    tmp = Path(obj_path).with_suffix('.source-image')
    tmp.write_bytes(image_bytes)
    image = Image.open(tmp).convert('RGB')
    image.save(bmp_path, 'BMP')
    tmp.unlink()
    Path(obj_path).parent.mkdir(parents=True, exist_ok=True)
    with open(obj_path, 'w', encoding='utf-8') as out:
        out.write('# Converted from generated ancient_realistic_building.glb\n')
        for x, y, z in positions:
            out.write(f'v {x:.8f} {y:.8f} {z:.8f}\n')
        for u, v in uvs:
            out.write(f'vt {u:.8f} {1.0-v:.8f}\n')
        out.write('usemtl building\n')
        for i in range(0, len(indices), 3):
            a, b, c = (int(indices[i+j]) + 1 for j in range(3))
            out.write(f'f {a}/{a} {b}/{b} {c}/{c}\n')
    print(f'converted vertices={len(positions)} triangles={len(indices)//3} texture={image.size}')

if __name__ == '__main__':
    if len(sys.argv) != 4:
        raise SystemExit('usage: glb_to_obj.py input.glb output.obj output.bmp')
    main(*sys.argv[1:])
