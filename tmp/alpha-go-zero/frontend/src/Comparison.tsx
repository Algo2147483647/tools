import {useEffect,useState} from 'react'
import {api,short,pct,type Detail,type Model,type Report} from './types'

type Match = {path:string; report:Report}
export function Comparison({models,selected,runIds,onEvaluate}:{
  models:Model[];selected:string[];runIds:string[];onEvaluate:()=>void
}){
  const [left,right]=selected.map(id=>models.find(m=>m.id===id))
  const [matches,setMatches]=useState<Match[]>([])
  const [status,setStatus]=useState('')
  const runKey=runIds.join(',')
  useEffect(()=>{
    let live=true
    setMatches([])
    if(!left||!right)return
    setStatus('Looking up match reports…')
    async function load(){
      const found:Match[]=[]
      let missing=false
      for(const id of runKey.split(',').filter(Boolean)){
        if(!live)return
        try{
          const run=await api<Detail>('jobs/'+id)
          for(const name of run.reports){
            if(!live)return
            const path='jobs/'+id+'/reports/'+name
            const report=await api<Report>(path)
            if((report.candidate===left!.id&&report.incumbent===right!.id)||(report.candidate===right!.id&&report.incumbent===left!.id)){
              found.push({path,report})
            }
          }
        }catch{missing=true}
      }
      if(live){setMatches(found);setStatus(missing?'Some reports could not be loaded.':found.length?'':'No recorded matches between these models.')}
    }
    void load()
    return ()=>{live=false}
  },[left?.id,right?.id,runKey])
  if(!left||!right)return <p className="muted">Select two frozen models to compare ({selected.length}/2 selected).</p>
  const compatible=left.net.size===right.net.size&&left.net.rules===right.net.rules
  const spec=(m:Model)=>m.net.arch+' · '+m.net.blocks+' × '+m.net.width+(m.net.auxiliary?' · auxiliary heads':'')
  const rows=[
    ['Experiment',left.experiment,right.experiment],
    ['Board and rules',left.net.size+' × '+left.net.size+' · '+left.net.rules,right.net.size+' × '+right.net.size+' · '+right.net.rules],
    ['Architecture',spec(left),spec(right)],
    ['Training step',left.step,right.step],
    ['Current champion',left.champion?'Yes':'No',right.champion?'Yes':'No']
  ]
  return <section className="comparison"><h3>Model comparison</h3>
    <div className="table-wrap"><table><thead><tr><th>Property</th><th>Candidate · {short(left.id)}</th><th>Opponent · {short(right.id)}</th></tr></thead>
    <tbody>{rows.map(([label,a,b])=><tr key={label}><th scope="row">{label}</th><td>{a}</td><td>{b}</td></tr>)}</tbody></table></div>
    <h4>Head-to-head history</h4>{status&&<p role="status">{status}</p>}
    {matches.map(({path,report:r})=><p key={path}><a href={'/api/'+path} download>Match report</a> · {short(r.candidate)} scored {pct(r.paired_score)} across {r.complete_pairs}/{r.planned_pairs} complete pairs.</p>)}
    <button className="primary" disabled={!compatible} onClick={onEvaluate}>Set up evaluation</button>
    {!compatible&&<p className="muted">Both models must use the same board size and rules to play a match.</p>}
  </section>
}
