import { afterEach, expect, it, vi } from 'vitest';
import { packGeometry } from '../src/geometryCodec';
import type { TerritoryResponse } from '../src/territoryProtocol';
class FakeWorker {
 static instances: FakeWorker[]=[];
 messages: any[]=[];
 onmessage?: (e:{data:TerritoryResponse})=>void;
 onerror?: ()=>void;
 onmessageerror?: ()=>void;
 terminated=false;
 constructor(){FakeWorker.instances.push(this);}
 postMessage(message:unknown){this.messages.push(message);}
 terminate(){this.terminated=true;}
 finish(index=0){const r=this.messages[index];this.onmessage?.({data:{id:r.id,level:r.level,asset:{url:r.url,hash:'test',hasCoast:true},packed:packGeometry({type:'MultiPolygon',coordinates:[[[[0,0],[1,0],[0,1],[0,0]]]]}),computeMs:1}});}
}
async function setup(){vi.resetModules();FakeWorker.instances=[];vi.stubGlobal('Worker',FakeWorker);return import('../src/territoryClient');}
afterEach(()=>vi.unstubAllGlobals());
it('waits for worker results and only exposes already prepared levels',async()=>{
 const client=await setup();const load=client.loadTerritoryAsset('https://test/a',new AbortController().signal);
 const worker=FakeWorker.instances[0];expect(client.peekTerritoryGeometry('https://test/a','10km')).toBeUndefined();
 worker.finish();const asset=await load;
 expect(asset.geometry.coordinates).toHaveLength(1);
 expect(()=>asset.geometryAt('1km')).toThrow('has not been prepared');
 await client.ensureTerritoryGeometry('https://test/a','10km',new AbortController().signal);
 expect(worker.messages).toHaveLength(1);
});
it('cancels worker jobs and ignores late replies',async()=>{
 const client=await setup();const abort=new AbortController();const promise=client.ensureTerritoryGeometry('https://test/a','1km',abort.signal);
 const check=expect(promise).rejects.toMatchObject({name:'AbortError'});
 const worker=FakeWorker.instances[0];abort.abort();await check;
 expect(worker.messages[1]).toMatchObject({type:'cancel',id:worker.messages[0].id});
 worker.finish();expect(client.peekTerritoryGeometry('https://test/a','1km')).toBeUndefined();
});
it('rejects outstanding work when the worker crashes and can restart',async()=>{
 const client=await setup();const promise=client.ensureTerritoryGeometry('https://test/a','1km',new AbortController().signal);
 const check=expect(promise).rejects.toThrow('worker failed');FakeWorker.instances[0].onerror?.();await check;
 const next=client.ensureTerritoryGeometry('https://test/a','1km',new AbortController().signal);
 expect(FakeWorker.instances).toHaveLength(2);FakeWorker.instances[1].finish();await next;
});
it('prepares the latest displayed level if it changes during loading',async()=>{
 const client=await setup();const promise=client.loadTerritoryAsset('https://test/a',new AbortController().signal);
 const worker=FakeWorker.instances[0];client.setDisplayedTerritoryLevel('1km');worker.finish();
 await vi.waitFor(()=>expect(worker.messages).toHaveLength(2));
 expect(worker.messages[1].level).toBe('1km');worker.finish(1);
 const result=await promise;expect(result.geometryAt('1km')).toBe(result.geometry);
});
