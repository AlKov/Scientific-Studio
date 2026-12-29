"""Run with python mac/build.py after npm ci from the repository root."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
from io import BytesIO
import subprocess

inner = BytesIO()
with ZipFile(inner, "w", ZIP_DEFLATED) as z:
    for f in ['server.py','narration_provider.py','model.sha256','setup-model.sh','node_modules/konva/konva.min.js','node_modules/konva/LICENSE','node_modules/lucide-static/LICENSE']:
        z.write(f)
    for f in sorted(Path('node_modules/lucide-static/icons').glob('*.svg')):
        z.write(f)
    for f in subprocess.check_output(['git','ls-files','web']).decode().splitlines():
        z.write(f)
    for f in ['start.py','launcher.command','x86_64.txt']:
        z.write(Path('mac')/f, f)
dest = Path('../output/Scientific-Studio-Intel-Mac.zip')
dest.parent.mkdir(exist_ok=True, parents=True)
prefix='Scientific Studio Intel Mac/'
with ZipFile(dest,'w',ZIP_DEFLATED) as z:
    z.write('mac/install.command',prefix+'Install Scientific Studio.command')
    z.write('mac/README.txt',prefix+'README.txt')
    z.write('verification/backup.studio',prefix+'Example.studio')
    z.writestr(prefix+'Studio.zip',inner.getvalue())
print(dest)
