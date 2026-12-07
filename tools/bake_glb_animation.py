#!/usr/bin/env python3
"""Bake glTF skinning and animation samplers into compact native animation frames."""
import json
import struct
from pathlib import Path
import numpy as np

SRC = Path(__file__).resolve().parents[1] / "assets" / "npc_citizen_animated.glb"
OUT = Path(__file__).resolve().parents[1] / "assets"

data = SRC.read_bytes()
_, _, total = struct.unpack_from("<4sII", data, 0)
pos = 12
json_chunk = None
binary = None
while pos < total:
    length, kind = struct.unpack_from("<II", data, pos)
    pos += 8
    chunk = data[pos:pos + length]
    pos += length
    if kind == 0x4E4F534A:
        json_chunk = json.loads(chunk.decode("utf-8").rstrip(" \t\r\n\0"))
    elif kind == 0x4E4942:
        binary = chunk
assert json_chunk is not None and binary is not None

gltf = json_chunk

def accessor(index):
    a = gltf["accessors"][index]
    view = gltf["bufferViews"][a["bufferView"]]
    component = {
        5121: ("B", 1, np.uint8),
        5123: ("H", 2, np.uint16),
        5125: ("I", 4, np.uint32),
        5126: ("f", 4, np.float32),
    }[a["componentType"]]
    count = a["count"]
    width = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}[a["type"]]
    stride = view.get("byteStride", component[1] * width)
    start = view.get("byteOffset", 0) + a.get("byteOffset", 0)
    result = np.empty((count, width), dtype=component[2])
    for i in range(count):
        result[i] = struct.unpack_from("<" + component[0] * width, binary, start + i * stride)
    if width == 1:
        return result[:, 0]
    return result

def trs_matrix(translation, rotation, scale):
    x, y, z, w = rotation
    xx, yy, zz = x*x, y*y, z*z
    xy, xz, yz = x*y, x*z, y*z
    wx, wy, wz = w*x, w*y, w*z
    r = np.array([
        [1-2*(yy+zz), 2*(xy-wz), 2*(xz+wy), 0],
        [2*(xy+wz), 1-2*(xx+zz), 2*(yz-wx), 0],
        [2*(xz-wy), 2*(yz+wx), 1-2*(xx+yy), 0],
        [0, 0, 0, 1]], dtype=np.float32)
    m = r.copy()
    m[:3, 0] *= scale[0]
    m[:3, 1] *= scale[1]
    m[:3, 2] *= scale[2]
    m[:3, 3] = translation
    return m

nodes = gltf["nodes"]
parents = [-1] * len(nodes)
for parent, node in enumerate(nodes):
    for child in node.get("children", []):
        parents[child] = parent

base_t = []
base_r = []
base_s = []
for node in nodes:
    base_t.append(np.array(node.get("translation", [0, 0, 0]), dtype=np.float32))
    base_r.append(np.array(node.get("rotation", [0, 0, 0, 1]), dtype=np.float32))
    base_s.append(np.array(node.get("scale", [1, 1, 1]), dtype=np.float32))

def globals_for(ts, rs, ss):
    local = [trs_matrix(ts[i], rs[i], ss[i]) for i in range(len(nodes))]
    global_m = [None] * len(nodes)
    def solve(i):
        if global_m[i] is not None:
            return global_m[i]
        global_m[i] = local[i] if parents[i] < 0 else solve(parents[i]) @ local[i]
        return global_m[i]
    for i in range(len(nodes)):
        solve(i)
    return global_m

primitive = gltf["meshes"][0]["primitives"][0]
positions = accessor(primitive["attributes"]["POSITION"]).astype(np.float32)
joints = accessor(primitive["attributes"]["JOINTS_0"]).astype(np.int32)
weights = accessor(primitive["attributes"]["WEIGHTS_0"]).astype(np.float32)
skin = gltf["skins"][0]
joint_nodes = skin["joints"]
inverse_bind = accessor(skin["inverseBindMatrices"]).reshape((-1, 4, 4))
# glTF MAT4 accessors are column-major; numpy matrix multiplication uses row/column values
inverse_bind = np.transpose(inverse_bind, (0, 2, 1))

def duration_and_channels(animation):
    duration = 0.0
    channels = []
    for channel in animation["channels"]:
        sampler = animation["samplers"][channel["sampler"]]
        times = accessor(sampler["input"]).astype(np.float32)
        values = accessor(sampler["output"]).astype(np.float32)
        duration = max(duration, float(times[-1]))
        channels.append((channel["target"]["node"], channel["target"]["path"], times, values, sampler.get("interpolation", "LINEAR")))
    return duration, channels

def sample(times, values, t, interpolation):
    if t <= times[0]: return values[0]
    if t >= times[-1]: return values[-1]
    i = int(np.searchsorted(times, t, side="right") - 1)
    u = float((t - times[i]) / (times[i + 1] - times[i]))
    if interpolation == "STEP": return values[i]
    # Animation clips produced for this model use LINEAR channels.
    if values.ndim == 1: return values[i] * (1-u) + values[i+1] * u
    value = values[i] * (1-u) + values[i+1] * u
    if value.shape[-1] == 4 and np.linalg.norm(value) > 0:
        value = value / np.linalg.norm(value)
    return value

def bake(name, frame_count=24):
    animation = next(a for a in gltf["animations"] if a.get("name") == name)
    duration, channels = duration_and_channels(animation)
    frames = []
    for frame in range(frame_count):
        t = duration * frame / frame_count
        ts = [v.copy() for v in base_t]
        rs = [v.copy() for v in base_r]
        ss = [v.copy() for v in base_s]
        for node, path, times, values, interpolation in channels:
            value = sample(times, values, t, interpolation)
            if path == "translation": ts[node] = value
            elif path == "rotation": rs[node] = value
            elif path == "scale": ss[node] = value
        global_m = globals_for(ts, rs, ss)
        skin_mats = [global_m[node] @ inverse_bind[i] for i, node in enumerate(joint_nodes)]
        output = np.zeros_like(positions)
        for i, p in enumerate(positions):
            hp = np.array([p[0], p[1], p[2], 1], dtype=np.float32)
            transformed = np.zeros(4, dtype=np.float32)
            for j in range(4):
                weight = float(weights[i, j])
                joint = int(joints[i, j])
                if weight > 0:
                    transformed += weight * (skin_mats[joint] @ hp)
            output[i] = transformed[:3] / max(0.0001, float(transformed[3]))
        frames.append(output)
    out_path = OUT / f"npc_citizen_{name}.anim"
    with out_path.open("wb") as f:
        f.write(struct.pack("<4sIII f", b"NANI", 1, len(positions), frame_count, duration))
        for frame in frames:
            f.write(frame.astype("<f4").tobytes())
    print(name, "duration", duration, "frames", frame_count, "vertices", len(positions), "->", out_path)

bake("idle")
bake("walk")
