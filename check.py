from server import *

c = app.test_client()
h = {"X-Studio": "1"}
d = c.post(
    "/import?ext=wav", data=Path("fixtures/voice.wav").read_bytes(), headers=h
).json
r = c.post("/asr", headers=h, json=dict(wav=d["wav"], topic="", terms="", lang="en"))
print(r.status_code, r.data[:200])
if r.json:
    Path("fixtures/timed.json").write_bytes(r.data)
