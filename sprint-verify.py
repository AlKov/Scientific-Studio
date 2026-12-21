from pathlib import Path
import json, subprocess, io
from PIL import Image, ImageChops, ImageStat

folder=Path('evidence/sprint')
def read(*args):
    return subprocess.check_output(args)
for filename,size in [('narration.mp4',(1920,1080)),('portrait.mp4',(1080,1920))]:
    streams=json.loads(read('ffprobe','-v','error','-show_streams','-of','json',str(folder/filename)))['streams']
    v=streams[0]
    assert (v['width'],v['height'])==size and v['codec_name']=='h264' and v['r_frame_rate']=='30/1'
    if filename=='narration.mp4':
        assert streams[1]['codec_name']=='aac' and abs(float(v['duration'])-float(streams[1]['duration']))<.034
    else:assert len(streams)==1 and float(v['duration'])==1
    print(filename,size,[(s['codec_name'],s['duration']) for s in streams])

def frame(t):
    return Image.open(io.BytesIO(read('ffmpeg','-v','error','-ss',str(t),'-i',str(folder/'narration.mp4'),'-frames:v','1','-f','image2pipe','-vcodec','png','-'))).convert('RGB')
preview=Image.open(folder/'frame.png').convert('RGB')
def error(a,b):return sum(ImageStat.Stat(ImageChops.difference(a,b)).mean)/3
mae=error(preview,frame(2.3))
print('Playhead PNG vs decoded moving frame MAE',mae)
assert mae<2
for t in [0,.17,.45,2,2.3,2.7]:
    im=frame(t)
    im.thumbnail((480,270))
    im.save(folder/f'sample-{t}.png')
def sample(t):return Image.open(folder/f'sample-{t}.png')
assert error(sample(0),sample(.17))>1 and error(sample(.17),sample(.45))>1
assert error(sample(2),sample(2.3))>.03 and error(sample(2.3),sample(2.7))>.03
assert 'Pages:' in read('pdfinfo',str(folder/'page.pdf')).decode()
print('PASS fade, path draw, Full HD, audio and PDF')
