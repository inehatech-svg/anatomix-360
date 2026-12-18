"""Convert official BodyParts3D IS-A OBJ meshes to isolated technical-review batches.

No extraction, external references, model inference, review flags or signing.
"""
from collections import defaultdict
from pathlib import Path
from array import array
import csv, hashlib, json, math, re, zipfile
from inspection_glb import glb

BASE = Path(".local/anatomy")
ARCHIVE = BASE/"isa_BP3D_4.0_obj_99.zip"
TABLES = BASE/"tables"
OUTPUT = BASE/"quarantine"
ATTRIBUTION = "BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International"
SOURCE = "https://dbarchive.biosciencedbc.jp/data/bodyparts3d/LATEST/"
BATCH = 12 * 1024**2
# Membership is checked against source element sets. Colors are technical overlays.
LAYERS = [
    ("Bones", {"FMA5018"}, (228,213,181)),
    ("Cartilage", {"FMA55107"}, (146,191,210)),
    ("Muscles", {"FMA5022","FMA85453","FMA10474"}, (179,73,65)),
    ("Arterial", {"FMA86187","FMA50720"}, (223,52,53)),
    ("Venous", {"FMA86188","FMA50723"}, (68,120,200)),
    ("Neural", {"FMA11195","FMA65132","FMA256237","FMA83143","FMA55676"}, (245,196,93)),
    ("Airway", {"FMA12224","FMA7394"}, (121,195,193)),
    ("Dental", {"FMA12516","FMA59762"}, (241,231,210)),
    ("Other", set(), (183,129,124))
]
def sha(b):
    return hashlib.sha256(b).hexdigest()

def table(name):
    with (TABLES/name).open(encoding="utf-8-sig", newline="") as f:
        r=csv.reader(f, delimiter="\t")
        next(r)
        return list(r)

def read_tables():
    concepts = {c:(rep,n) for c,rep,n in table("isa_parts_list_e.txt")}
    members=defaultdict(set)
    for c,n,f in table("isa_element_parts.txt"):
        members[f].add(c)
    children=defaultdict(set)
    for parent,_,child,_ in table("isa_inclusion_relation_list.txt"):
        children[parent].add(child)
    return concepts,members,children

def require(ok, why):
    if not ok:
        raise ValueError(why)

def metadata(data):
    return {k.strip():v.strip() for k,v in re.findall(r"^# ([^\r\n:]+):([^\r\n]*)",data[:1800].decode("utf8","replace"),re.M)}

def identity(fid, meta, concepts, members, children):
    require(meta.get("File ID")==fid, "file ID mismatch")
    groups = members.get(fid,set())
    require(groups, "absent from element table")
    require("FMA7163" not in groups,"external surface excluded from internal review")
    code=meta.get("Concept ID")
    if code:
        require(code in groups and code in concepts, "concept mismatch")
        rep, title=concepts[code]
        require(meta.get("Representation ID")==rep, "representation mismatch")
        require(meta.get("Compatibility version")=="4.0", "unsupported source version")
        require(title.casefold()==meta.get("English name","").casefold(),"label mismatch")
        method="header"
    else:
        leaves=[c for c in groups if not (children[c] & groups)]
        require(len(leaves)==1 and leaves[0] in concepts,"unresolved element mapping")
        code=leaves[0]
        rep,title=concepts[code]
        method="element table"
    require(re.fullmatch(r"FMA\d+",code) and re.fullmatch(r"BP\d+",rep),"invalid ID")
    side = "unknown"
    if re.search(r"\bleft\b",title,re.I) and not re.search(r"\bright\b",title,re.I):
        side="left"
    if re.search(r"\bright\b",title,re.I) and not re.search(r"\bleft\b",title,re.I):
        side="right"
    return code,rep,title,side,method

def geometry(data):
    pos=array("f")
    norm=array("f")
    indices=array("I")
    for line in data.splitlines():
        if line.startswith((b"#",b"g ",b"usemtl ")) or not line.strip():
            continue
        tokens=line.split()
        require(len(tokens)==4, "non-triangular or unrecognized record")
        if tokens[0] in (b"v",b"vn"):
            x,y,z=map(float,tokens[1:])
            if tokens[0]==b"v":
                pos.extend((x/1000,(z+78.1112)/1000,-(y+100.7677)/1000))
            else:
                length=math.sqrt(x*x+y*y+z*z)
                require(0.00001<length<2, "invalid normal")
                norm.extend((x/length,z/length,-y/length))
        elif tokens[0]==b"f":
            for corner in tokens[1:]:
                v,sep,n=corner.partition(b"//")
                require(sep and v==n and v.isdigit() and 0<int(v)<=len(pos)//3,"invalid index")
                indices.append(int(v)-1)
        else:
            raise ValueError("unsupported directive")
    require(len(pos)==len(norm) and len(indices)>0 and len(pos)>=9,"incomplete geometry")
    require(all(math.isfinite(p) and abs(p)<=3 for p in pos),"invalid scale")
    low=[min(pos[i::3]) for i in range(3)]
    high=[max(pos[i::3]) for i in range(3)]
    require(low[1]>=-.05 and low!=high,"invalid bounds")
    if len(pos)//3 < 65536:
        indices=array("H",indices)
    return pos,norm,indices,low,high

def main():
    concepts,members,children=read_tables()
    OUTPUT.mkdir(parents=True,exist_ok=True)
    archive_hash=sha(ARCHIVE.read_bytes())
    pins=Path("tools/bp3d-pins.json")
    hashes={p.name:sha(p.read_bytes()) for p in sorted(TABLES.glob("isa*.txt"))}
    hashes[ARCHIVE.name]=archive_hash
    if not pins.exists() or json.loads(pins.read_text())!=hashes:
        raise ValueError("Source digest mismatch or pins missing")
    report={"archive":SOURCE+ARCHIVE.name,"sourceHashes":hashes,"credit":ATTRIBUTION,
            "license":"https://creativecommons.org/licenses/by/4.0/","status":"unreviewed",
            "changes":"Indexed GLB, mm to m, (X,Z+78.1112,-Y-100.7677), unit normals, diagnostic colors. No anatomy approval.",
            "rejected":[], "batches":[]}
    with zipfile.ZipFile(ARCHIVE) as z:
        require(sum(i.file_size for i in z.infolist())<=1500000000,"archive exceeds budget")
        files={}
        for info in z.infolist():
            if info.is_dir():continue
            match=re.fullmatch(r"isa_BP3D_4\.0_obj_99/(FJ\d+M?)\.obj",info.filename)
            if not match or info.file_size>100000000:
                report["rejected"].append([info.filename,"unsupported file"])
                continue
            fid=match[1]
            require(fid not in files,"duplicate file")
            files[fid]=info
        report["sourceFiles"]=len(z.infolist())-1
        report["missingElements"]=sorted(set(members)-set(files))
        grouped=defaultdict(lambda:defaultdict(list))
        conflicts=set()
        for fid,info in sorted(files.items()):
            try:
                with z.open(info) as obj:
                    meta=metadata(obj.read(1800))
                code,rep,title,side,method=identity(fid,meta,concepts,members,children)
                layer=next(k for k,c,_ in LAYERS if not c or c&members[fid])
                grouped[layer][code].append((fid,rep,title,side,method))
            except ValueError as error:
                if meta.get("Concept ID"):
                    conflicts.add(meta["Concept ID"])
                report["rejected"].append([fid,str(error)])
        seen=set()
        for layer,_,color in LAYERS:
            parts=[]
            mesh=[]
            size=0
            def save():
                if not mesh:return
                buf=glb(layer,color,mesh,ATTRIBUTION)
                require(len(buf)<=40*1024**2,"batch too large")
                key=sha(buf)
                path=OUTPUT/(key+".glb")
                if not path.exists():
                    path.write_bytes(buf)
                require(sha(path.read_bytes())==key,"disk checksum mismatch")
                report["batches"].append({"layer":layer,"sha256":key,"bytes":len(buf),"structures":list(parts)})
                print(layer,len(parts),"concepts",len(mesh),"files",len(buf),"bytes",flush=True)
                parts.clear()
                mesh.clear()
            for code,rows in sorted(grouped[layer].items()):
                if code in conflicts:
                    report["rejected"].extend([[r[0],"related source ID conflict"] for r in rows])
                    continue
                _,rep,title,side,_=rows[0]
                require(code not in seen,"concept split across layers "+code)
                seen.add(code)
                try:
                    objects=[]
                    for fid,_,_,_,_ in rows:
                        data=z.read(files[fid])
                        objects.append((fid,geometry(data)))
                except (ValueError,OverflowError) as error:
                    report["rejected"].extend([[r[0],str(error)] for r in rows])
                    continue
                length=sum(a.itemsize*len(a) for _,g in objects for a in g[:3])
                if size+length>BATCH:
                    save()
                    size=0
                mesh.extend(objects)
                size+=length
                parts.append({"id":code,"canonicalName":title,"representation":rep,"laterality":side,
                         "nodes":[r[0] for r in rows],"mapping":[r[4] for r in rows],
                         "triangles":sum(len(g[2])//3 for _,g in objects)})
            save()
    temp=OUTPUT/"intake.tmp"
    temp.write_text(json.dumps(report,ensure_ascii=False,indent=1),encoding="utf-8")
    temp.replace(OUTPUT/"intake.json")
    print(len(report["rejected"]),"excluded files")
if __name__=="__main__":
    main()