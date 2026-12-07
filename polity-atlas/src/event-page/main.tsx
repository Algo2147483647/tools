import {useEffect,useMemo,useState,type CSSProperties} from 'react';
import {createRoot} from 'react-dom/client';
import {loadPage,selectPolity,parseTime,type Catalog,type PolitySummary} from './protocol';
import type {Drawing,TextMetric} from './layout';
import Graph,{dateLabel} from './Graph';
import SettingsPanel from './SettingsPanel';
import {sanitizeSettings,type Settings} from './settings';
import './page.css';
function stored(id:string){try{return JSON.parse(localStorage.getItem(`polity-timeline:${id}`)??'{}');}catch{return {};}}
function App(){
  const id=new URLSearchParams(location.search).get('polity')??'';
  const [catalog,setCatalog]=useState<Catalog>(),[polities,setPolities]=useState<PolitySummary[]>([]),[drawing,setDrawing]=useState<Drawing>();
  const [error,setError]=useState(''),[selected,setSelected]=useState(''),[detail,setDetail]=useState(''),[retry,setRetry]=useState(0),[busy,setBusy]=useState(false);
  const [settings,setSettings]=useState<Settings>(()=>sanitizeSettings(stored(id).settings)),[pins,setPins]=useState<Record<string,number>>(()=>{const v=stored(id).pins;return v&&typeof v==='object'?Object.fromEntries(Object.entries(v).filter(([,x])=>typeof x==='number'&&Number.isFinite(x)&&x>=180).map(([k,v])=>[k,Number(v)])):{};});
  const [panel,setPanel]=useState(false),[locate,setLocate]=useState<{id:string;serial:number}|null>(null);
  const [from,setFrom]=useState(''),[to,setTo]=useState(''),[range,setRange]=useState<{start:number;end:number}|null>(null),[rangeError,setRangeError]=useState('');
  useEffect(()=>{const abort=new AbortController();setError('');setDrawing(undefined);if(!id){setError('Missing polity ID.');return;}
    loadPage(abort.signal).then(({catalog,polities})=>{if(!polities.some(p=>p.id===id))throw new Error(`Unknown polity: ${id}`);setPolities(polities);setCatalog(selectPolity(catalog,id));}).catch(e=>{if(!abort.signal.aborted)setError(String(e.message??e));});return()=>abort.abort();
  },[id,retry]);
  useEffect(()=>{try{localStorage.setItem(`polity-timeline:${id}`,JSON.stringify({settings,pins}));}catch{}},[id,settings,pins]);
  const visible=useMemo(()=>{if(!catalog||!range)return catalog;const events=catalog.events.filter(e=>{const a=parseTime(e.time.type==='Point'?e.time.at:e.time.start),b=e.time.type==='Point'?a:e.time.end===null?Infinity:parseTime(e.time.end);return b>=range.start&&a<=range.end;});const ids=new Set(events.map(e=>e.id));return {events,edges:catalog.edges.filter(e=>ids.has(e.source)&&ids.has(e.target))};},[catalog,range]);
  const geometry=JSON.stringify([settings.orientation,settings.axis,settings.compactness,settings.spacing,settings.timeSpacing,settings.edgeRouting,settings.pointSize,settings.intervalWidth,settings.font,settings.fontSize,settings.dateSize,settings.intervalTitle,settings.dateVisible]);
  useEffect(()=>{if(!visible)return;let disposed=false;const worker=new Worker(new URL('./layout.worker.ts',import.meta.url),{type:'module'});setBusy(true);
    worker.onmessage=e=>{setBusy(false);if(e.data.error)setError(e.data.error);else{setDrawing(e.data.drawing);setError('');}};worker.onerror=()=>{setBusy(false);setError('Timeline layout failed.');};
    document.fonts.ready.then(()=>{if(disposed)return;const ctx=document.createElement('canvas').getContext('2d')!;const metrics:Record<string,TextMetric>={};
      for(const e of visible.events){ctx.font=`${settings.fontSize}px ${settings.font}`;let title=e.name;while(ctx.measureText(title).width>360&&title.length>1)title=Array.from(title).slice(0,-2).join('')+'…';const titleWidth=ctx.measureText(title).width;ctx.font=`${settings.dateSize}px "Times New Roman", Times, serif`;const time=e.time.type==='Point'?e.time.at:`${e.time.start} — ${e.time.end??'ongoing'}`;metrics[e.id]={title,width:Math.max(110,titleWidth+16,ctx.measureText(time).width+12)};}
      worker.postMessage({catalog:visible,settings,metrics,pins});
    });return()=>{disposed=true;worker.terminate();};
  },[visible,geometry,pins]);
  const polity=polities.find(p=>p.id===id),node=drawing?.nodes.find(n=>n.id===detail);
  const select=(id:string)=>{setSelected(id);if(!id)setDetail('');};
  const open=(id:string)=>{setSelected(id);setDetail(id);setPanel(false);};
  const go=(id:string)=>{setSelected(id);setDetail(id);setLocate({id,serial:Date.now()});};
  const pin=(id:string,cross:number)=>setPins(p=>({...p,[id]:cross}));
  return <main style={{'--accent':polity?.color??'#536a89','--point-fill':settings.pointFill||'var(--accent)','--point-border':settings.pointBorder||'transparent','--point-border-width':settings.pointBorderWidth,'--text':settings.textColor||'#414942','--date':settings.dateColor||'#8792a2','--font':settings.font,'--font-size':`${settings.fontSize}px`,'--date-size':`${settings.dateSize}px`} as CSSProperties}>
    <header><h1>{polity?.name??'Historical events'}</h1><button className="settings-trigger" aria-label="Timeline settings" title="Timeline settings" onClick={()=>{setPanel(v=>!v);setDetail('');}}>⚙</button></header>
    {error?<div className="state" role="alert"><p>{error}</p><button onClick={()=>setRetry(v=>v+1)}>Retry</button></div>:!drawing?<div className="state" role="status">Loading…</div>:<Graph drawing={drawing} settings={settings} selected={selected} onSelect={select} onDetails={open} onPin={pin} locate={locate}/>}
    {drawing&&!drawing.nodes.length&&!error&&<div className="empty">No recorded events</div>}{busy&&drawing&&<div className="working" role="status">Updating…</div>}
    {panel&&<div className="settings-container"><SettingsPanel value={settings} onChange={s=>setSettings(sanitizeSettings(s))} onClose={()=>setPanel(false)} resetPins={()=>setPins({})}/><section className="range"><details><summary>Time range</summary><form onSubmit={e=>{e.preventDefault();try{const start=from?parseTime(from):-Infinity,end=to?parseTime(to):Infinity;if(end<start)throw new Error('End must follow start.');setRange({start,end});select('');setRangeError('');}catch(e){setRangeError((e as Error).message);}}}><label>From<input aria-label="From" value={from} onChange={e=>setFrom(e.target.value)}/></label><label>To<input aria-label="To" value={to} onChange={e=>setTo(e.target.value)}/></label><button>Apply</button><button type="button" onClick={()=>{setRange(null);setFrom('');setTo('');setRangeError('');}}>Show all events</button>{rangeError&&<p role="alert">{rangeError}</p>}</form></details><button disabled={!selected} onClick={()=>setLocate({id:selected,serial:Date.now()})}>Locate selected event</button></section></div>}
    {node&&<aside className="details" aria-label="Event details"><button className="close" onClick={()=>setDetail('')} aria-label="Close details">×</button><h2>{node.name}</h2><p className="date">{dateLabel(node)}</p><h3>Involved polities</h3><ul>{node.polity_ids.map(p=><li key={p}>{polities.find(x=>x.id===p)?.name??p}</li>)}</ul>{node.space&&<p>Coordinates: {node.space.coordinates.join(', ')}</p>}<h3>Related events</h3><ul>{drawing!.edges.filter(e=>e.source===node.id||e.target===node.id).map(e=>{const target=e.source===node.id?e.target:e.source;return <li key={e.id}><button className="related" onClick={()=>go(target)}>{drawing!.nodes.find(n=>n.id===target)?.name}</button><small>{e.kind} · {String(e.value??'')}</small></li>;})}</ul>{node.notes.length>0&&<><h3>Notes</h3><ul>{node.notes.map(n=><li key={n}>{n}</li>)}</ul></>}</aside>}
  </main>;
}
createRoot(document.getElementById('root')!).render(<App/>);
