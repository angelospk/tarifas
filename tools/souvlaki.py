# The bites into the driver's souvlaki and the rustle of its paper, one file for all: python3 tools/souvlaki.py takes src/cab/souvlaki.mp3
# The takes: bite1-3.mp3 and paper1-2.mp3, made with ElevenLabs (eleven_text_to_sound_v3, 1.5 s): "Close recording of one single bite into a crispy toasted pita wrap: a short soft crunch of
# crusty bread and french fries, then silence. Dry studio recording, no chewing, no voice, no mouth noises, no music" and "... of a hand picking up a sandwich wrapped in greaseproof paper: ...".
# It prints where each one is, for SOUNDS in src/cab/souvlaki.js. Needs numpy and ffmpeg.
import numpy as np, subprocess, sys
R=44100; GAP=.15
CUTS={'bite':[('bite1',.1,.7),('bite2',.17,.6),('bite3',.1,.55)],'paper':[('paper1',.18,1.0),('paper2',.2,1.0)]}   # from, and for how long, in seconds
LOUD={'bite':.08,'paper':.028}
src,out=sys.argv[1:3]
def read(n):
    return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f'{src}/{n}.mp3','-af','highpass=f=140:p=2','-ac','1','-ar',str(R),'-f','f32le','-'],capture_output=True,check=True).stdout,np.float32).astype(float)
parts,at,places=[],0.0,{}
for kind,cuts in CUTS.items():
    for n,a,secs in cuts:
        y=read(n)[int(a*R):int((a+secs)*R)].copy(); k,f=int(.01*R),int(.12*R)
        y[:k]*=np.linspace(0,1,k); y[-f:]*=np.linspace(1,0,f)**2
        h=int(.05*R); e=np.array([np.sqrt((y[i:i+h]**2).mean()) for i in range(0,len(y)-h,h)]); y*=LOUD[kind]/np.sqrt((e[e>e.max()*.25]**2).mean())
        parts+=[y,np.zeros(int(GAP*R))]; places.setdefault(kind,[]).append([round(at,2),round(secs,2)]); at+=secs+GAP
z=np.concatenate(parts); print(places,'peak',round(np.abs(z).max(),2))
subprocess.run(['ffmpeg','-v','error','-y','-f','f64le','-ar',str(R),'-ac','1','-i','-','-c:a','libmp3lame','-b:a','96k','-map_metadata','-1','-fflags','+bitexact',out],input=z.tobytes(),check=True)
