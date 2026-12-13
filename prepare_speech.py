"""Prepare optional English + Hindi streaming assets for a self-hosted copy."""
from pathlib import Path
import hashlib, json, os, tarfile, tempfile, urllib.request, zipfile, shutil
packs = {
    "in": ("en-in-0.4","20663dcac4d5cb783a579c54d98339344a688e4ec6e1b4a4b059fd1235454cc7"),
    "en": ("en-us-0.15","30f26242c4eb449f948e42cb302dd7a686cb29a3423a8367f99ff41780942498"),
    "hi": ("hi-0.22","7c50a10866889f0ac21d912c20537a055a597ed09fc1d3e5bcd798f9f0017e48")
}
directory=Path(__file__).resolve().parent/"dist"/"voice"
bank={}
with tempfile.TemporaryDirectory() as work:
    tmp=Path(work)
    for code,(version,checksum) in packs.items():
        prefix="vosk-model-small-"+version
        archive=tmp/(prefix+".zip")
        print("Downloading", prefix)
        urllib.request.urlretrieve("https://alphacephei.com/vosk/models/"+prefix+".zip",archive)
        if hashlib.sha256(archive.read_bytes()).hexdigest()!=checksum:
            raise RuntimeError("Unexpected checksum for "+prefix)
        with zipfile.ZipFile(archive) as z:
            z.extractall(tmp)
        tarpath=tmp/(prefix+".tgz")
        with tarfile.open(tarpath,"w:gz",format=tarfile.GNU_FORMAT) as t:
            t.add(tmp/prefix,arcname="model")
        bank[code]=[]
        with tarpath.open("rb") as source:
            while data:=source.read(8*1024*1024):
                name=code+"-"+hashlib.sha256(data).hexdigest()[:12]+".bin"
                (directory/name).write_bytes(data)
                bank[code].append([name,len(data)])
(directory/"bank.js").write_text("self.bank="+json.dumps(bank)+";\n")
print("English + Hindi ready")
