from server import *
from PIL import ImageChops, ImageStat
import math

c = app.test_client()
h = {"X-Studio": "1"}


def post(url, b):
    return c.post(url, headers=h, data=b)


assert c.post("/assets").status_code == 403
assert c.get("/projects", headers={"Host": "example.com"}).status_code == 400
for ext in ["wav", "mp3", "m4a"]:
    out = Path("evidence/source." + ext)
    subprocess.run(
        ["ffmpeg", "-loglevel", "error", "-y", "-i", "fixtures/voice.wav", str(out)],
        check=True,
    )
    d = post("/import?ext=" + ext, out.read_bytes())
    assert d.status_code == 200 and 8 < d.json["duration"] < 10, (ext, d.data[:100])
assert post("/import?ext=wav", b"not a recording").status_code == 400
assert post("/import?ext=doc", b"test").status_code == 400
assert post("/import?ext=txt", "β₂\nПривіт".encode()).json["text"] == "β₂\nПривіт"
from docx import Document

doc = Document()
doc.add_paragraph("β₂")
doc.add_paragraph("Привіт")
b = io.BytesIO()
doc.save(b)
assert post("/import?ext=docx", b.getvalue()).json["text"] == "β₂\nПривіт"
assert "sample" in post("/import?ext=rtf", rb"{\rtf1\ansi sample}").json["text"]
for s in [
    "<script/>",
    '<image href="http://evil"/>',
    '<circle onclick="alert(1)"/>',
    '<path fill="url(http://a)"/>',
]:
    try:
        imagecheck(('<svg xmlns="http://www.w3.org/2000/svg">' + s + "</svg>").encode())
    except ValueError:
        pass
    else:
        raise AssertionError(s)
for fmt in ["PNG", "JPEG"]:
    b = io.BytesIO()
    Image.new("RGB", (20, 20), "red").save(b, fmt)
    assert imagecheck(b.getvalue()) == fmt.lower()
print(
    "PASS local guards, WAV MP3 M4A, invalid audio/DOC, TXT DOCX RTF, PNG JPEG, 4 unsafe SVGs"
)
path = Path("evidence")


def probe(file):
    return json.loads(
        subprocess.check_output(
            ["ffprobe", "-v", "error", "-show_streams", "-of", "json", str(path / file)]
        )
    )["streams"]


v, a = probe("voice.mp4")
assert (
    v["codec_name"] == "h264"
    and a["codec_name"] == "aac"
    and v["r_frame_rate"] == "30/1"
)
assert abs(float(v["duration"]) - float(a["duration"])) < 1 / 30
assert len(probe("silent.mp4")) == 1
print("PASS H264 AAC", v["duration"], a["duration"], "and silent video")
# Second scene begins after the reordered tail of the recording.
doc = json.loads((path / "backup.studio").read_text())["document"]
at = doc["seq"][0]["d"] + 0.5
sample = Image.open(
    io.BytesIO(
        subprocess.check_output(
            [
                "ffmpeg",
                "-loglevel",
                "error",
                "-ss",
                str(at),
                "-i",
                str(path / "voice.mp4"),
                "-frames:v",
                "1",
                "-f",
                "image2pipe",
                "-vcodec",
                "png",
                "-",
            ]
        )
    )
).convert("RGB")
expected = Image.open(path / "frame.png").convert("RGB")
mae = sum(ImageStat.Stat(ImageChops.difference(expected, sample)).mean) / 3
assert mae < 2, mae
print("PASS playhead PNG vs MP4 mean absolute channel error", round(mae, 3))
for name in ["pages", "selected"]:
    info = subprocess.check_output(["pdfinfo", str(path / (name + ".pdf"))]).decode()
    assert re.search(r"Pages:\s+2", info)
    if name == "pages":
        assert "(A4)" in info
subprocess.run(
    [
        "pdftoppm",
        "-scale-to",
        "180",
        "-png",
        str(path / "pages.pdf"),
        str(path / "page"),
    ],
    check=True,
)
for i, rgb in enumerate([(217, 244, 235), (255, 255, 255)], 1):
    pix = Image.open(path / f"page-{i}.png").getpixel((70, 90))
    assert all(abs(a - b) < 3 for a, b in zip(rgb, pix)), pix
print("PASS 2 pages per PDF, A4, mint then white")
