"""Write flat indexed GLB for technical inspection only."""
import json, struct, sys

def indexed(items):
    if sys.byteorder!="little":
        items.byteswap()
    return items.tobytes()

def glb(layer, color, items, credit):
    binary=bytearray()
    model={"asset":{"version":"2.0","generator":"ANATOMIX 360 | unreviewed intake","copyright":credit},
        "scene":0,"scenes":[{"nodes":[]}],"nodes":[],"meshes":[],"bufferViews":[],"accessors":[],
        "materials":[{"name":layer,"pbrMetallicRoughness":{
            "baseColorFactor":[(x/255)**2.2 for x in color]+[1],"metallicFactor":0,"roughnessFactor":0.64}}]}
    for name,(pos,norm,idx,low,high) in items:
        i=len(model["nodes"])
        model["scenes"][0]["nodes"].append(i)
        model["nodes"].append({"mesh":i,"name":name})
        a=len(model["accessors"])
        model["meshes"].append({"primitives":[{"attributes":{"POSITION":a,"NORMAL":a+1},"indices":a+2,"material":0}]})
        for j,items_array in enumerate((pos,norm,idx)):
            size=items_array.itemsize*len(items_array)
            view=len(model["bufferViews"])
            model["bufferViews"].append({"buffer":0,"byteOffset":len(binary),"byteLength":size,"target":34963 if j==2 else 34962})
            attr={"bufferView":view,"componentType":5126 if j!=2 else (5123 if items_array.itemsize==2 else 5125),
                  "count":len(items_array) if j==2 else len(items_array)//3,"type":"SCALAR" if j==2 else "VEC3"}
            if not j:
                attr.update(min=low,max=high)
            model["accessors"].append(attr)
            binary.extend(indexed(items_array))
            binary.extend(b"\0"*(-len(binary)%4))
    model["buffers"]=[{"byteLength":len(binary)}]
    packed=json.dumps(model,ensure_ascii=False,separators=(",",":")).encode()
    packed+=b" "*(-len(packed)%4)
    return struct.pack("<4s4I",b"glTF",2,28+len(packed)+len(binary),len(packed),0x4e4f534a)+packed+struct.pack("<II",len(binary),0x004e4942)+binary

