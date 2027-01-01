import json,subprocess
from pathlib import Path
import numpy as np
root=Path(__file__).resolve().parents[1]
# Estimate the dominant attack within +/-96 ms of each pitched score event.
# Use the actual decoded MP3. All calculations use the same frame-centre reference.
songs=json.loads(subprocess.check_output(['node','-e',"process.stdout.write(JSON.stringify(require('./songs.js').SONGS))"],cwd=root))
for s in songs:
 for layer in ['audioUrl','coreUrl']:
  path=root/s[layer]
  data=subprocess.check_output(['ffmpeg','-v','error','-i',str(path),'-ar','16000','-ac','1','-f','f32le','-'])
  x=np.frombuffer(data,dtype=np.float32)
  errors=[]
  for e in s['score']:
   i=round(e['time']*16)
   left=x[i-96*16:i+96*16]
   f=np.lib.stride_tricks.sliding_window_view(left,256)[::16]
   spectrum=np.abs(np.fft.rfft(f*np.hanning(256)))
   flux=np.maximum(0,spectrum[7:]-spectrum[:-7]).sum(1)
   location=flux.argmax()+8+3.5-96
   errors.append(location)
  errors=np.array(errors)
  p50,p95,worst=np.percentile(abs(errors),[50,95,100])
  print(f'{path.name} - {len(errors)} onsets - absolute error median {p50:.1f}, p95 {p95:.1f}, max {worst:.1f} ms')
  if worst>20 or abs(len(x)/16-s['durationMs'])>1:
   raise SystemExit(f'Check score placement or duration of {path.name}')
