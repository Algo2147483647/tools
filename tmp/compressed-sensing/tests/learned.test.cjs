const assert=require('assert').strict;
const CS=require('../core.js');const A=require('../audio-engine.js');
const data=require('../models/model-data.js');const fixture=require('../models/inference-fixture.json');const manifest=require('../models/dataset-manifest.json');
const config={n:256,ratio:.35,algorithm:'fista',iterations:24,lambda:.008};
let count=0;function test(name,fn){fn();count++;console.log('PASS '+name);}
test('training has disjoint source clips and no zero-gradient fake update',()=>{
  const hashes=new Set(),seeds=new Set();for(const split of Object.values(manifest.splits))for(const clip of split){assert.ok(!hashes.has(clip.sha256));assert.ok(!seeds.has(clip.seed));hashes.add(clip.sha256);seeds.add(clip.seed);}
  assert.equal(hashes.size,352);assert.equal(data.report.history.length,25);assert.ok(data.report.history.slice(1).every(r=>r.gradient_norm>0));assert.ok(data.report.weight_change_relative>.01);
});
test('learned and initial Phi have the same row and total energy constraints',()=>{
  for(const phi of [data.model.phi,data.model.initialPhi]){let energy=0;for(const row of phi){const norm=CS.norm(row);assert.ok(Math.abs(norm-data.model.rowNorm)<1e-5);energy+=norm*norm;}assert.ok(Math.abs(energy-256)<1e-3);}
});
test('exported Phi Psi A satisfy measurement identities',()=>{
  for(const matrix of ['learned','initial']){const p=A.matrixSet({...config,matrix});assert.equal(p.phi.length,90);assert.equal(p.psi.length,256);assert.equal(p.A.length,90);const alpha=Array.from({length:256},(_,i)=>Math.sin(i));const y1=CS.mv(p.phi,CS.mv(p.psi,alpha)),y2=CS.mv(p.A,alpha);assert.ok(CS.norm(CS.sub(y1,y2))<1e-10);}
});
test('JavaScript inference matches the PyTorch checkpoint fixture',()=>{
  for(const matrix of ['learned','initial']){const p=A.matrixSet({...config,matrix});fixture.x.forEach((x,i)=>{const coefficients=A.fixedFista(p.A,CS.mv(p.phi,x),p.fixedL,24,.008).alpha;const actual=CS.mv(p.psi,coefficients);const expected=fixture[matrix==='initial'?'random':'learned'][i];assert.ok(CS.norm(CS.sub(actual,expected))/CS.norm(expected)<2e-4);});}
});
test('trained dimensions and decoder settings cannot be silently changed',()=>{
  assert.throws(()=>A.matrixSet({...config,matrix:'learned',n:128}));assert.throws(()=>A.matrixSet({...config,matrix:'learned',iterations:100}));assert.throws(()=>A.matrixSet({...config,matrix:'learned',algorithm:'omp'}));
});
console.log(`\n${count} learned-model tests passed.`);
