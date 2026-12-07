(function(root) {
  'use strict';
  const CS = typeof module !== 'undefined' && module.exports ? require('./core.js') : root.CS;
  const sampleRate = 8000;
  const samples = [
    { id: 'chords', name: '玻璃和弦', subtitle: '纯音 → 三和弦 → 和弦变化', description: '少量频率组成的声音，适合观察频域稀疏性。', difficulty: '稀疏 · 入门', color: '#83e5c0' },
    { id: 'pluck', name: '拨弦小调', subtitle: '泛音 · 衰减 · 连续音符', description: '合成拨弦旋律，泛音和起音使重建更有挑战。', difficulty: '近似稀疏 · 进阶', color: '#b6a0ff' },
    { id: 'transients', name: '频率穿越', subtitle: '线性扫频 → 鼓点 → 噪声', description: '频率变化与宽带瞬态，展示稀疏模型的局限。', difficulty: '宽带 · 挑战', color: '#f7b16c' }
  ];
  function generate(id, rate = sampleRate) {
    if (!samples.some(s => s.id === id)) throw new Error('未知音频样本');
    const length = rate * 3, out = new Float32Array(length), rng = CS.random(20261122);
    const notes = [220, 261.625565, 329.627557, 293.664768, 246.941651, 329.627557, 391.995436, 293.664768];
    for (let i = 0; i < length; i++) {
      const t = i / rate; let value = 0;
      if (id === 'chords') {
        const group = Math.floor(t), local = t - group;
        const frequencies = group === 0 ? [250] : group === 1 ? [250, 312.5, 375] : [218.75, 281.25, 343.75];
        const envelope = Math.min(1, local / .03, (1 - local) / .06);
        value = envelope * frequencies.reduce((s, f) => s + Math.sin(2 * Math.PI * f * t), 0) / frequencies.length;
      } else if (id === 'pluck') {
        for (let note = 0; note < notes.length; note++) {
          const u = t - note * .375; if (u < 0 || u > .9) continue;
          for (let harmonic = 1; harmonic <= 6; harmonic++) value += .42 / harmonic ** 1.4 * Math.sin(2 * Math.PI * notes[note] * harmonic * u) * Math.exp(-u * (4 + harmonic * 1.2)) * Math.min(1, u / .004);
        }
      } else if (t < 1.5) {
        value = .55 * Math.sin(2 * Math.PI * (180 * t + .5 * 1900 * t * t)) * Math.min(1, t / .03, (1.5 - t) / .04);
      } else {
        const u = (t - 1.5) % .25;
        value = .6 * Math.sin(2 * Math.PI * (75 * u + 8 * (1 - Math.exp(-25 * u)))) * Math.exp(-25 * u) + .25 * (2 * rng() - 1) * Math.exp(-40 * u);
        if (t > 2.5) value += .12 * (2 * rng() - 1);
      }
      out[i] = value * Math.min(1, t / .01, (3 - t) / .02);
    }
    let peak = 0; for (const v of out) peak = Math.max(peak, Math.abs(v));
    for (let i = 0; i < out.length; i++) out[i] *= .72 / Math.max(peak, 1e-12);
    return out;
  }
  function wav(signal, rate = sampleRate, gain = 1) {
    const buffer = new ArrayBuffer(44 + signal.length * 2), view = new DataView(buffer);
    const str = (offset, text) => { for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i)); };
    str(0, 'RIFF'); view.setUint32(4, 36 + signal.length * 2, true); str(8, 'WAVE'); str(12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true); view.setUint32(24, rate, true); view.setUint32(28, rate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true); str(36, 'data'); view.setUint32(40, signal.length * 2, true);
    for (let i = 0; i < signal.length; i++) { const v = Math.max(-1, Math.min(1, signal[i] * gain)); view.setInt16(44 + i * 2, Math.round(v * (v < 0 ? 32768 : 32767)), true); }
    return buffer;
  }
  function validate(input) {
    const c = { n: 256, ratio: .35, k: 24, algorithm: 'omp', matrix: 'gaussian', iterations: 100, lambda: .008, seed: 42, noise: false, snr: 30, ...input };
    if (![128, 256, 512].includes(c.n) || !Number.isFinite(c.ratio) || c.ratio < .1 || c.ratio > 1 || !['omp', 'ista', 'fista'].includes(c.algorithm)) throw new Error('无效音频实验配置');
    const trained = ['learned','initial'].includes(c.matrix);
    CS.validate({ ...c, matrix:trained?'gaussian':c.matrix, n: c.n, m: Math.round(c.n * c.ratio), basis: 'dct' });
    if(trained && (c.n!==256 || Math.round(c.n*c.ratio)!==90 || c.algorithm!=='fista' || c.iterations!==24 || Math.abs(c.lambda-.008)>1e-10)) throw new Error('训练模型固定使用 N=256、M=90、24 步 FISTA、λ 比例 0.008');
    return c;
  }
  const windowValues = n => Array.from({length:n}, (_,i) => Math.sin(Math.PI * (i + .5) / n));
  function learnedData(){return typeof module!=='undefined'&&module.exports?require('./models/model-data.js'):root.CSLearned;}
  function fixedFista(A,y,L,steps,ratio){
    const correlation=CS.mtv(A,y),lambda=ratio*Math.max(...correlation.map(Math.abs));
    let alpha=Array(A[0].length).fill(0),z=alpha.slice(),t=1;
    for(let iter=0;iter<steps;iter++){
      const residual=CS.sub(y,CS.mv(A,z)),gradient=CS.mtv(A,residual);
      const next=z.map((v,i)=>{const value=v+gradient[i]/L;return Math.sign(value)*Math.max(0,Math.abs(value)-lambda/L);});
      const tn=(1+Math.sqrt(1+4*t*t))/2;z=next.map((v,i)=>v+(t-1)/tn*(v-alpha[i]));alpha=next;t=tn;
    }
    return {alpha,iterations:steps};
  }
  function matrixSet(input){
    const c=validate(input),trained=['learned','initial'].includes(c.matrix);
    const p=CS.createProblem({...c,m:Math.round(c.n*c.ratio),matrix:trained?'gaussian':c.matrix,basis:'dct',noise:false,tolerance:1e-5});
    if(trained){const data=learnedData();if(!data?.model)throw new Error('训练模型尚未生成');p.phi=(c.matrix==='learned'?data.model.phi:data.model.initialPhi).map(row=>row.slice());p.A=p.phi.map(row=>CS.mtv(p.psi,row));p.fixedL=c.matrix==='learned'?data.model.lipschitz:data.model.initialLipschitz;}
    return p;
  }
  function metrics(original, reconstructed) {
    let power = 0, error = 0, peak = 0, clipped = 0;
    for (let i = 0; i < original.length; i++) { power += original[i] ** 2; error += (original[i] - reconstructed[i]) ** 2; peak = Math.max(peak, Math.abs(reconstructed[i])); if (Math.abs(reconstructed[i]) > 1) clipped++; }
    return { relativeError: Math.sqrt(error / Math.max(power, 1e-30)), snr: error < 1e-25 ? null : 10 * Math.log10(Math.max(power, 1e-30) / error), rmse: Math.sqrt(error / original.length), peak, clipped };
  }
  async function reconstruct(signal, input, onProgress = () => {}, cancelled = () => false) {
    const c = validate(input);
    if (!signal || signal.length < 16 || signal.length > sampleRate * 6 || Array.from(signal).some(v => !Number.isFinite(v) || Math.abs(v) > 1)) throw new Error('音频需为 16–48000 个幅值在 ±1 内的有效采样点');
    const startTime = performance.now(), n = c.n, hop = n / 2, m = Math.round(n * c.ratio), window = windowValues(n);
    const p = matrixSet(c);
    let v = Array.from({length:n}, (_,i) => Math.sin(i + 1));
    for (let i = 0; i < 20; i++) { const w = CS.mtv(p.A, CS.mv(p.A,v)), l = CS.norm(w); v = w.map(z => z / Math.max(l, 1e-12)); }
    const lipschitz = Math.max(1e-8, CS.dot(v, CS.mtv(p.A, CS.mv(p.A,v))) * 1.05);
    const out = new Float64Array(signal.length), weights = new Float64Array(signal.length), frameStats = [];
    const rng = CS.random((c.seed ^ 1234567) >>> 0); let detail = null, detailEnergy = -1;
    const totalFrames = Math.ceil(signal.length / hop) + 1;
    let frame = 0;
    for (let start = -hop; start < signal.length; start += hop) {
      if (cancelled()) throw new Error('已取消');
      const x = Array.from({length:n}, (_,i) => (signal[start + i] || 0) * window[i]);
      const alpha = CS.mtv(p.psi,x), clean = CS.mv(p.phi,x), y = clean.slice();
      if (c.noise && CS.norm(clean) > 1e-12) {
        const noise = y.map(() => Math.sqrt(-2 * Math.log(Math.max(rng(),1e-12))) * Math.cos(2 * Math.PI * rng()));
        const scale = CS.norm(clean) * 10 ** (-c.snr/20) / CS.norm(noise);
        for (let i=0;i<m;i++) y[i] += noise[i] * scale;
      }
      const energy = CS.dot(x,x);
      const result = energy < 1e-20 ? {alpha:Array(n).fill(0),iterations:0} : p.fixedL ? fixedFista(p.A,y,p.fixedL,c.iterations,c.lambda) : CS.recover({...p,config:{...p.config,noise:c.noise},x,alpha,y}, c.algorithm, {history:false,coefficientsOnly:true,lipschitz});
      const recovered = CS.mv(p.psi,result.alpha);
      for (let i=0;i<n;i++) { const at=start+i; if(at>=0 && at<signal.length) {out[at]+=recovered[i]*window[i];weights[at]+=window[i]**2;} }
      const stat = { time: Math.max(0,(start+hop)/sampleRate), ...metrics(x,recovered), iterations:result.iterations };
      frameStats.push(stat);
      if (energy > detailEnergy) {detailEnergy=energy;detail={start,original:x,reconstructed:recovered,alpha,recoveredAlpha:result.alpha,measurements:y};}
      onProgress(++frame,totalFrames);
      if (frame % 3 === 0) await new Promise(resolve => setTimeout(resolve,0));
    }
    for(let i=0;i<out.length;i++) out[i]/=Math.max(weights[i],1e-15);
    const residual = Float32Array.from(out,(v,i)=>signal[i]-v), reconstructed=Float32Array.from(out);
    let peak = 1; for(let i=0;i<signal.length;i++) peak=Math.max(peak,Math.abs(signal[i]),Math.abs(reconstructed[i]),Math.abs(residual[i]));
    return { config:c, matrices:{phi:p.phi,psi:p.psi,A:p.A}, reconstructed, residual, ...metrics(signal,reconstructed), frameStats, detail, frameCount:frame, m, measurementCount:frame*m, measurementRatio:frame*m/signal.length, playbackGain:1/peak, elapsedMs:performance.now()-startTime };
  }
  // Radix-2 FFT for STFT visualisation; returned bins are linear magnitudes.
  function spectrum(signal, start=0, size=256) {
    const re=new Float64Array(size), im=new Float64Array(size);
    for(let i=0;i<size;i++) re[i]=(signal[start+i]||0)*(.5-.5*Math.cos(2*Math.PI*i/size));
    for(let i=1,j=0;i<size;i++){let bit=size>>1;for(;j&bit;bit>>=1)j^=bit;j^=bit;if(i<j)[re[i],re[j]]=[re[j],re[i]];}
    for(let len=2;len<=size;len*=2)for(let base=0;base<size;base+=len)for(let j=0;j<len/2;j++){
      const angle=-2*Math.PI*j/len,cos=Math.cos(angle),sin=Math.sin(angle),a=base+j,b=a+len/2,tr=re[b]*cos-im[b]*sin,ti=re[b]*sin+im[b]*cos;
      re[b]=re[a]-tr;im[b]=im[a]-ti;re[a]+=tr;im[a]+=ti;
    }
    return Array.from({length:size/2+1},(_,i)=>2*Math.hypot(re[i],im[i])/size);
  }
  const api={samples,sampleRate,generate,wav,validate,windowValues,metrics,reconstruct,spectrum,learnedData,matrixSet,fixedFista};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AudioLab=api;
})(typeof self!=='undefined'?self:globalThis);
