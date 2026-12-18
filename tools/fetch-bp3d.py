"""Fetch the version-pinned archive to an ignored staging area. No source is executed."""
import concurrent.futures, hashlib, pathlib, subprocess, time, zipfile

ROOT = pathlib.Path('.local/anatomy')
SIZE = 142717267
ETAG = '"881b153-6613cce719e43"'
FILE = 'isa_BP3D_4.0_obj_99.zip'
SOURCE = 'https://dbarchive.biosciencedbc.jp/data/bodyparts3d/LATEST/'
CHUNK = 4 * 1024 * 1024

def download(start):
    end = min(SIZE, start + CHUNK) - 1
    path = ROOT / 'ranges' / str(start)
    header = path.with_suffix('.headers')
    expected = f'content-range: bytes {start}-{end}/{SIZE}'
    def valid():
        return (path.exists() and header.exists() and path.stat().st_size == end-start+1
                and expected in header.read_text().lower().splitlines()
                and 'etag: '+ETAG in header.read_text().lower().splitlines())
    if not valid():
        for attempt in range(4):
            r = subprocess.run(['curl.exe','-fsS','--proto','=https','--max-time','160',
                                '--max-filesize',str(CHUNK),'--range',f'{start}-{end}',
                                '--header','If-Match: '+ETAG,'-D',str(header),'-o',str(path),SOURCE+FILE])
            if r.returncode == 0 and valid():
                break
            time.sleep(2**attempt)
        else:
            raise ValueError(f'Range or version mismatch at {start}. Check source version.')
    print('Verified response',start,end,flush=True)
    return path

def main():
    (ROOT/'ranges').mkdir(parents=True,exist_ok=True)
    (ROOT/'tables').mkdir(exist_ok=True)
    for file in ['isa_parts_list_e.txt','isa_inclusion_relation_list.txt','isa_element_parts.txt','README_e.html','lic.html']:
        out=ROOT/'tables'/file
        if not out.exists():
            subprocess.run(['curl.exe','-fsS','--proto','=https','--max-time','60','--max-filesize','5000000',
                            '-o',str(out),(SOURCE if file!='lic.html' else 'https://dbarchive.biosciencedbc.jp/en/bodyparts3d/')+file],check=True)
    target = ROOT / FILE
    if not target.exists():
        with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
            chunks = list(pool.map(download, reversed(range(0,SIZE,CHUNK))))
        part = target.with_suffix('.assembling')
        with part.open('wb') as out:
            for chunk in reversed(chunks):
                out.write(chunk.read_bytes())
        assert part.stat().st_size == SIZE
        with zipfile.ZipFile(part) as z:
            if sum(i.file_size for i in z.infolist()) > 1500000000 or z.testzip() is not None:
                raise ValueError('Invalid ZIP')
        part.rename(target)
    print('ZIP SHA-256',hashlib.sha256(target.read_bytes()).hexdigest())

if __name__=='__main__':
    main()