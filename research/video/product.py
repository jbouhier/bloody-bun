from measure import OUT,HERE,ff,measure,sha,sp,json
# Encode a new end card and retain the edit and audio of the story study.
src=OUT/'share-study.mp4'
dest=OUT/'product-study.mp4'
ff('-y','-i',src,'-loop','1','-framerate','24','-i',OUT/'card.png',
   '-filter_complex','[0:v]trim=end_frame=437,setpts=PTS-STARTPTS[body];[1:v]trim=end_frame=91,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setpts=PTS-STARTPTS[card];[body][card]concat=n=2:v=1:a=0[v]',
   '-map','[v]','-map','0:a','-c:a','copy','-c:v','libx264','-preset','fast','-crf','13','-pix_fmt','yuv420p',
   '-colorspace','bt709','-color_primaries','bt709','-color_trc','iec61966-2-1','-movflags','+faststart',dest)
def audio_sha(path):
    return ff('-i',path,'-map','0:a','-c','copy','-f','hash','-').decode().strip()
report=measure(dest)
assert report['video']['nb_frames']=='528' and report['audio']['duration']=='22.000000'
assert audio_sha(src)==audio_sha(dest)
report['audioHash']=audio_sha(src)
report['card']=sha(OUT/'card.png')
report['readback']={}
for w in [1920,390]:
    image=ff('-ss','20','-i',dest,'-vf',f'format=gray,scale={w}:-1:flags=lanczos,crop=iw:ih*0.115:0:ih*0.65,negate',
             '-frames:v','1','-f','image2pipe','-c:v','png','-')
    report['readback'][w]=sp.check_output(['tesseract','stdin','stdout','--psm','7'],input=image).decode().strip()
print(report['readback'])
ff('-i',dest,'-f','null','-')
(HERE/'product.json').write_text(json.dumps(report,indent=2)+'\n')
