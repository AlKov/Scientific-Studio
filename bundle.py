"""Bundle an explicit allowlist. Never include private databases or the catalog."""

from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

base = Path(__file__).resolve().parent
dest = base.parent / "output"
dest.mkdir(exist_ok=True)
paths = """README.md COVERAGE.md SPRINT.md SPRINT02.md SPRINT03.md SPRINT04.md sprint4.cjs sprint3.cjs sprint3-audio.cjs sprint3-provider.py sprint2.cjs sprint.cjs sprint-fixtures.py sprint-verify.py requirements.txt package.json package-lock.json
model.sha256 setup-model.sh launch.sh server.py narration_provider.py catalog.py verify.py check.py
test.cjs subset.cjs bundle.py .gitignore fixtures/cell.svg fixtures/v2.svg fixtures/sample.txt
fixtures/voice.wav fixtures/timed.json fixtures/long-narration.txt fixtures/long-analysis-response.json""".split()
paths += [
    "web/" + n
    for n in "index.html review.js appearance.js narrative.js preferences.js core.js editor.js timing.js library.js art.js export.js style.css".split()
]
for name in "M1.png M2.png M3.png M4.png M5.png M6.png preview.png frame.png scene.png pages.pdf selected.pdf silent.mp4 voice.mp4 subset.mp4 backup.studio results.txt".split():
    if (base / "verification" / name).is_file():
        paths.append("verification/" + name)
with ZipFile(dest / "Scientific-Studio.zip", "w", ZIP_DEFLATED) as z:
    for name in paths:
        z.write(base / name, "Scientific-Studio/" + name)
with ZipFile(dest / "Scientific-Studio.zip") as z:
    assert not z.testzip()
    print(len(z.namelist()), "source entries validated")
