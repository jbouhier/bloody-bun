"""Regression test on an exported card. Compare fixed glyph masks, including placement."""
import argparse,json,subprocess
from pathlib import Path
here=Path(__file__).resolve().parent
lab=here.parents[1]/'build/video-lab'
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--video',type=Path,default=lab/'product-study.mp4')
parser.add_argument('--approved',type=Path,default=lab/'card.png')
parser.add_argument('--first',type=int,default=437)
parser.add_argument('--count',type=int,default=91)
parser.add_argument('--test-controls',action='store_true')
args=parser.parse_args()
# 1:1 subtitle region. High contrast, flat plate. Tolerate encode noise.
def masks(path,ops):
    chain=ops+['format=gray','crop=1600:120:160:700','lut=y=if(gte(val\\,125)\\,255\\,0)']
    raw=subprocess.check_output(['ffmpeg','-nostdin','-v','error','-xerror','-i',path,'-vf',','.join(chain),
                                 '-fps_mode','passthrough','-an','-f','rawvideo','-'])
    size=1600*120
    assert len(raw)%size==0
    return [int.from_bytes(raw[i:i+size],'big') for i in range(0,len(raw),size)]
ref,=masks(args.approved,[])
if not ref:raise ValueError('reference blank')
def check(extra):
    actual=masks(args.video,[f'trim=start_frame={args.first}:end_frame={args.first+args.count}']+extra)
    if len(actual)!=args.count:raise ValueError('incomplete card')
    scores=[(ref & test).bit_count()/(ref | test).bit_count() for test in actual]
    return dict(count=len(actual),passed=sum(x>=.95 for x in scores),worstIoU=min(scores))
checks={'encoded':check([])}
if args.test_controls:
    checks['mirrored']=check(['hflip'])
    checks['squeezed']=check(['scale=1536:1080','pad=1920:1080:192:0'])
    checks['missing']=check(['drawbox=x=0:y=700:w=1920:h=120:c=black:t=fill'])
    assert all(checks[k]['passed']==0 for k in ['mirrored','squeezed','missing'])
    (here/'card-tests.json').write_text(json.dumps(checks,indent=2)+'\n')
print(checks)
if checks['encoded']['passed']!=args.count:raise SystemExit(1)
