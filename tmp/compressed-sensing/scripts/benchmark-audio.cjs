const fs=require('fs');const path=require('path');const A=require('../audio-engine.js');
(async()=>{
  const directory=path.join(__dirname,'..','samples','reconstructed');fs.mkdirSync(directory,{recursive:true});const results=[];
  for(const sample of A.samples){const original=A.generate(sample.id),r=await A.reconstruct(original,{});fs.writeFileSync(path.join(directory,sample.id+'.wav'),Buffer.from(A.wav(r.reconstructed,8000,r.playbackGain)));fs.writeFileSync(path.join(directory,sample.id+'-error.wav'),Buffer.from(A.wav(r.residual,8000,r.playbackGain)));const summary={id:sample.id,name:sample.name,config:r.config,snr:r.snr,relativeError:r.relativeError,frameCount:r.frameCount,measurementCount:r.measurementCount,measurementRatio:r.measurementRatio,elapsedMs:r.elapsedMs,playbackGain:r.playbackGain};results.push(summary);console.log(`${sample.name}: SNR ${r.snr.toFixed(2)} dB, relative error ${(r.relativeError*100).toFixed(3)}%, ${r.elapsedMs.toFixed(0)} ms`);}
  fs.writeFileSync(path.join(directory,'benchmark.json'),JSON.stringify(results,null,2));
})().catch(error=>{console.error(error);process.exitCode=1;});
