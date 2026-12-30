import os, json, re, io, tempfile, subprocess, sqlite3, uuid, hashlib, base64, wave, zipfile, threading, time
from pathlib import Path
from flask import Flask, request, send_file, send_from_directory, abort
from defusedxml.ElementTree import fromstring
from PIL import Image
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.utils import ImageReader
from werkzeug.exceptions import HTTPException

os.umask(0o077)
root = Path(os.environ.get("STUDIO_HOME", "data")).resolve()
root.mkdir(exist_ok=True, parents=True)
app = Flask(__name__, static_folder="web", static_url_path="/web")
app.config.update(
    MAX_CONTENT_LENGTH=512 * 1024**2, TRUSTED_HOSTS=["localhost", "127.0.0.1"]
)


def db():
    return sqlite3.connect(root / "studio.db", timeout=15)


with db() as c:
    c.execute(
        "create table if not exists docs(id text primary key, doc text, previous text, modified real)"
    )
    c.execute("create table if not exists assets(id text primary key, doc text)")
    c.execute("pragma user_version=1")


@app.before_request
def guard():
    if request.method == "POST" and request.headers.get("X-Studio") != "1":
        abort(403)
    if request.headers.get("Sec-Fetch-Site") == "cross-site":
        abort(403)


@app.after_request
def headers(r):
    r.headers.update(
        {
            "X-Content-Type-Options": "nosniff",
            "X-Frame-Options": "DENY",
            "Content-Security-Policy": "default-src 'self'; img-src 'self' data: blob: https: http://127.0.0.1:8766; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; connect-src 'self' data: https: http://127.0.0.1:8766; object-src 'none'",
        }
    )
    return r


@app.errorhandler(Exception)
def error(e):
    return str(e), e.code if isinstance(e, HTTPException) else 400


@app.get("/")
def index():
    return send_from_directory("web", "index.html")


@app.get("/bundle-status")
def bundle_status():
    path = Path(__file__).resolve().parent.parent / "output" / "Scientific-Studio.zip"
    return {"available": path.is_file()}


@app.get("/download-source")
def download_source():
    archive = Path(__file__).resolve().parent.parent / "output" / "Scientific-Studio.zip"
    if not archive.is_file():
        abort(404)
    return send_file(archive, as_attachment=True)


@app.get("/konva")
def konva():
    return send_from_directory("node_modules/konva", "konva.min.js")


@app.get("/icon/<name>")
def icon(name):
    return send_from_directory("node_modules/lucide-static/icons", name + ".svg")


@app.get("/projects")
def projects():
    out = []
    for k, d in db().execute("select id,doc from docs order by modified desc"):
        try:
            name = json.loads(d)["name"]
        except Exception:
            name = "Damaged • restore previous save"
        out.append([k, name])
    return out


@app.route("/project/<uuid:key>", methods=["POST", "GET"])
def project(key):
    with db() as c:
        if request.method == "GET":
            row = c.execute(
                "select doc,previous from docs where id=?", (str(key),)
            ).fetchone()
            if not row or not row[int("previous" in request.args)]:
                raise ValueError("No earlier save is available yet.")
            return json.loads(row[int("previous" in request.args)])
        d = request.json
        if (
            d["schema"] != 1
            or d["id"] != str(key)
            or not d["seq"]
            or not all(0 < p["d"] <= 86400 and p["ref"] in d["defs"] for p in d["seq"])
        ):
            abort(400)
        c.execute(
            "insert into docs values(?,?,null,?) on conflict(id) do update set previous=doc,doc=excluded.doc,modified=excluded.modified",
            (str(key), json.dumps(d), time.time()),
        )
    return {}


def decode(data):
    return base64.b64decode(data.split(",", 1)[1], validate=True)


def imagecheck(b):
    if len(b) > 16000000:
        raise ValueError("Image exceeds 16 MB")
    if b.lstrip().startswith(b"<"):
        if re.search(br"<\?(?!xml\s)|<!DOCTYPE|<!ENTITY", b, re.I):
            raise ValueError("Unsupported SVG directive")
        tree = fromstring(b)
        if tree.tag != "{http://www.w3.org/2000/svg}svg":
            raise ValueError("Expected SVG")
        for n in tree.iter():
            if (
                n.tag.split("}")[-1]
                not in "svg g rect ellipse path line polygon polyline circle text tspan title desc defs linearGradient radialGradient stop clipPath".split()
            ):
                raise ValueError("Unsafe or unsupported SVG element " + n.tag)
            for k, v in n.attrib.items():
                if (
                    k.split("}")[-1].lower().startswith("on")
                    or re.search(r"href|style|base|src", k, re.I)
                    or re.search(r"url\s*\(|javascript|://|\\", v, re.I)
                ):
                    raise ValueError("Unsafe SVG attribute")
        return "svg+xml"
    im = Image.open(io.BytesIO(b), formats=("PNG", "JPEG"))
    if im.width * im.height > 30000000:
        raise ValueError("Image too large")
    im.load()
    return im.format.lower()


@app.route("/assets", methods=["GET", "POST"])
def assets():
    with db() as c:
        if request.method == "GET":
            return [json.loads(r[0]) for r in c.execute("select doc from assets")]
        a = request.json
        b = decode(a["data"])
        a["data"] = (
            "data:image/" + imagecheck(b) + ";base64," + base64.b64encode(b).decode()
        )
        h = hashlib.sha256(b).hexdigest()
        if a.get("version", h) != h:
            raise ValueError("Checksum mismatch")
        if a.get("source")=="Personal" and not a.get('id'):
            old=c.execute("select doc from assets where id like ? limit 1",('Personal-%-'+h,)).fetchone()
            if old:return dict(json.loads(old[0]),duplicate=True)
        a.update(version=h, id=a["source"] + "-" + a["key"] + "-" + h)
        c.execute("insert or ignore into assets values(?,?)", (a["id"], json.dumps(a)))
        return json.loads(
            c.execute("select doc from assets where id=?", (a["id"],)).fetchone()[0]
        )


@app.route("/preferences", methods=["GET","POST"])
def preferences():
    with db() as c:
        c.execute("create table if not exists preferences(id integer primary key, doc text)")
        if request.method=="POST":
            if not isinstance(request.json,dict):abort(400)
            c.execute("insert or replace into preferences values(1,?)",(json.dumps(request.json),))
        row=c.execute("select doc from preferences where id=1").fetchone()
    return dict(settings=json.loads(row[0]) if row else {},location=str(root/'studio.db'))

# Keep AI credentials separate from preferences, projects and portable backups.
def narration_config():
    from narration_provider import MODEL, ANALYZE, REWRITE
    file = root / "narration-provider.json"
    d = json.loads(file.read_text()) if file.exists() else {}
    return {"key": os.getenv("DEEPSEEK_API_KEY") or d.get("key", ""),
            "model": d.get("model", MODEL), "enabled": True,
            "analysis_prompt": d.get("analysis_prompt") or ANALYZE,
            "rewrite_prompt": d.get("rewrite_prompt") or REWRITE}

@app.route("/narration/settings", methods=["GET", "POST"])
def narration_settings():
    from narration_provider import ANALYZE, REWRITE
    d = narration_config()
    if request.method == "POST":
        v = request.json
        if not isinstance(v, dict):
            abort(400)
        if v.get("clear_key") and not os.getenv("DEEPSEEK_API_KEY"):
            d["key"] = ""
        elif v.get("key") and not os.getenv("DEEPSEEK_API_KEY"):
            d["key"] = str(v["key"]).strip()
        model = str(v.get("model", d["model"])).strip()
        if not re.fullmatch(r"[a-zA-Z0-9_.-]{1,80}", model):
            raise ValueError("Invalid model ID")
        d.update(model=model, enabled=True)
        for field in ("analysis_prompt", "rewrite_prompt"):
            if field in v:
                prompt = v[field]
                if not isinstance(prompt, str) or not prompt.strip() or len(prompt) > 40000:
                    raise ValueError("Invalid editorial prompt")
                d[field] = prompt
        saved = dict(d)
        if os.getenv("DEEPSEEK_API_KEY"):
            stored = root / "narration-provider.json"
            saved["key"] = json.loads(stored.read_text()).get("key", "") if stored.exists() else ""
        fd, name = tempfile.mkstemp(dir=root, prefix=".narration-")
        with os.fdopen(fd, "w") as f:
            json.dump(saved, f)
        os.replace(name, root / "narration-provider.json")
    return {"configured": bool(d["key"]), "model": d["model"],
            "enabled": True, "environment": bool(os.getenv("DEEPSEEK_API_KEY")),
            "analysis_prompt": d["analysis_prompt"], "rewrite_prompt": d["rewrite_prompt"],
            "default_analysis_prompt": ANALYZE, "default_rewrite_prompt": REWRITE}

@app.post("/narration/ai")
def narration_ai():
    from narration_provider import perform
    d = narration_config()
    payload = request.json
    if not isinstance(payload, dict):
        abort(400)
    return perform(payload, d["key"], d["model"], analysis_prompt=d["analysis_prompt"], rewrite_prompt=d["rewrite_prompt"])

@app.post("/folder")
def folder():
    import platform
    subprocess.Popen(["open" if platform.system()=="Darwin" else "xdg-open",str(root)])
    return {}

@app.post("/check-image")
def check_image():
    return {"kind":imagecheck(decode(request.json["data"]))}

@app.post("/metadata")
def metadata():
    d=request.json
    with db() as c:
        row=c.execute("select doc from assets where id=?",(d['id'],)).fetchone()
        if not row:abort(404)
        item=json.loads(row[0])
        if item["source"]!="Personal":abort(403)
        for k in ['title','category','aliases','language','collection','creator','license','brand']:
            if k in d:item[k]=str(d[k]).strip()
        if not item['title']:abort(400)
        c.execute("update assets set doc=? where id=?",(json.dumps(item),item['id']))
        return item

@app.post("/vocabulary")
def vocabulary():
    import csv,posixpath
    ext=request.args['ext'].lower()
    b=request.get_data()
    if len(b)>10000000:abort(413)
    def terms(lines):
        result=[]
        for line in lines:
            line=re.sub(r'^\s*(?:#+|[-*+] |\d+[.)] )\s*','',line).strip()
            for term in re.split(r'[,;|\t\n]|(?<=[.!?])\s+',line):
                term=term.strip(' *#')
                if not term:continue
                result.extend(term.split() if len(term.split())>10 else [term])
        return [[s] for s in result]
    if ext in ['txt','md','csv']:
        text=b.decode('utf-8-sig')
        if ext=='csv':
            try:dialect=csv.Sniffer().sniff(text[:4000],delimiters=',;\t')
            except csv.Error:dialect='excel'
            return {'CSV':list(csv.reader(io.StringIO(text),dialect))}
        return {'Entries':terms(text.splitlines())}
    if ext not in ['xlsx','docx']:raise ValueError('Use CSV, TXT, MD, DOCX or XLSX')
    with zipfile.ZipFile(io.BytesIO(b)) as z:
        if sum(i.file_size for i in z.infolist())>50000000:abort(413)
        xml=lambda path:fromstring(z.read(path))
        if ext=='docx':
            body=xml('word/document.xml').find('{*}body')
            out={'Paragraphs':[],'Lists':[]}
            for n in body:
                if n.tag.endswith('}p'):
                    k='Lists' if n.find('.//{*}numPr') is not None else 'Paragraphs'
                    out[k]+=terms([''.join(t.text or '' for t in n.iterfind('.//{*}t'))])
                elif n.tag.endswith('}tbl'):
                    out['Table '+str(len(out)-1)]=[[''.join(t.text or '' for t in cell.iterfind('.//{*}t')) for cell in row.findall('{*}tc')] for row in n.findall('{*}tr')]
            return {k:v for k,v in out.items() if v}
        strings=[''.join(t.itertext()) for t in xml('xl/sharedStrings.xml')] if 'xl/sharedStrings.xml' in z.namelist() else []
        rel={n.get('Id'):n.get('Target') for n in xml('xl/_rels/workbook.xml.rels') if n.get('Type','').endswith('/worksheet')}
        out={}
        for sheet in xml('xl/workbook.xml').find('{*}sheets'):
            rid=next((v for k,v in sheet.attrib.items() if k.endswith('}id')),None)
            if rid not in rel:continue
            path=posixpath.normpath(posixpath.join('xl',rel[rid])).lstrip('/')
            rows=[]
            for row in xml(path).iterfind('.//{*}row'):
                cells=[]
                for cell in row.findall('{*}c'):
                    col=0
                    for ch in re.match('[A-Z]*',cell.get('r',''))[0]:col=col*26+ord(ch)-64
                    if col>256 or len(rows)>50000:raise ValueError('Spreadsheet too large')
                    v=cell.findtext('{*}v','')
                    if cell.get('t')=='s':v=strings[int(v)]
                    if cell.get('t')=='inlineStr':v=''.join(t.text or '' for t in cell.iterfind('.//{*}t'))
                    cells.extend(['']*max(0,col-1-len(cells)))
                    cells.append(v)
                if cells:rows.append(cells)
            if rows:out[sheet.get('name')]=rows
        return out


@app.post("/import")
def source():
    b = request.get_data()
    ext = request.args["ext"].lower()
    if ext == "txt":
        return dict(text=b.decode("utf-8-sig"))
    if ext == "rtf":
        from striprtf.striprtf import rtf_to_text

        return dict(text=rtf_to_text(b.decode("latin1")))
    if ext == "docx":
        from docx import Document

        if (
            sum(i.file_size for i in zipfile.ZipFile(io.BytesIO(b)).infolist())
            > 50000000
        ):
            abort(413)
        return dict(text="\n".join(p.text for p in Document(io.BytesIO(b)).paragraphs))
    if ext not in ["wav", "mp3", "m4a"]:
        raise ValueError("Use WAV, MP3, M4A, TXT, RTF or DOCX")
    with tempfile.TemporaryDirectory() as tmp:
        f = Path(tmp) / "voice.wav"
        src = Path(tmp) / ("source." + ext)
        src.write_bytes(b)
        r = subprocess.run(
            [
                "ffmpeg",
                "-v",
                "error",
                "-protocol_whitelist",
                "file",
                "-f",
                {"m4a": "mov", "wav": "wav", "mp3": "mp3"}[ext],
                "-i",
                str(src),
                "-vn",
                "-ac",
                "1",
                "-ar",
                "16000",
                str(f),
            ],
            stdin=subprocess.DEVNULL,
            capture_output=True,
            timeout=150,
        )
        if r.returncode:
            raise ValueError("Cannot decode audio. Check the recording.")
        with wave.open(str(f)) as w:
            duration = w.getnframes() / 16000
        if duration <= 0:
            raise ValueError("Recording has no audio")
        return dict(
            duration=duration,
            wav="data:audio/wav;base64," + base64.b64encode(f.read_bytes()).decode(),
        )


@app.post("/asr")
def asr():
    from faster_whisper import WhisperModel

    model = os.getenv("STUDIO_MODEL", "model")
    if not Path(model).is_dir():
        raise ValueError(
            "Install a local Faster-Whisper model in model/ first. See README."
        )
    engine = WhisperModel(
        model, device="cpu", compute_type="int8", local_files_only=True, cpu_threads=4
    )
    d = request.json
    # Some recordings yield no tokens with a long domain prompt. Retry without hints.
    hints = dict(initial_prompt=d["topic"][:300], hotwords=d["terms"][:900])
    for options in ([hints,{}] if any(hints.values()) else [{}]):
        seg,info=engine.transcribe(io.BytesIO(decode(d["wav"])),word_timestamps=True,
            language=d["lang"] or None,beam_size=3,temperature=0.0,**options)
        words=[dict(id=str(uuid.uuid4()),text=w.word.strip(),a=w.start,b=w.end,confidence=w.probability) for s in seg for w in s.words]
        if words:break
    if not words:
        raise ValueError("No speech detected. Check audio or language and retry.")
    return dict(words=words, language=info.language, model=Path(model).name)


jobs = {}


@app.route("/job/<uuid:key>", methods=["GET", "POST"])
def job(key):
    if request.method == "POST":
        if key in jobs:
            jobs[key]["cancel"] = True
        return {}
    return jobs.get(key, {})


@app.post("/render/<uuid:key>")
def render(key):
    j = jobs[key] = dict(progress=0, cancel=False)
    try:
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp) / "result"
            d = request.json
            fmt = d["fmt"]
            frames = d["frames"]

            def check(i):
                if j["cancel"]:
                    raise ValueError("Cancelled")
                j["progress"] = round(100 * i)

            if fmt == "PDF":
                size = [v * 72 / 25.4 for v in d["mm"]]
                pdf = Canvas(str(out), pagesize=size)
                for i, f in enumerate(frames):
                    check(i / len(frames))
                    pdf.drawImage(
                        ImageReader(io.BytesIO(decode(f["img"]))), 0, 0, *size
                    )
                    pdf.showPage()
                pdf.save()
            elif fmt == "PNG":
                if len(frames) == 1:
                    out.write_bytes(decode(frames[0]["img"]))
                else:
                    with zipfile.ZipFile(out, "w") as z:
                        for i, f in enumerate(frames):
                            check(i / len(frames))
                            z.writestr(f"{i + 1:03}.png", decode(f["img"]))
            elif fmt == "MP4":
                args = [
                    "ffmpeg",
                    "-loglevel",
                    "error",
                    "-f",
                    "image2pipe",
                    "-vcodec",
                    "png",
                    "-framerate",
                    "30",
                    "-i",
                    "pipe:0",
                ]
                if d.get("audio"):
                    with wave.open(str(out) + ".wav", "wb") as w:
                        w.setparams((1, 2, 16000, 0, "NONE", ""))
                        w.writeframes(decode(d["audio"]))
                    args += ["-i", str(out) + ".wav", "-c:a", "aac"]
                args += [
                    "-c:v",
                    "libx264",
                    "-threads",
                    "4",
                    "-preset",
                    "veryfast",
                    "-pix_fmt",
                    "yuv420p",
                    "-f",
                    "mp4",
                    str(out),
                ]
                total = sum(f["n"] for f in frames)
                if not 0 < total <= 1080000:
                    raise ValueError("Invalid frame count")
                p = subprocess.Popen(args, stdin=subprocess.PIPE)
                try:
                    i = 0
                    for f in frames:
                        b = decode(f["img"])
                        for _ in range(f["n"]):
                            check(i / total)
                            p.stdin.write(b)
                            i += 1
                    p.stdin.close()
                    if p.wait():
                        raise ValueError("FFmpeg failed")
                finally:
                    if p.poll() is None:
                        p.kill()
                        p.wait()
            else:
                abort(400)
            return send_file(
                io.BytesIO(out.read_bytes()), mimetype="application/octet-stream"
            )
    finally:
        jobs.pop(key, None)


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=8765, threaded=True)
