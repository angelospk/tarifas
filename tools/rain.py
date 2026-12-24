# Two loops of rain on the roof of a car, cut so that the end runs into the beginning: python3 tools/rain.py recording.mp3 src/game/rain
# The recording: https://archive.org/details/aporee_70914_82681, by monotone.the.musical, in the public domain.
import numpy as np, subprocess, sys
R=48000; L=14; X=2.0; PAD=0.3; out=sys.argv[2]
def read(at,d): return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-ss',str(at),'-t',str(d),'-i',sys.argv[1],'-af','highpass=f=90,lowpass=f=11000','-ac','2','-ar',str(R),'-f','f32le','-'],capture_output=True,check=True).stdout,dtype=np.float32).reshape(-1,2).astype(float)
for name,at in(('heavy',1352.0),('light',458.5)):
    x=read(at,L+X+.1); n=int(L*R); m=int(X*R); k=np.sin(np.linspace(0,np.pi/2,m))[:,None]
    y=x[:n].copy(); y[:m]=x[:m]*k+x[n:n+m]*k[::-1]
    # drops that stand out by far would be recognised each time round
    e=np.sqrt((y**2).mean()); y=np.tanh(y/(e*4.5))*e*4.5; y*=0.1/np.sqrt((y**2).mean())
    p=int(PAD*R); z=np.concatenate([y[-p:],y,y[:p]]); print(name,'peak',round(np.abs(z).max(),2),'left/right alike',round(np.corrcoef(y[:,0],y[:,1])[0,1],2),'join',np.abs(y[0]-y[-1]).max().round(3))
    subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(R),'-ac','2','-i','-','-c:a','libmp3lame','-b:a','96k','-map_metadata','-1',f'{out}/{name}.mp3'],input=z.astype(np.float32).tobytes(),check=True)
