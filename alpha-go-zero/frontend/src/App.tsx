import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BoardPanel } from './Board'
import { Comparison } from './Comparison'
import { Tasks } from './Tasks'
import { api, date, short, type Overview } from './types'
import './style.css'

const tabs=['Play','Training','Models','Evaluation']
const pages:Record<string,string>={Play:'Play studio',Training:'Training runs',Models:'Model registry',Evaluation:'Evaluation arena'}
const icons:Record<string,string>={
  Play:'M4 4h16v16H4z M9 4v16 M15 4v16 M4 9h16 M4 15h16',
  Training:'M3 18h18 M4 14l5-5 4 3 7-8',
  Models:'M3 7l9-4 9 4-9 4z M3 12l9 4 9-4 M3 17l9 4 9-4',
  Evaluation:'M12 3v17 M6 21h12 M3 7h18 M6 7l-3 7h6z M18 7l-3 7h6z'
}
function App(){
  const [selected,setSelected]=useState<string[]>([])
  const [pair,setPair]=useState<string[]>([])
  const [tab,setTab]=useState(()=>tabs.includes(location.hash.slice(1))?location.hash.slice(1):'Play')
  const [data,setData]=useState<Overview|null>(null),[error,setError]=useState('')
  async function refresh(){try{setData(await api<Overview>('overview'));setError('')}catch(e){setError((e as Error).message)}}
  useEffect(()=>{void refresh();const timer=setInterval(refresh,3500)
    const nav=()=>{const t=decodeURIComponent(location.hash.slice(1));setTab(tabs.includes(t)?t:'Play')}
    nav();window.addEventListener('hashchange',nav)
    return ()=>{clearInterval(timer);window.removeEventListener('hashchange',nav)}},[])
  return <><header className="mast"><div className="mast-inner"><div className="brand"><span className="mark" aria-hidden="true"><i/></span><div><b>WeiQi Zero</b><small>Go Workbench</small></div></div>
    <nav aria-label="Workspace">{tabs.map(t=><a key={t} href={'#'+t} aria-current={t===tab?'page':undefined}><svg aria-hidden="true" viewBox="0 0 24 24"><path d={icons[t]}/></svg>{t}</a>)}</nav>
    <span className="local">{error?'Disconnected':data?'Connected locally':'Connecting…'}</span></div></header>
    <main><header className="page-heading"><h1>{pages[tab]}</h1>{tab==='Models'&&data&&<span>{data.models.length} frozen versions</span>}</header>{error&&<div className="error" role="alert">Could not load workbench · {error} <button onClick={refresh}>Retry</button></div>}
    {tab==='Play'?<BoardPanel models={data?.models??[]}/>:!data?<p>Loading local data…</p>:tab==='Models'?<section className="card"><header className="card-head"><h2>Frozen weights</h2></header>
    {!data.models.length?<div className="empty"><h3>No frozen models yet</h3><p>Start a training run to see initial weights and frozen candidates here.</p><a className="button" href="#Training">Open training</a></div>:
    <div className="table-wrap"><table><thead><tr>{['Compare','Experiment / Model digest','Board','Network','Training step','Release status','Frozen at'].map(s=><th key={s}>{s}</th>)}</tr></thead><tbody>
    {data.models.map(m=><tr key={m.registry+m.id}><td><input type="checkbox" aria-label={'Compare '+m.experiment+' '+short(m.id)} checked={selected.includes(m.id)} disabled={!selected.includes(m.id)&&selected.length>=2} onChange={e=>setSelected(e.target.checked?[...selected,m.id]:selected.filter(id=>id!==m.id))}/></td><td><strong>{m.experiment}</strong><code title={m.id}>{short(m.id)}</code></td><td>{m.net.size} × {m.net.size}</td><td>{m.net.arch} · {m.net.blocks} × {m.net.width}</td><td>{m.step}</td><td>{m.origin==='random'?'Random initialization':!m.gate?'Frozen candidate':m.gate.published?'Approved':m.gate.eligible?'Stale comparison':'Not promoted'}{m.champion?' · Current champion':''}</td><td>{date(m.created)}</td></tr>)}
    </tbody></table></div>}
    {!!data.models.length&&<Comparison models={data.models} selected={selected} runIds={data.runs.map(r=>r.id)} onEvaluate={()=>{setPair([...selected]);location.hash='Evaluation'}}/>}
    </section>:<Tasks pair={tab==='Evaluation'?pair:undefined} key={tab} mode={tab==='Training'?'train':'arena'} data={data} refresh={refresh}/>}</main></>
}
createRoot(document.getElementById('root')!).render(<App/>)
