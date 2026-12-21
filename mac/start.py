import shutil
import subprocess
from werkzeug.serving import make_server
from server import app

url = "http://127.0.0.1:8765/"
with make_server("127.0.0.1", 8765, app, threaded=True) as server:
    print(f"Open {url} in Chrome if the editor does not appear.", flush=True)
    if shutil.which("open"):
        result = subprocess.run(["open", "-a", "Google Chrome", url])
        if result.returncode:
            subprocess.Popen(["open", url])
    server.serve_forever()
