"""Read-only audit of the four Factory MP4s, scene captures and local render studies."""
import json, math, statistics as st, subprocess as sp, hashlib, platform
from pathlib import Path
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from tempfile import TemporaryDirectory

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
FULL = ROOT/'build/lab/full'
OUT = ROOT/'build/video-lab'
OLD, = FULL.glob('pre-remix-*')
CUTS = ['training','wordless']
FF = ['ffmpeg','-hide_banner','-nostdin','-xerror','-nostats']
def call(*args):
    return sp.check_output(args)
def ff(*args):
    return call(*FF,'-v','error',*args)
def log(*args):
    p=sp.run(FF+list(args),stderr=sp.PIPE,check=True)
    return p.stderr.decode()
def data(path):
    return json.loads(path.read_text())
def sha(path):
    with path.open('rb') as f:
        return hashlib.file_digest(f,'sha256').hexdigest()
def video_hash(path):
    return ff('-i',path,'-map','0:v:0','-c','copy','-f','hash','-').decode().strip().split('=')[1]
def probe(path):
    return json.loads(call('ffprobe','-v','error','-show_entries',
        'stream=codec_name,width,height,r_frame_rate,nb_frames,duration,pix_fmt,color_space,color_transfer,color_primaries,sample_rate,channels','-of','json',path))['streams']
def measure(path):
    raw=log('-i',path,'-vn','-af','loudnorm=I=-18:TP=-1:LRA=11:print_format=json','-f','null','-')
    loud=json.loads(raw[raw.rindex('{'):raw.rindex('}')+1])
    v,a=probe(path)
    return dict(file=str(path.relative_to(ROOT)),bytes=path.stat().st_size,sha256=sha(path),
        video_payload_sha256=video_hash(path),video=v,audio=a,
        LUFS=float(loud['input_i']),dBTP=float(loud['input_tp']),LRA=float(loud['input_lra']))
def quality(name):
    stem=FULL/'exports'/('Factory-'+name)
    src=Path(str(stem)+'-HQ.mov')
    # Full-reference, same display size, presentation order. Normalize both for the model.
    with TemporaryDirectory(dir=OUT) as d:
        j=Path(d)/'frames.json'
        fmt='settb=AVTB,setpts=PTS-STARTPTS,format=yuv420p'
        vf=f'[0:v]{fmt}[dis];[1:v]{fmt}[ref];[dis][ref]libvmaf=model=version=vmaf_v0.6.1:log_fmt=json:log_path={j}:n_threads=4'
        ff('-i',stem.with_suffix('.mp4'),'-i',src,'-filter_complex',vf,'-an','-f','null','-')
        scores=[r['metrics']['vmaf'] for r in data(j)['frames']]
        assert len(scores)==960
        (OUT/(name+'-vmaf.csv')).write_text('frame,vmaf\n'+''.join(f'{n},{v}\n' for n,v in enumerate(scores)))
        return dict(master=probe(src),sha256=sha(src),N=len(scores),mean=round(st.mean(scores),3),
                    p05=sorted(scores)[47],worst=min(scores),worst_frame=scores.index(min(scores)))
def text_test(source):
    checks=[]
    for line,box in [('BLOODY BUN','1100:220:410:476'),('Bun, rewritten in Blood.','960:96:480:720')]:
        raw=ff('-i',source,'-vf',f'trim=start_frame=923:end_frame=960,crop={box},negate,format=gray','-an','-fps_mode','passthrough','-f','rawvideo','-')
        w,h=map(int,box.split(':')[:2])
        assert len(raw)==37*w*h
        def read(i):
            im=f'P5\n{w} {h}\n255\n'.encode()+raw[i*w*h:(i+1)*w*h]
            return sp.check_output(['tesseract','stdin','stdout','-l','eng','--psm','7'],input=im).decode().strip()
        with ThreadPoolExecutor(3) as pool:
            res=list(pool.map(read,range(37)))
        checks.append(dict(expected=line,n=len(res),exact=res.count(line),crop=box,observed=Counter(res)))
    return checks
def scenes():
    rows=[]
    for i in range(13):
        d=FULL/f's{i}'
        shot=data(d/'shot.json')
        f=shot['frames']
        ks=[k for g in shot['groups'] for k in g['keys']]
        r=data(d/'render.log')
        assert len(f)==r['frame_count']==shot['end']-shot['start']
        deltas=[math.dist(a['cam'][:3],b['cam'][:3]) for a,b in zip(f,f[1:])]
        rows.append(dict(id=i,start=shot['start'],frames=len(f),groups=len(shot['groups']),poses=len(ks),
            negative=sum(math.prod(k[7:])<0 for k in ks),nonfinite=sum(not all(map(math.isfinite,k)) for k in ks),
            collapsed=sum(min(map(abs,k[7:]))<1e-4 for k in ks),
            camera_jumps=[shot['start']+j+1 for j,v in enumerate(deltas) if v>0.5],
            samples=r['samples'],device=r['device'],render_s=r['elapsed_ms']/1000))
    return rows
def study():
    r={}
    for k in [0,48,95]:
        paths=[OUT/f'bs-{t}/f{k}.png' for t in ['first','reverse']]+[ROOT/f'build/lab/bs/target/shot/f{k}.png']
        r['bloodshot_'+str(k)]=[sha(p) for p in paths]
    def rgb(name):
        return ff('-i',OUT/(name+'.png'),'-pix_fmt','rgb24','-f','rawvideo','-')
    def diff(a,b):
        assert len(a)==len(b)==960*540*3
        hist=Counter(abs(x-y) for x,y in zip(a,b))
        return dict(RMSE=round(math.sqrt(sum(i*i*n for i,n in hist.items())/len(a)),5),
                    max_abs=max(hist),channels_changed=len(a)-hist[0],channels_gt2=sum(v for i,v in hist.items() if i>2))
    r['repeat']=diff(rgb('base/f40-s12'),rgb('base/f40-s12-repeat'))
    r['changes']=[f.name for f in (OUT/'base/s2').iterdir() if sha(f)!=sha(OUT/'fixed/s2'/f.name)]
    r['changes'].sort()
    r['renders']=[]
    for f in [38,39,40]:
        ref=rgb(f'base/f{f}-s128')
        for n in [12,48,128]:
            k=f'base/f{f}-s{n}'
            t=data(OUT/(k+'.json'))
            r['renders'].append(dict(frame=161+f,samples=n,ms=t['render_ms'],**diff(rgb(k),ref)))
    return r
def main():
    OUT.mkdir(parents=True,exist_ok=True)
    out={'ffmpeg':call('ffmpeg','-version').decode().splitlines()[0],
         'ocr':call('tesseract','--version').decode().splitlines()[0],
         'arch':platform.machine(),'os':platform.platform(),'node':call('node','--version').decode().strip(),
         'platform_python':platform.python_version(),'scenes':scenes()}
    mixes={}
    cues=data(FULL/'remix/cues.json')
    out['cue_sources']=Counter(c['source'] for c in cues)
    out['mechanisms_17s']=Counter(c['label'] for c in cues if c['source']=='mechanisms' and 17<=c['offset']<17.2)
    for name in CUTS:
        mixes[name]={}
        for k,d in [('original',OLD),('current',FULL/'exports')]:
            src=d/('Factory-'+name+'.mp4')
            mixes[name][k]=measure(src)
        print(name,[(k,v['LUFS'],v['dBTP']) for k,v in mixes[name].items()],flush=True)
        mixes[name]['same_payload']=mixes[name]['original']['video_payload_sha256']==mixes[name]['current']['video_payload_sha256']
        mixes[name]['delivery']=quality(name)
        print(name,mixes[name]['delivery']['mean'],flush=True)
    out['mixes']=mixes
    out['ocr_card']=text_test(FULL/'exports/Factory-training.mp4')
    out['render_test']=study()
    out['inputs']={k:sha(ROOT/k) for k in ['site/public/bun.svg','site/film/feature/recut.mjs',
      'site/film/feature/stage.js','site/film/feature/capture.js','site/film/foundry/Factory.mjs',
      'site/film/foundry/studio.mjs','build/lab/bs/motion.bin','build/lab/bs/target/shift','build/lab/forge/Factory.blend',
      'build/lab/full/remix/cues.json','build/lab/full/score.wav','build/lab/full/narration.wav','build/lab/full/foley.wav',
      'site/film/foundry/mechanisms.wav','site/film/foundry/splatter.wav','site/film/foundry/drips.wav']}
    (HERE/'measurements.json').write_text(json.dumps(out,indent=2)+'\n')
if __name__=='__main__':main()
