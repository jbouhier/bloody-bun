import math,random,wave,struct
from math import exp,pi,sin
random.seed(10)
rate=48000
track=[[0.,0.] for i in range(3*rate)]
def fx(start,duration,fn,pan=0):
    for i in range(int(duration*rate)):
        t=i/rate
        n=int(start*rate)+i
        if n>=len(track):break
        a=fn(t)*min(1,t*420,(duration-t)*180)
        for j in (0,1):track[n][j]+=a*(1+(2*j-1)*pan)
def osc(x):return sin(2*pi*x)
for a in [0.15,.55,.945,1.335,1.73,2.12,2.52,2.91]:
    fx(a,.103,lambda t:.092*osc(430*t+2100*t*t)*exp(-45*t),-.54)
for a in [1.51,2.41]:
    for delay,amp,hz in [(0,.49,64),(.172,.29,81)]:
        fx(a+delay,.32,lambda t:amp*exp(-17*t)*(osc(hz*t+1.16*(1-exp(-42*t)))+.41*osc(1.93*hz*t)+.19*osc(3.05*hz*t)),.08)
    fx(a+.044,.123,lambda t:.082*osc(968*t)*min(1,(.123-t)*32),.39)
    fx(a+.126,.29,lambda t:.016*osc(968*t)*exp(-14*t),-.25)
fx(0,1.365,lambda t:.025*osc(711*t)*min(1,(1.365-t)*7),.35)
r=q=0.
for i,s in enumerate(track):
    t=i/rate
    r+=.042*(random.uniform(-1,1)-r)
    q+=.006*(r-q)
    h=.015*osc(59*t)+.009*osc(119*t)+.034*r+.021*q
    flow=exp(-((t-1.08)/.43)**2)*(.23*(r-q)+.043*osc(74*t+34*t*t))
    for j in (0,1):s[j]=(s[j]+h+flow*(1.3-j*.58))*min(1,t*24,(3-t)*6)
with wave.open('sound.wav','wb') as f:
    f.setparams((2,2,rate,0,'NONE','NONE'))
    f.writeframes(b''.join(struct.pack('<hh',*[int(30000*x) for x in pair]) for pair in track))
