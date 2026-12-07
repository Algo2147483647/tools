const assert=require('assert').strict;
const A=require('../audio-engine.js');
const CS=require('../core.js');
const fs=require('fs');
const path=require('path');
let count=0;
async function test(name,fn){await fn();count++;console.log('PASS '+name);}
(async()=>{
  await test('generated audio is deterministic, bounded, distinct and matches distributed WAV files',()=>{
    const signals=[];
    for(const sample of A.samples){const x=A.generate(sample.id);assert.equal(x.length,24000);assert.deepEqual(x,A.generate(sample.id));assert.ok(x.every(Number.isFinite));assert.ok(Math.max(...x.map(Math.abs))<=.721);assert.ok(CS.norm(Array.from(x))>1);const bytes=Buffer.from(A.wav(x));assert.deepEqual(bytes,fs.readFileSync(path.join(__dirname,'../samples',sample.id+'.wav')));signals.push(x);}
    assert.notDeepEqual(signals[0],signals[1]);assert.notDeepEqual(signals[1],signals[2]);
  });
  await test('WAV header and sample values are valid mono PCM16',()=>{
    const view=new DataView(A.wav(Float32Array.of(-1,0,1),8000));assert.equal(view.byteLength,50);assert.equal(view.getUint32(24,true),8000);assert.equal(view.getUint16(22,true),1);assert.equal(view.getInt16(44,true),-32768);assert.equal(view.getInt16(48,true),32767);
  });
  await test('FFT places a 1 kHz tone at the correct bin',()=>{
    const x=Float32Array.from({length:256},(_,i)=>Math.sin(2*Math.PI*1000*i/8000));const bins=A.spectrum(x);assert.equal(bins.indexOf(Math.max(...bins)),32);assert.ok(Math.abs(bins[32]-.5)<1e-6);
  });
  await test('full sampling plus zero regularization reconstructs arbitrary signal including edges',async()=>{
    const rng=CS.random(123),x=Float32Array.from({length:913},()=>rng()-.5);
    const r=await A.reconstruct(x,{n:128,ratio:1,algorithm:'fista',matrix:'sampling',lambda:0,iterations:100});
    assert.ok(r.relativeError<1e-5,r.relativeError);assert.equal(r.reconstructed.length,x.length);assert.ok(Math.abs(r.reconstructed[0]-x[0])<1e-5);assert.ok(Math.abs(r.reconstructed.at(-1)-x.at(-1))<1e-5);assert.equal(r.measurementCount,r.frameCount*r.m);assert.ok(r.measurementRatio>1);
  });
  await test('silence remains silence under all solvers even with noise enabled',async()=>{
    for(const algorithm of ['omp','ista','fista']){const r=await A.reconstruct(new Float32Array(311),{n:128,algorithm,noise:true});assert.ok(r.reconstructed.every(v=>v===0));assert.equal(r.relativeError,0);assert.equal(r.playbackGain,1);}
  });
  await test('compressed chord sample achieves useful recovery and exact measurement accounting',async()=>{
    const x=A.generate('chords'),progress=[];const r=await A.reconstruct(x,{},(done,total)=>progress.push([done,total]));
    assert.ok(r.snr>35,r.snr);assert.equal(r.frameCount,189);assert.equal(r.m,90);assert.equal(r.measurementCount,17010);assert.equal(r.measurementRatio,.70875);assert.deepEqual(progress.at(-1),[189,189]);
    for(let i=0;i<x.length;i+=113)assert.ok(Math.abs(x[i]-r.reconstructed[i]-r.residual[i])<1e-6);
  });
  await test('noisy reconstruction is reproducible and cancellation exits',async()=>{
    const x=A.generate('pluck').slice(0,512),c={n:128,noise:true,snr:20,algorithm:'fista',iterations:30};const a=await A.reconstruct(x,c),b=await A.reconstruct(x,c);assert.deepEqual(a.reconstructed,b.reconstructed);await assert.rejects(()=>A.reconstruct(x,c,()=>{},()=>true),/已取消/);
  });
  await test('invalid audio and configuration are rejected',async()=>{
    for(const x of [new Float32Array(1),Float32Array.of(...Array(20).fill(NaN)),new Float32Array(48001)])await assert.rejects(()=>A.reconstruct(x,{}));
    for(const c of [{n:12},{ratio:0},{ratio:NaN},{algorithm:'fake'}])assert.throws(()=>A.validate(c));
  });
  console.log(`\n${count} audio tests passed.`);
})().catch(error=>{console.error(error);process.exitCode=1;});
