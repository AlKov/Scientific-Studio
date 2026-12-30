"""Initialize a personal install once, without replacing saved provider preferences."""
import json, os, sys, tempfile
from pathlib import Path
def seed(destination, source):
    destination, source = Path(destination), Path(source)
    if not source.is_file():
        return False
    existing = json.loads(destination.read_text()) if destination.exists() else {}
    if existing.get("key"):
        return False
    supplied = json.loads(source.read_text())
    key = supplied.get("key")
    if not isinstance(key, str) or not key.strip():
        raise ValueError("Invalid private DeepSeek configuration file")
    existing["key"] = key.strip()
    existing.setdefault("model", supplied.get("model", "deepseek-flash"))
    existing["enabled"] = True
    destination.parent.mkdir(parents=True, exist_ok=True)
    fd, name = tempfile.mkstemp(dir=destination.parent, prefix=".narration-")
    with os.fdopen(fd, "w") as f:
        json.dump(existing, f)
    os.replace(name, destination)
    return True
if __name__ == "__main__":
    seed(*sys.argv[1:])
