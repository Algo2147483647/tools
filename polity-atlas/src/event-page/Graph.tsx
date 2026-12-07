import {useEffect,useRef,useState} from 'react';
import type {Drawing,Placed} from './layout';
import type {Settings} from './settings';
import {useGestures} from './gestures';
import Ruler from './Ruler';
export const dateLabel=(n:Placed)=>n.time.type==='Point'?n.time.at:`${n.time.start} — ${n.time.end??'ongoing'}`;
export default function Graph({drawing,settings,selected,onSelect,onDetails,onPin,locate}:{drawing:Drawing;settings:Settings;selected:string;onSelect:(id:string)=>void;onDetails:(id:string)=>void;onPin:(id:string,cross:number)=>void;locate:{id:string;serial:number}|null}){
  const ref=useRef<HTMLDivElement>(null),[size,setSize]=useState({width:1000,height:700}),[hover,setHover]=useState(''),[focus,setFocus]=useState('');
  const h=settings.orientation==='horizontal';
  const {camera,setCamera}=useGestures(ref,()=>{onSelect('');setFocus('');(document.activeElement as HTMLElement)?.blur();},onPin,h,settings.locked);
  useEffect(()=>{const el=ref.current!;const observer=new ResizeObserver(()=>setSize({width:el.clientWidth,height:el.clientHeight}));observer.observe(el);return()=>observer.disconnect();},[]);
  useEffect(()=>{if(!locate)return;const n=drawing.nodes.find(n=>n.id===locate.id);if(n)setCamera(c=>({...c,x:size.width*.45-n.x*c.scale,y:size.height*.4-n.y*c.scale}));},[locate]);
  const active=hover||focus||selected,related=new Set([active]);drawing.edges.forEach(e=>{if(e.source===active||e.target===active){related.add(e.source);related.add(e.target);}});
  const opacity=(id:string)=>active&&!related.has(id)?.28:1;
  const events=(n:Placed)=>({'data-event':n.id,'data-cross':h?n.y:n.x,onMouseEnter:()=>setHover(n.id),onMouseLeave:()=>setHover(''),onClick:()=>onSelect(n.id),onDoubleClick:()=>onDetails(n.id)});
  const marker=(x:number,y:number,shape:string,size:number,open=false)=>{const r=size/2;return open?<path d={h?`M${x-r} ${y-r} L${x} ${y} L${x-r} ${y+r}`:`M${x-r} ${y-r} L${x} ${y} L${x+r} ${y-r}`} fill="none" stroke="var(--accent)" strokeWidth="1.5"/>:shape==='auto'?<path d={h?`M${x} ${y-r}V${y+r}`:`M${x-r} ${y}H${x+r}`} stroke="var(--accent)" strokeWidth="2"/>:shape==='square'?<rect className="dot" x={x-r} y={y-r} width={size} height={size}/>:shape==='diamond'?<path className="dot" d={`M${x} ${y-r}L${x+r} ${y}L${x} ${y+r}L${x-r} ${y}Z`}/>:<circle className="dot" cx={x} cy={y} r={r}/>;};
  return <div className="viewport" ref={ref} aria-label="Historical timeline" onKeyDown={e=>{if(e.key==='Escape'){onSelect('');setFocus('');}}}>
    <svg width="100%" height="100%" aria-label="Historical event graph">
      <defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10Z" fill="var(--accent)"/></marker></defs>
      <Ruler drawing={drawing} settings={settings} camera={camera} {...size}/>
      <g transform={`translate(${camera.x} ${camera.y}) scale(${camera.scale})`}>
        <g className="leaders" fill="none" stroke={settings.leaderColor||'#a6abb3'} strokeWidth={settings.leaderWidth} strokeDasharray={settings.leaderStyle==='dashed'?'4 3':undefined}>
          {settings.leaderStyle!=='none'&&drawing.nodes.filter(n=>n.time.type==='Point'||settings.intervalTitle==='outside').map(n=><path key={n.id} d={n.leaderPath} opacity={active===n.id?1:opacity(n.id)*.32}/>)}</g>
        <g fill="none">{drawing.edges.map(e=>{const hit=e.source===active||e.target===active;return <g key={e.id}><path className="relation" d={e.path} strokeWidth={hit?settings.edgeWidth*1.4:settings.edgeWidth} opacity={active?(hit?1:.07):settings.edgeOpacity*(e.kind==='reference'?.45:1)} strokeDasharray={e.backward?'6 3':['reference','part-of'].includes(e.kind)?'3 5':undefined} markerEnd={settings.arrows?'url(#arrow)':undefined}><title>{String(e.value??e.kind)}</title></path>{hit&&settings.edgeLabels&&<text className="edge-label" x={e.labelX} y={(e.labelY??0)-6}>{String(e.value??'')}</text>}</g>;})}</g>
        <g className="markers">{drawing.nodes.map(n=>{const period=n.time.type==='Period',w=h?Math.max(2,n.ex-n.x):settings.intervalWidth,ht=h?settings.intervalWidth:Math.max(2,n.ey-n.y),x=h?n.x:n.x-w/2,y=h?n.y-ht/2:n.y;return <g key={n.id} {...events(n)} className="event" opacity={opacity(n.id)} aria-hidden="true">
          <rect className="hit" x={period?x-6:n.x-12} y={period?y-6:n.y-12} width={period?w+12:24} height={period?ht+12:24}/>
          {period?<><rect x={x} y={y} width={w} height={ht} rx={Math.min(settings.intervalRadius,w/2,ht/2)} fill={settings.intervalStyle==='outline'?'none':'var(--accent)'} fillOpacity={settings.intervalStyle==='solid'?1:.24} stroke={selected===n.id||settings.intervalBorder==='solid'||settings.intervalBorder==='dashed'||settings.intervalStyle==='outline'?'var(--accent)':'none'} strokeWidth={selected===n.id?2.5:settings.intervalBorderWidth} strokeDasharray={settings.intervalBorder==='dashed'?'6 4':undefined}/>{settings.anchorVisible&&<>{marker(n.x,n.y,settings.anchorShape,settings.anchorSize)}{marker(n.ex,n.ey,settings.anchorShape,settings.anchorSize,n.time.type==='Period'&&n.time.end===null)}{n.ports.map((p,i)=><g key={i}>{marker(p.x,p.y,settings.anchorShape,settings.anchorSize)}</g>)}</>}</>:settings.pointVisible&&marker(n.x,n.y,settings.pointShape,settings.pointSize)}
        </g>;})}</g>
        <g className="labels">{drawing.nodes.map(n=>{const period=n.time.type==='Period',inside=period&&settings.intervalTitle==='inside',hidden=period&&settings.intervalTitle==='hidden';const fraction=settings.intervalAlign==='start'?0:settings.intervalAlign==='end'?1:.5;
          const labelX=inside?(h?n.x+(n.ex-n.x)*fraction:n.x):n.labelX,labelY=inside?(h?n.y:n.y+(n.ey-n.y)*fraction):n.labelY;
          const anchor=inside?(h?(fraction===0?'start':fraction===1?'end':'middle'):(fraction===0?'end':fraction===1?'start':'middle')):'start';
          return <g key={n.id} {...events(n)} className="event" role="button" tabIndex={0} aria-label={`${n.name}, ${dateLabel(n)}`} aria-pressed={selected===n.id} opacity={opacity(n.id)} onFocus={()=>setFocus(n.id)} onBlur={()=>setFocus('')} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();onDetails(n.id);}else if(e.key===' '){e.preventDefault();onSelect(n.id);}else if(e.altKey&&!settings.locked&&(h?['ArrowUp','ArrowDown']:['ArrowLeft','ArrowRight']).includes(e.key)){e.preventDefault();onPin(n.id,Math.max(180,(h?n.y:n.x)+(['ArrowLeft','ArrowUp'].includes(e.key)?-16:16)));}}}>
            <title>{n.name} · {dateLabel(n)}</title>
            {!hidden&&!inside&&<rect x={n.labelX-6} y={n.labelY-n.top} width={n.width+12} height={n.top+n.bottom} rx="7" className="label-bg"/>}
            {inside&&<defs><clipPath id={`period-title-${n.id}`}><rect x={h?n.x:n.x-settings.intervalWidth/2} y={h?n.y-settings.intervalWidth/2:n.y} width={h?Math.max(0,n.ex-n.x):settings.intervalWidth} height={h?settings.intervalWidth:Math.max(0,n.ey-n.y)}/></clipPath></defs>}
            {!hidden&&<g clipPath={inside?`url(#period-title-${n.id})`:undefined}><text x={labelX} y={labelY} dominantBaseline={inside?'central':undefined} textAnchor={anchor} transform={inside&&!h?`rotate(-90 ${labelX} ${labelY})`:undefined} className="event-title">{n.title}</text></g>}
            {!hidden&&!inside&&(period||settings.dateVisible)&&<text x={n.labelX} y={n.labelY+settings.dateSize+7} className="date">{dateLabel(n)}</text>}
          </g>;
        })}</g>
      </g>
    </svg>
  </div>;
}
