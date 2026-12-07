import { createTimelineAxis,timelineTimeToY } from './axis';
import { assignTimelineChannels } from './channels';
import { roundedTimelinePath,routeAroundTimelineObstacles } from './routing';
import { parseTime,type Catalog,type TimelineEvent,type TimelineEdge } from './protocol';
import {defaults,type Settings} from './settings';
import type {TimelineAxisMap} from './axis';
export type Box={left:number;right:number;top:number;bottom:number};
export type Placed=TimelineEvent & {x:number;y:number;ex:number;ey:number;endY:number;labelX:number;labelY:number;width:number;start:number;end:number;leaderPath?:string;title:string;top:number;bottom:number;ports:{x:number;y:number}[]};
export type Drawing={nodes:Placed[];edges:(TimelineEdge & {path:string;backward?:boolean;labelX?:number;labelY?:number})[];ticks:{y:number;label:string}[];width:number;height:number;warnings:string[];axis?:TimelineAxisMap};
export type TextMetric={width:number;title:string};
// Ported from graph-studio labels.ts: move labels independently of temporal anchors.
function placeLabel(n:Placed,occupied:Box[]){
  const desiredX=n.x+24,desiredY=n.y+3;
  const ys=[...new Set([desiredY,60,...occupied.flatMap(b=>[b.top-n.bottom-7,b.bottom+n.top+7])].map(y=>Math.max(60,y)))].sort((a,b)=>Math.abs(a-desiredY)-Math.abs(b-desiredY));
  let best={x:desiredX,y:desiredY},cost=Infinity;
  for(const y of ys){const vertical=Math.abs(y-desiredY)*1.15;if(vertical>cost)break;
    const ranges=occupied.filter(b=>y-n.top<b.bottom+7&&y+n.bottom>b.top).map(b=>[b.left-n.width-13,b.right+13]).sort((a,b)=>a[0]-b[0]);
    const merged:number[][]=[];for(const r of ranges){const last=merged.at(-1);if(last&&r[0]<last[1])last[1]=Math.max(last[1],r[1]);else merged.push(r);}
    let x=desiredX;const blocked=merged.find(([a,b])=>x>a&&x<b);if(blocked)x=blocked[0]>=180&&x-blocked[0]<=blocked[1]-x?blocked[0]:blocked[1];
    const c=Math.abs(x-desiredX)+vertical;if(c<cost){cost=c;best={x,y};}
  }return best;
}
export function layout(catalog:Catalog,now=Date.now(),settings:Settings=defaults,metrics:Record<string,TextMetric>={},pins:Record<string,number>={}):Drawing {
  if(!catalog.events.length)return {nodes:[],edges:[],ticks:[],width:1000,height:600,warnings:[]};
  const raw=catalog.events.map(e=>{const start=parseTime(e.time.type==='Point'?e.time.at:e.time.start);return {...e,start,end:e.time.type==='Point'?start:e.time.end===null?Math.max(start,now):parseTime(e.time.end)};}).sort((a,b)=>a.start-b.start||a.id.localeCompare(b.id));
  const start=Math.min(...raw.map(e=>e.start)),end=Math.max(start+86400000,...raw.map(e=>e.end));
  const axis=createTimelineAxis({start,end,originY:80,height:Math.max(500,raw.length*settings.timeSpacing),mode:settings.axis,compactness:settings.compactness,timestamps:raw.flatMap(n=>[n.start,n.end])});
  const nodes:Placed[]=raw.map(e=>({...e,x:0,y:timelineTimeToY(axis,e.start),endY:timelineTimeToY(axis,e.end),ex:0,ey:0,labelX:0,labelY:0,top:settings.fontSize+2,bottom:Math.max(29,settings.dateSize+19),ports:[],title:metrics[e.id]?.title??e.name,width:metrics[e.id]?.width??Math.min(360,Math.max(110,Array.from(e.name).reduce((w,c)=>w+(c.charCodeAt(0)>255?settings.fontSize:settings.fontSize*.6),0)+16))}));
  const positions=assignTimelineChannels({events:nodes.map(n=>({key:n.id,start:n.y,end:n.endY})),edges:catalog.edges,minimum:180,step:Math.max(settings.spacing,settings.intervalWidth+16,settings.pointSize+16),pins});
  const horizontal=settings.orientation==='horizontal';
  for(const n of nodes){n.x=positions.get(n.id)!;n.ex=n.x;n.ey=n.endY;if(horizontal){[n.x,n.y]=[n.y,n.x];[n.ex,n.ey]=[n.ey,n.ex];}}
  const half=Math.max(12,settings.intervalWidth/2+4,settings.pointSize/2+4);
  const markers:Box[]=nodes.map(n=>({left:n.x-half,right:n.ex+half,top:n.y-half,bottom:n.ey+half}));
  const occupied=[...markers];
  for(const n of nodes){const p=placeLabel(n,occupied);n.labelX=p.x;n.labelY=p.y;if(n.time.type==='Point'||settings.intervalTitle==='outside')occupied.push({left:p.x-6,right:p.x+n.width+6,top:p.y-n.top,bottom:p.y+n.bottom});}
  for(const n of nodes){
    // Leaders are direct by design. Text is never a routing obstacle.
    n.leaderPath=`M ${n.x} ${n.y} L ${n.labelX-6} ${n.labelY}`;
  }
  const byId=new Map(nodes.map(n=>[n.id,n])),warnings:string[]=[];
  const edges=catalog.edges.map(e=>{
    const a=byId.get(e.source)!,b=byId.get(e.target)!,t=e.metadata?.timeline;
    function anchor(n:Placed,side:'source'|'target'){
      const value=t?.[`${side}Time`],boundary=t?.[`${side}Anchor`]??(side==='source'&&e.kind==='dependency'?'end':'start');
      if(value!==undefined){try{const time=parseTime(value);if(time>=n.start&&time<=n.end){const coordinate=timelineTimeToY(axis,time),p=horizontal?{x:coordinate,y:n.y}:{x:n.x,y:coordinate};if(time>n.start&&time<n.end)n.ports.push(p);return p;}}catch{} warnings.push(`${e.id}: invalid or out-of-range ${side}Time; using ${boundary}`);}
      return boundary==='end'?{x:n.ex,y:n.ey}:{x:n.x,y:n.y};
    }
    const from=anchor(a,'source'),to=anchor(b,'target');
    const obstacles=markers.filter((_,i)=>i!==nodes.indexOf(a)&&i!==nodes.indexOf(b));
    const points=settings.edgeRouting==='direct'?[from,to]:routeAroundTimelineObstacles(from,to,obstacles)??routeAroundTimelineObstacles(from,to,obstacles,true);
    if(!points)warnings.push(`${e.id}: no obstacle-free route found`);
    const route=points??[from,to];route.forEach(p=>occupied.push({left:p.x,right:p.x,top:p.y,bottom:p.y}));
    const mid=route[Math.floor(route.length/2)];
    return {...e,path:roundedTimelinePath(route),backward:horizontal?to.x<from.x:to.y<from.y,labelX:mid.x,labelY:mid.y};
  });
  const ticks:{y:number;label:string}[]=[];
  // Use real calendar landmarks; adaptive spacing does not imply a linear scale.
  const first=new Date(start).getUTCFullYear(),last=new Date(end).getUTCFullYear();
  const step=Math.max(1,Math.ceil((last-first)/100));let previous=-Infinity;
  for(let y=first;y<=last;y+=step){const d=new Date(0);d.setUTCFullYear(y,0,1);const time=d.getTime();if(time<start)continue;const py=timelineTimeToY(axis,time);if(py-previous<45)continue;ticks.push({y:py,label:y<=0?`${1-y} BCE`:String(y)});previous=py;}
  return {nodes,edges,ticks,axis,width:Math.max(1000,...occupied.map(b=>b.right+80)),height:Math.max(650,...occupied.map(b=>b.bottom+80)),warnings};
}
