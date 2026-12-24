# The sound of the indicators, one file for all of it: python3 tools/flash.py takes src/game/flash.flac
# The takes: a.mp3, b.mp3 and d.mp3, made with ElevenLabs (eleven_text_to_sound_v3): "Car turn signal relay clicking, crisp mechanical tick-tock, steady tempo, close-mic at
# the dashboard inside a quiet parked car, engine off". Each has the clunk of the stalk in it, and the relay, which sounds different when it closes and when it opens.
# In the file: the stalk goes in, the stalk comes back, then a round of the relay that repeats without a seam. src/game/flash.js has the same times.
import numpy as np, subprocess, sys
R=44100; ON,OFF,ROUND=0.0,0.25,0.5   # where each begins, in seconds
BEAT,LIT=0.7,0.39                    # one flash, and how much of it the lamp is lit
CLOSE=[1.106,1.805,2.496,3.193]; OPEN=[1.494,2.188,2.882,3.576]   # in b.mp3: no two are quite alike, so it does not sound like a machine
src,out=sys.argv[1:3]
def read(n):
    x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f'{src}/{n}.mp3','-af','highpass=f=110:p=2','-ac','1','-ar',str(R),'-f','f32le','-'],capture_output=True,check=True).stdout,np.float32)
    return x.astype(float)
def cut(x,at,secs,loud,lead=0.004):
    """From just before the loudest point near `at`, with that point at `loud`, down to nothing after `secs`."""
    i=int((at-.02)*R); i+=int(np.abs(x[i:i+int(.04*R)]).argmax()); a=i-int(lead*R); n=int(secs*R); y=x[a:a+n].copy(); k=int(.002*R)
    y[:k]*=np.linspace(0,1,k); f=int(n*.45); y[-f:]*=np.cos(np.linspace(0,np.pi/2,f))**2
    return y*loud/np.abs(y).max()
z=np.zeros(int((ROUND+BEAT*len(CLOSE))*R))
def put(y,at): i=int(round(at*R)); z[i:i+len(y)]+=y
b=read('b')
put(cut(read('a'),0.413,.2,.8,.03),ON); put(cut(read('d'),4.458,.2,.6,.03),OFF)
rms=lambda y: np.sqrt((y[:int(.03*R)]**2).mean())
for times,shift,loud in((CLOSE,0,.62),(OPEN,LIT,.5)):
    ys=[cut(b,t,.11,loud) for t in times]; mean=np.mean([rms(y) for y in ys])
    for n,y in enumerate(ys): put(np.clip(y*(mean/rms(y))**.7,-.95,.95),ROUND+BEAT*n+shift)
subprocess.run(['ffmpeg','-v','error','-y','-f','f64le','-ar',str(R),'-ac','1','-i','-','-sample_fmt','s16','-c:a','flac','-compression_level','12','-map_metadata','-1','-fflags','+bitexact','-flags:a','+bitexact',out],input=z.tobytes(),check=True)
