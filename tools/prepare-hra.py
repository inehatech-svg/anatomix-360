"""Prepare pinned HRA raw files for local, unreviewed technical inspection."""
from array import array
import argparse
import csv
import hashlib
import io
import json
import math
from pathlib import Path
import re
import struct
import sys
from urllib.request import urlopen

from inspection_glb import glb

ROOT = Path(".local/anatomy/hra")
OUT = ROOT.parent / "quarantine"
PINS = json.loads(Path("tools/hra-pins.json").read_text("utf8"))
SOURCE = "https://github.com/hubmapconsortium/hra-kg"
CREDIT = ("Human Reference Atlas, HuBMAP · Kristen Browne and Heidi Schlehlein · "
          "Visible Human Dataset, National Library of Medicine · CC BY 4.0")
LICENSE = "https://creativecommons.org/licenses/by/4.0/"
# Only these explicit source packages are supported.
LAYERS = {
    "pelvis": ("Pelvis", (226, 208, 174)),
    "kidney": ("Kidneys", (175, 73, 68)),
    "ureter": ("Ureters", (239, 185, 92)),
    "urinary-bladder": ("Bladder", (97, 171, 184)),
    "uterus": ("Uterus", (203, 107, 132)),
    "fallopian-tube": ("Tubes", (218, 137, 105)),
    "ovary": ("Ovaries", (159, 137, 208)),
}


def require(condition, why):
    if not condition:
        raise ValueError(why)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def raw(package, filename, fetch, location="git"):
    key = package + "/" + filename
    expected = PINS["hashes"][key]
    path = ROOT / key
    if not path.exists() and fetch:
        base = {"git": "https://raw.githubusercontent.com/hubmapconsortium/hra-kg/" + PINS["commit"],
                "s3": "https://human-reference-atlas.s3.us-east-2.amazonaws.com/source"}[location]
        version = PINS["packages"][package]["version"]
        url = f"{base}/digital-objects/ref-organ/{package}/{version}/raw/{filename}"
        with urlopen(url, timeout=60) as response:
            data = response.read(4 * 1024**2)
        require(sha(data) == expected, "Download digest mismatch " + key)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
    data = path.read_bytes()
    require(sha(data) == expected, "Source digest mismatch " + key)
    return data


def rows(data):
    return list(csv.DictReader(io.StringIO(data.decode("utf-8-sig"), newline="")))


def package_data(package, pin, fetch):
    files = {}
    for row in rows(raw(package, "raw.manifest.csv", fetch)):
        filename = row["path"]
        data = raw(package, filename, fetch, row["location"])
        require(len(data) == int(row["size"]) and sha(data) == row["sha256"], "Manifest mismatch")
        files[filename] = data
    metadata = files.pop("metadata.yaml").decode("utf8")
    require(LICENSE in metadata and "doi: " + pin["doi"] in metadata and
            "Kristen Browne" in metadata and "Heidi Schlehlein" in metadata, "Check attribution")
    mappings = rows(files.pop("crosswalk.csv"))
    lookup = {row["node_name"]: row for row in mappings}
    require(len(lookup) == len(mappings), "Duplicate crosswalk entry")
    require(len(files) == 1, "Expect one GLB")
    return next(iter(files.values())), lookup


def decode(data):
    magic, version, length, size, kind = struct.unpack_from("<4s4I", data)
    require((magic, version, length, kind) == (b"glTF", 2, len(data), 0x4E4F534A), "Bad GLB")
    model = json.loads(data[20:20 + size])
    length, kind = struct.unpack_from("<II", data, 20 + size)
    binary = memoryview(data)[28 + size:]
    require(kind == 0x004E4942 and length == len(binary) and
            model["buffers"] == [{"byteLength": length}], "Expected embedded buffer")
    nodes = model["nodes"]
    pending = list(model["scenes"][model["scene"]]["nodes"])
    seen = set()
    while pending:
        i = pending.pop()
        require(0 <= i < len(nodes) and i not in seen, "Invalid hierarchy")
        seen.add(i)
        require(set(nodes[i]) <= {"name", "mesh", "children", "extras"}, "Unexpected transform")
        pending.extend(nodes[i].get("children", []))
    require(len(seen) == len(nodes), "Unreachable node")
    return model, binary


def geometry(model, binary, mesh):
    def read(index, scalar=False):
        a = model["accessors"][index]
        view = model["bufferViews"][a["bufferView"]]
        kind, shape, stride, code = (5123, "SCALAR", 2, "H") if scalar else (5126, "VEC3", 12, "f")
        require((a["componentType"], a["type"]) == (kind, shape) and
                view.get("byteStride", stride) == stride and view["buffer"] == 0 and
                "sparse" not in a and not a.get("normalized"), "Unsupported accessor")
        start = a.get("byteOffset", 0)
        length = stride * a["count"]
        require(0 <= start and start + length <= view["byteLength"], "Invalid view")
        start += view.get("byteOffset", 0)
        require(0 < length and 0 <= start and start + length <= len(binary), "Invalid buffer")
        result = array(code)
        result.frombytes(binary[start:start + length])
        if sys.byteorder != "little":
            result.byteswap()
        return result

    primitive, = mesh["primitives"]
    require(primitive.get("mode", 4) == 4, "Expected triangles")
    attrs = primitive["attributes"]
    pos, norm, idx = read(attrs["POSITION"]), read(attrs["NORMAL"]), read(primitive["indices"], True)
    require(len(pos) == len(norm) and len(idx) % 3 == 0 and max(idx) < len(pos) // 3, "Invalid indices")
    require(all(math.isfinite(x) and abs(x) <= 1 for x in pos), "Invalid coordinates")
    # A few source vertices have a near-zero lighting normal. Preserve topology
    # and use the largest adjacent triangle's winding for those vertices only.
    repairs = {}
    for i in range(0, len(norm), 3):
        length = math.hypot(*norm[i:i+3])
        if length < 1e-8:
            repairs[i // 3] = (0, ())
        else:
            require(.99 < length < 1.01, "Invalid normal")
    if repairs:
        for i in range(0, len(idx), 3):
            face = idx[i:i+3]
            missing = repairs.keys() & set(face)
            if not missing:
                continue
            a, b, c = (pos[v*3:v*3+3] for v in face)
            x, y, z = (b[j] - a[j] for j in range(3))
            u, v, w = (c[j] - a[j] for j in range(3))
            cross = (y*w - z*v, z*u - x*w, x*v - y*u)
            for vertex in missing:
                repairs[vertex] = max(repairs[vertex], (math.hypot(*cross), cross))
        for vertex, (length, cross) in repairs.items():
            require(length > 0, "No usable adjacent face")
            norm[vertex*3:vertex*3+3] = array("f", (x / length for x in cross))
        print(mesh["name"], "repaired normals", sorted(repairs))
    low = [min(pos[i::3]) for i in range(3)]
    high = [max(pos[i::3]) for i in range(3)]
    require(low[1] >= -.05 and low != high, "Invalid bounds")
    return pos, norm, idx, low, high


def candidate(node, row, package, triangles):
    name = node["name"]
    extras = node["extras"]
    code = row["OntologyID"]
    require(re.fullmatch(r"VH_F_[A-Za-z0-9_]+", name) and
            extras["label"] == row["label"] and re.fullmatch(r"(UBERON|FMA):\d+", code),
            "Check identity " + name)
    side = "unknown"
    for token, value in (("L", "left"), ("R", "right")):
        if token in name.split("_") or value in name.split("_"):
            require(side == "unknown", "Ambiguous side")
            side = value
    if package.endswith(("-left", "-right")):
        require(package.endswith("-" + side), "Source side mismatch")
    entry = dict(id=name, canonicalName=row["label"], representation=code, laterality=side,
                 nodes=[name], mapping=["crosswalk"], triangles=triangles)
    if code != extras["ontologyid"]:
        require(package.startswith("ovary-female-") and re.fullmatch(r"FMA:\d+", extras["ontologyid"]),
                "Check embedded ID " + name)
        entry["embeddedId"] = extras["ontologyid"]
    return entry


def main(fetch):
    report = dict(status="unreviewed", archive=SOURCE, commit=PINS["commit"],
                  sourceHashes=PINS["hashes"], credit=CREDIT, license=LICENSE,
                  changes="Partial female reference. Original metre coordinates, flattened hierarchy, "
                          "diagnostic colors, near-zero normals repaired from adjacent faces. "
                          "Source labels and sides require review.",
                  sourceFiles=len(PINS["packages"]), sourceMeshes=0, rejected=[], batches=[])
    OUT.mkdir(parents=True, exist_ok=True)
    seen = set()
    for package, pin in PINS["packages"].items():
        layer, color = LAYERS[package.split("-female")[0]]
        data, lookup = package_data(package, pin, fetch)
        model, binary = decode(data)
        require(lookup.keys() <= {n["name"] for n in model["nodes"]}, "Missing node")
        items, structures = [], []
        for n in model["nodes"]:
            if "mesh" not in n:
                continue
            name = n["name"]
            report["sourceMeshes"] += 1
            require(name not in seen, "Duplicate mesh name")
            seen.add(name)
            if name not in lookup:
                report["rejected"].append([name, "No crosswalk entry"])
                continue
            mesh = model["meshes"][n["mesh"]]
            require(mesh["name"] == name, "Mesh name mismatch")
            geom = geometry(model, binary, mesh)
            structures.append(candidate(n, lookup[name], package, len(geom[2]) // 3))
            items.append((name, geom))
        require(items, "Empty package")
        buf = glb(layer, color, items, CREDIT + " " + pin["doi"])
        key = sha(buf)
        path = OUT / (key + ".glb")
        if not path.exists():
            path.write_bytes(buf)
        require(sha(path.read_bytes()) == key, "Disk digest mismatch")
        report["batches"].append(dict(layer=layer, package=package, **pin, sha256=key,
                                      bytes=len(buf), structures=structures))
    encoded = json.dumps(report, ensure_ascii=False, indent=1, sort_keys=True).encode()
    require(sha(encoded) == PINS["reportSha256"], "Unexpected intake report " + sha(encoded))
    temp = OUT / "hra.tmp"
    temp.write_bytes(encoded)
    temp.replace(OUT / "hra.json")
    print(report["sourceMeshes"], "source meshes,", len(report["rejected"]), "excluded")
    print("HRA report SHA-256", sha(encoded))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--fetch", action="store_true", help="Download missing pinned files")
    main(parser.parse_args().fetch)
