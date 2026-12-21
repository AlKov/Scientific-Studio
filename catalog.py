"""Offline publisher and read-only staging server."""

import argparse, json, hashlib, os, io, re
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from server import imagecheck, Image

folder = Path("public")
folder.mkdir(exist_ok=True)
parser = argparse.ArgumentParser()
parser.add_argument("--publish", type=Path)
parser.add_argument("--key", default="cell")
parser.add_argument("--title", default="Cell")
parser.add_argument("--aliases", default="membrane")
parser.add_argument("--language", default="en")
parser.add_argument("--category", default="Diagram")
parser.add_argument("--license", default="CC0")
parser.add_argument("--creator", default="Studio fixture")
args = parser.parse_args()
if args.publish:
    if not re.fullmatch(r"[\w-]+", args.key):
        parser.error("Invalid key")
    b = args.publish.read_bytes()
    kind = imagecheck(b)
    version = hashlib.sha256(b).hexdigest()
    (folder / version).write_bytes(b)
    if kind == "svg+xml":
        import cairosvg

        b = cairosvg.svg2png(bytestring=b, output_width=240)
    im = Image.open(io.BytesIO(b))
    im.thumbnail((240, 240))
    im.save(folder / (version + ".png"))
    m = folder / "catalog.json"
    entries = json.loads(m.read_text()) if m.exists() else []
    item = {k: v for k, v in vars(args).items() if k != "publish"}
    item.update(version=version, source="Official", provenance=args.publish.name)
    (folder / "next").write_text(
        json.dumps([item] + [a for a in entries if a["key"] != args.key])
    )
    os.replace(folder / "next", m)
else:

    class Public(SimpleHTTPRequestHandler):
        def end_headers(self):
            self.send_header("Access-Control-Allow-Origin", "*")
            super().end_headers()

        def list_directory(self, path):
            self.send_error(403)

    os.chdir(folder)
    ThreadingHTTPServer(("127.0.0.1", 8766), Public).serve_forever()
