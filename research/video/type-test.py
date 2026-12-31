"""Sensitivity study for the title card. OCR on the decoded, resampled video."""
from measure import HERE, FULL, ff, json
import subprocess
from concurrent.futures import ThreadPoolExecutor
source=FULL/'exports/Factory-training.mp4'
rows=[]
for w in (390,640,960,1920):
    h=round(w*9/16)
    raw=ff('-i',source,'-vf',f'trim=start_frame=923:end_frame=960,format=gray,scale={w}:{h}:flags=lanczos',
           '-an','-fps_mode','passthrough','-f','rawvideo','-')
    assert len(raw)==37*w*h
    for line,x,y,dx,dy in [('BLOODY BUN',410,476,1100,220),('Bun, rewritten in Blood.',480,720,960,96)]:
        left,top,right,bottom=(round(n*w/1920) for n in (x,y,x+dx,y+dy))
        def ocr(i):
            tiles=raw[i*w*h:(i+1)*w*h]
            box=b''.join(tiles[k*w+left:k*w+right] for k in range(top,bottom))
            im=f'P5\n{right-left} {bottom-top}\n255\n'.encode()+box.translate(bytes(reversed(range(256))))
            text=subprocess.check_output(['tesseract','stdin','stdout','-l','eng','--psm','7'],input=im,stderr=subprocess.DEVNULL)
            return text.decode().strip()
        with ThreadPoolExecutor(3) as pool:
            results=list(pool.map(ocr,range(37)))
        rows.append(dict(width=w,height=h,line=line,exact=results.count(line),n=len(results),readings={t:results.count(t) for t in sorted(set(results))}))
        print(w,line,rows[-1]['exact'],results[0],flush=True)
(HERE/'scale.json').write_text(json.dumps(rows,indent=2)+'\n')
