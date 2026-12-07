importScripts('core.js','models/model-data.js','audio-engine.js');
self.onmessage=async({data})=>{
  try { const result=await AudioLab.reconstruct(data.signal,data.config,(done,total)=>self.postMessage({type:'progress',done,total})); self.postMessage({type:'result',result},[result.reconstructed.buffer,result.residual.buffer]); }
  catch(error){ self.postMessage({type:'error',message:error.message}); }
};
