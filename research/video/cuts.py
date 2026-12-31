"""Make reversible review copies and an editorial test. No source media writes."""
from measure import HERE, ROOT, FULL, OUT, CUTS, measure, video_hash, data, ff
import json, array, math
EDL=[(0,72),(681,762),(162,285),(762,891),(891,923),(923,960)]
# Scene cuts and last-frame hold. Source and destination are both 24 fps.
def story():
    graph=['[0:v]split=6'+''.join(f'[s{i}]' for i in range(6))]
    for i,(a,b) in enumerate(EDL):
        graph.append(f'[s{i}]trim=start_frame={a}:end_frame={b},setpts=PTS-STARTPTS[v{i}]')
    graph.append(''.join(f'[v{i}]' for i in range(6))+'concat=n=6:v=1:a=0,tpad=stop_mode=clone:stop=54[v]')
    # Dialogue uses handles. The award line begins just before the award cut.
    # Hard cuts use 10ms fades. The last click rings out into the card.
    graph.extend(['[1:a]asplit=4[d0][d1][d2][d3]','[2:a]asplit=4[e0][e1][e2][e3]'])
    aud=[]
    for group,sections in [('d',[(0,2.65,0),(28.14,31.7,2.765),(7.1,8.75,6.725),(32.88,36,12.63)]),
                           ('e',[(0,2.99,0),(28.22,31.66,2.845),(6.75,11.83,6.375),(31.7,40,11.45)])]:
        for i,(a,b,at) in enumerate(sections):
            label=group+str(i)
            graph.append(f'[{label}]atrim=start_sample={round(a*48000)}:end_sample={round(b*48000)},asetpts=PTS-STARTPTS,afade=t=in:d=0.01,afade=t=out:st={b-a-.01:.4f}:d=0.01,adelay={round(at*48000)}S:all=1[{label}a]')
            aud.append(f'[{label}a]')
    graph.append(''.join(aud)+"amix=inputs=8:normalize=0:weights='2.84 2.84 2.84 2.84 0.85 0.85 0.85 0.85',alimiter=limit=0.78:level=0:latency=1,volume=-3.25dB,apad=whole_len=1056000,atrim=end_sample=1056000[a]")
    dst=OUT/'share-study.mp4'
    ff('-y','-i',FULL/'exports/Factory-training-HQ.mov','-i',FULL/'narration.wav','-i',OUT/'edited/foley-edit.wav',
       '-filter_complex',';'.join(graph),'-map','[v]','-map','[a]','-c:v','libx264','-preset','fast','-crf','15',
       '-pix_fmt','yuv420p','-colorspace','bt709','-color_trc','iec61966-2-1','-color_primaries','bt709',
       '-c:a','aac','-b:a','320k','-movflags','+faststart',dst)
    return dst
def test_audio():
    results={}
    for mode in ['replay','aligned','edited']:
        markers=data(OUT/mode/'markers.json')
        # Independent check: decode a separate AAC encode of the complete FX stem.
        # Largest 5ms energy inside +/-375ms, bounded by nearest target midpoints.
        ff('-i',OUT/mode/'foley-edit.wav','-c:a','aac','-b:a','320k','-y',OUT/mode/'fx.m4a')
        pcm=ff('-i',OUT/mode/'fx.m4a','-f','s16le','-')
        samples=array.array('h',pcm)
        for j,m in enumerate(markers):
            t=m['target']*2000
            def power(i):
                p=2*(t+48*i)
                return sum(v*v for v in samples[p-240:p+240])
            lo=max(-375,math.ceil((markers[j-1]['target']-m['target'])*1000/48)) if j else -375
            hi=min(376,math.ceil((markers[j+1]['target']-m['target'])*1000/48)) if j+1<len(markers) else 376
            m['stemAACmaxMs']=max(range(lo,hi),key=power)
            m['wideAACmaxMs']=max(range(-375,376),key=power)
        results[mode]=markers
    return results
def speech():
    # Measure RMS of active voice vs. concurrent bed using the actual gain curves.
    # Pre-limiter proxy. Work in 20ms bins. Gate by VO > -40 dBFS post gain.
    sources=[array.array('h',ff('-i',p,'-f','s16le','-')) for p in [FULL/'narration.wav',FULL/'score.wav',OUT/'replay/foley-edit.wav']]
    def ramp(x):return .5-.5*math.cos(math.pi*min(1,max(0,x)))
    result=[]
    lines=[(.46,2.42),(7.3,8.55),(28.28,31.53),(33.05,35.74)]
    for l,r in lines:
        voice=background=count=0
        for f in range(round(l*50),round(r*50)):
            t=(f+.5)/50
            duck=ramp((t-l+.21)/.23)*ramp((r+.32-t)/.38)
            space=1-.56*ramp((t-35.48)/.46)*ramp((36.65-t)/.35)-.26*ramp((t-29.14)/.22)*ramp((29.93-t)/.33)
            v,m,e=[s[f*1920:(f+1)*1920] for s in sources]
            v2=sum((x*2.84)**2 for x in v)
            if v2/len(v)<(.01*32768)**2:continue
            count+=1
            voice+=v2
            background+=sum((x*2.12*space*(1-.65*duck)+y*1.12*(1-.48*duck))**2 for x,y in zip(m,e))
        result.append(dict(window=[l,r],activeBins=count,voiceOverBedDb=round(10*math.log10(voice/background),2)))
    return result
if __name__=='__main__':
    report={'events':test_audio(),'voice':speech(),'sourceFrames':EDL,'holdExtra':54}
    for cut in CUTS:
        src=FULL/f'exports/Factory-{cut}.mp4'
        dst=OUT/f'{cut}-timing.mp4'
        ff('-y','-i',src,'-i',OUT/f'edited/{cut}.wav','-map','0:v','-map','1:a','-c:v','copy','-c:a','aac','-b:a','320k','-movflags','+faststart',dst)
        assert video_hash(src)==video_hash(dst)
        report[cut]=measure(dst)
    report['study']=measure(story())
    assert report['study']['video']['nb_frames']=='528'
    for k in CUTS+['study']:
        a=report[k]
        assert a['video']['duration']==a['audio']['duration']
        ff('-i',ROOT/a['file'],'-f','null','-')
    (HERE/'timing.json').write_text(json.dumps(report,indent=2)+'\n')
    print('Renders decoded',report['voice'],report['study']['LUFS'],report['study']['dBTP'])
