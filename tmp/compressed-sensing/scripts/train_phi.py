"""Learn Phi by differentiating through fixed DCT/FISTA; clip-disjoint synthetic splits."""
import os
os.environ.setdefault('CUBLAS_WORKSPACE_CONFIG', ':4096:8')
import argparse
import hashlib
import json
import math
import time
import wave
from pathlib import Path
import numpy as np
import torch

ROOT = Path(__file__).resolve().parents[1]
KINDS = ['harmonic', 'pluck', 'chirp', 'transient']
N, M, STEPS, LAMBDA = 256, 90, 24, 0.008

def synth(seed, kind, length=8000):
    rng = np.random.default_rng(seed)
    t = np.arange(length) / 8000
    x = np.zeros(length)
    if kind == 'harmonic':
        for _ in range(int(rng.integers(1, 5))):
            f = rng.uniform(100, 1500)
            x += rng.uniform(.2, 1) * np.sin(2*np.pi*f*t+rng.uniform(0, 2*np.pi))
        x *= .65 + .35 * np.sin(np.pi*t)**2
    elif kind == 'pluck':
        for onset in [0, .25, .5, .75]:
            u = np.maximum(0, t-onset)
            f = rng.uniform(100, 600)
            for h in range(1, 7):
                x += (t>=onset) * np.minimum(1, u/.004) * np.sin(2*np.pi*f*h*u) * np.exp(-u*(4+h)) / h**1.4
    elif kind == 'chirp':
        f0, f1 = rng.uniform(100, 700), rng.uniform(800, 2900)
        x = np.sin(2*np.pi*(f0*t+.5*(f1-f0)*t*t))
        x += .2*np.sin(2*np.pi*rng.uniform(200, 1000)*t)
    else:
        for onset in [0, .2, .4, .6, .8]:
            u = np.maximum(0, t-onset)
            envelope = (t>=onset)*np.exp(-rng.uniform(12,25)*u)
            x += envelope * (np.sin(2*np.pi*rng.uniform(60,200)*u) + .25*rng.normal(size=length))
    x *= np.minimum(1, t/.008) * np.minimum(1, (length/8000-t)/.012)
    return (x/max(np.max(np.abs(x)),1e-12)*.7).astype(np.float32)

def dataset(name, count, first_seed):
    window = np.sin(np.pi*(np.arange(N)+.5)/N)
    frames, clips, manifest = [], [], []
    for i in range(count):
        seed, kind = first_seed+i, KINDS[i % len(KINDS)]
        signal = synth(seed,kind)
        rng = np.random.default_rng(seed+9000000)
        starts = rng.choice(np.arange(0,len(signal)-N+1,N//2),8,replace=False)
        for start in starts:
            frame = signal[start:start+N] * window
            frame *= .12/max(np.sqrt(np.mean(frame**2)),1e-8)
            frames.append(frame.astype(np.float32))
        clips.append(signal)
        manifest.append({'id':f'{name}-{i:04d}', 'seed':seed,'kind':kind,'frame_starts':starts.tolist(),'sha256':hashlib.sha256(signal.tobytes()).hexdigest()})
    return np.stack(frames), clips, manifest

def decoder(x, phi, psi, steps=STEPS, noise=None):
    a = phi @ psi
    y = x @ phi.T
    if noise is not None:
        y = y + noise
    correlation = y @ a
    threshold = LAMBDA * correlation.abs().amax(dim=1,keepdim=True)
    # Exact spectral norm at this iterate. Step-size selection is not trainable.
    with torch.no_grad():
        lipschitz = torch.linalg.matrix_norm(phi,ord=2).square()*1.05
    alpha = torch.zeros_like(x)
    z, momentum = alpha, 1.
    for _ in range(steps):
        candidate = z + (y-z@a.T)@a/lipschitz
        new = candidate.sign()*torch.relu(candidate.abs()-threshold/lipschitz)
        next_momentum = (1+math.sqrt(1+4*momentum**2))/2
        z = new+(momentum-1)/next_momentum*(new-alpha)
        alpha,momentum = new,next_momentum
    return alpha @ psi.T

def nmse(x, recovered):
    return ((x-recovered).square().sum(dim=1)/x.square().sum(dim=1).clamp_min(1e-12)).mean()

@torch.no_grad()
def evaluate(frames,phi,psi):
    return float(nmse(frames,decoder(frames,phi,psi)).item())

def write_json(path,data):
    temp=path.with_suffix(path.suffix+'.tmp');temp.write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf-8');temp.replace(path)

def save_wav(path,signal):
    peak=max(1,float(np.max(np.abs(signal))))
    with wave.open(str(path),'wb') as stream:
        stream.setnchannels(1);stream.setsampwidth(2);stream.setframerate(8000);stream.writeframes(np.round(np.clip(signal/peak,-1,1)*32767).astype('<i2').tobytes())

@torch.no_grad()
def reconstruct_clip(signal,phi,psi,device):
    hop=N//2;window=np.sin(np.pi*(np.arange(N)+.5)/N)
    starts=list(range(-hop,len(signal),hop));frames=[]
    for start in starts:
        x=np.zeros(N,dtype=np.float32);lo=max(0,start);hi=min(len(signal),start+N);x[lo-start:hi-start]=signal[lo:hi];frames.append(x*window)
    recovered=decoder(torch.tensor(np.array(frames),dtype=torch.float32,device=device),phi,psi).cpu().numpy()
    out=np.zeros(len(signal));weights=np.zeros(len(signal))
    for start,x in zip(starts,recovered):
        lo=max(0,start);hi=min(len(signal),start+N);part=slice(lo-start,hi-start);out[lo:hi]+=x[part]*window[part];weights[lo:hi]+=window[part]**2
    return out/weights

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--epochs',type=int,default=24);parser.add_argument('--device',default='cuda' if torch.cuda.is_available() else 'cpu');args=parser.parse_args()
    if not 1<=args.epochs<=200: raise ValueError('epochs must be 1..200')
    torch.set_num_threads(4);torch.manual_seed(20261122);np.random.seed(20261122)
    torch.use_deterministic_algorithms(True)
    device=torch.device(args.device);started=time.time();out=ROOT/'models';out.mkdir(exist_ok=True)
    train,_,train_meta=dataset('train',240,10000)
    validation,_,val_meta=dataset('validation',48,20000)
    test,test_clips,test_meta=dataset('test',64,30000)
    manifest={'sample_rate':8000,'samples_per_clip':8000,'frames_per_clip':8,'splits':{'train':train_meta,'validation':val_meta,'test':test_meta},'note':'Splits are disjoint by source clip and seed, before frame extraction. Test is used only after checkpoint selection.'}
    write_json(out/'dataset-manifest.json',manifest)
    np.savez_compressed(out/'dataset.npz',train=train,validation=validation,test=test)
    train=torch.tensor(train,device=device);validation=torch.tensor(validation,device=device);test=torch.tensor(test,device=device)
    t=torch.arange(N,device=device)[:,None];k=torch.arange(N,device=device)[None,:]
    psi=torch.cos(math.pi*(t+.5)*k/N)*math.sqrt(2/N);psi[:,0]=1/math.sqrt(N)
    initial=torch.randn(M,N,device=device)
    initial=initial/initial.norm(dim=1,keepdim=True)*math.sqrt(N/M)
    phi=torch.nn.Parameter(initial.clone());optimizer=torch.optim.Adam([phi],lr=.002)
    best=initial.clone();best_epoch=0;best_val=evaluate(validation,initial,psi)
    history=[{'epoch':0,'train_nmse':evaluate(train,initial,psi),'validation_nmse':best_val}]
    print(json.dumps({'device':str(device),'gpu':torch.cuda.get_device_name() if device.type=='cuda' else None,'train_frames':len(train),'validation_frames':len(validation),'test_frames':len(test),'initial_validation_nmse':best_val}),flush=True)
    for epoch in range(1,args.epochs+1):
        order=torch.randperm(len(train),device=device);losses=[];gradient_norms=[]
        for batch in order.split(128):
            x=train[batch];optimizer.zero_grad(set_to_none=True)
            loss=nmse(x,decoder(x,phi,psi));loss.backward()
            gradient_norms.append(float(phi.grad.norm().item()));torch.nn.utils.clip_grad_norm_([phi],2.)
            optimizer.step()
            with torch.no_grad():phi.mul_(math.sqrt(N/M)/phi.norm(dim=1,keepdim=True))
            losses.append(float(loss.item()))
        value=evaluate(validation,phi,psi)
        if value<best_val:best_val=value;best=phi.detach().clone();best_epoch=epoch
        row={'epoch':epoch,'train_nmse':evaluate(train,phi,psi),'validation_nmse':value,'mean_batch_loss':float(np.mean(losses)),'gradient_norm':float(np.mean(gradient_norms)),'elapsed_seconds':time.time()-started}
        history.append(row);write_json(out/'training-progress.json',{'status':'training','epochs':args.epochs,'history':history});print(json.dumps(row),flush=True)
    # All evaluation is after selecting the checkpoint on validation only.
    test_metrics={'random':evaluate(test,initial,psi),'learned':evaluate(test,best,psi)}
    by_kind={}
    for index,kind in enumerate(KINDS):
        mask=torch.tensor([i//8%4==index for i in range(len(test))],device=device)
        by_kind[kind]={'random_nmse':evaluate(test[mask],initial,psi),'learned_nmse':evaluate(test[mask],best,psi)}
    noisy={}
    # Same additive noise energy independent of Phi, identical realization per method.
    for snr in [20,30]:
        noise=torch.randn(len(test),M,device=device);reference=(test@initial.T).norm(dim=1,keepdim=True)
        noise=noise/noise.norm(dim=1,keepdim=True)*reference*10**(-snr/20)
        noisy[str(snr)]={name:float(nmse(test,decoder(test,p,psi,noise=noise)).item()) for name,p in [('random',initial),('learned',best)]}
    audio_dir=out/'test-audio';audio_dir.mkdir(exist_ok=True)
    audio_scores=[]
    for index,kind in enumerate(KINDS):
        signal=test_clips[index];save_wav(audio_dir/(kind+'-original.wav'),signal)
        entry={'kind':kind,'clip_id':test_meta[index]['id']}
        for name,p in [('random',initial),('learned',best)]:
            reconstructed=reconstruct_clip(signal,p,psi,device);save_wav(audio_dir/(kind+'-'+name+'.wav'),reconstructed)
            entry[name+'_snr']=float(10*np.log10(np.sum(signal.astype(float)**2)/max(np.sum((signal-reconstructed)**2),1e-30)))
        audio_scores.append(entry)
    # Export a numerical fixture to check JavaScript inference against PyTorch.
    fixture_x=test[:3];fixture={'x':fixture_x.cpu().tolist(),'random':decoder(fixture_x,initial,psi).cpu().tolist(),'learned':decoder(fixture_x,best,psi).cpu().tolist()}
    write_json(out/'inference-fixture.json',fixture)
    model={'version':1,'n':N,'m':M,'steps':STEPS,'lambda':LAMBDA,'basis':'orthonormal DCT-II synthesis','sampleRate':8000,'rowNorm':math.sqrt(N/M),'initialPhi':initial.cpu().tolist(),'phi':best.cpu().tolist(),'lipschitz':float((torch.linalg.matrix_norm(best,ord=2)**2*1.05).item()),'initialLipschitz':float((torch.linalg.matrix_norm(initial,ord=2)**2*1.05).item())}
    write_json(out/'learned-phi.json',model)
    report={'method':'Phi-only gradient training through 24 fixed FISTA iterations; Psi, threshold ratio and decoder are not learned','objective':'mean per-frame normalized squared reconstruction error','constraint':'Every Phi row has norm sqrt(N/M); total squared Frobenius norm N for random and learned','seed':20261122,'device':str(device),'torch':torch.__version__,'epochs':args.epochs,'best_epoch':best_epoch,'split_counts':{'train_clips':240,'validation_clips':48,'test_clips':64,'train_frames':len(train),'validation_frames':len(validation),'test_frames':len(test)},'history':history,'test_nmse':test_metrics,'test_by_kind':by_kind,'noise_tests_nmse':noisy,'noise_protocol':'Identical additive noise per method, scaled from initial random measurements. No noise was used during training.','test_audio':audio_scores,'weight_change_relative':float(((best-initial).norm()/initial.norm()).item()),'row_norm_max_error':float((best.norm(dim=1)-math.sqrt(N/M)).abs().max().item()),'elapsed_seconds':time.time()-started,'limitations':['Synthetic signals only; no real speech/music generalization claim','Single training seed and one random initial matrix baseline','Fixed N=256 M=90; other dimensions require retraining','FISTA decoder fixed at 24 iterations; do not attribute any decoder change to Phi']}
    write_json(out/'training-report.json',report)
    combined={'model':model,'report':report}
    (out/'model-data.js').write_text('(function(r){const data='+json.dumps(combined,ensure_ascii=False,separators=(',',':'))+';if(typeof module!=="undefined"&&module.exports)module.exports=data;else r.CSLearned=data;})(typeof self!=="undefined"?self:globalThis);\n',encoding='utf-8')
    torch.save({'phi':best.cpu(),'initial_phi':initial.cpu(),'report':report},out/'checkpoint.pt')
    write_json(out/'training-progress.json',{'status':'complete','epochs':args.epochs,'history':history})
    print(json.dumps({'test_nmse':test_metrics,'best_epoch':best_epoch,'seconds':time.time()-started}),flush=True)

if __name__=='__main__':main()
