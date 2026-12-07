import {timelineTimeToY,timelineYToTime} from './axis';
import type {Drawing} from './layout';
import type {Settings} from './settings';
import type {Camera} from './gestures';
export default function Ruler({drawing,settings,camera,width,height}:{drawing:Drawing;settings:Settings;camera:Camera;width:number;height:number}){
  if(!drawing.axis)return null;const axis=drawing.axis,h=settings.orientation==='horizontal',offset=h?camera.x:camera.y,size=h?width:height;
  const start=Math.max(axis.start,timelineYToTime(axis,(-offset+40)/camera.scale)),end=Math.min(axis.end,timelineYToTime(axis,(size-offset)/camera.scale));
  const target=(end-start)/Math.max(2,size/90),units=[['second',1000],['minute',60000],['hour',3600000],['day',86400000],['month',2629800000],['year',31557600000]] as const;
  const auto=units.find((_,i)=>i===units.length-1||target<units[i+1][1])!;
  const unit=settings.tickUnit==='auto'?auto[0]:settings.tickUnit,ms=units.find(u=>u[0]===unit)![1];
  const candidates=[1,2,5,10,15,30,50,100,200,500,1000];
  const step=settings.tickUnit==='auto'?(candidates.find(v=>v*ms>=target)??Math.ceil(target/ms)):Math.max(1,Math.floor(settings.tickStep));
  let d=new Date(start);if(unit==='year'){d.setUTCFullYear(Math.floor(d.getUTCFullYear()/step)*step,0,1);d.setUTCHours(0,0,0,0);}else if(unit==='month'){d.setUTCMonth(Math.floor(d.getUTCMonth()/step)*step,1);d.setUTCHours(0,0,0,0);}else d=new Date(Math.floor(start/(ms*step))*ms*step);
  const ticks:{p:number;label:string}[]=[];let previous=-Infinity;
  for(let i=0;i<2000&&d.getTime()<=end;i++){
    const t=d.getTime(),p=timelineTimeToY(axis,t)*camera.scale+offset;
    if(t>=start&&p>=40&&p-previous>45){const year=d.getUTCFullYear();const date=year<=0?`${1-year} BCE`:String(year);const month=String(d.getUTCMonth()+1).padStart(2,'0'),day=String(d.getUTCDate()).padStart(2,'0');ticks.push({p,label:unit==='year'?date:unit==='month'?`${date}-${month}`:unit==='day'?`${month}-${day}`:d.toISOString().slice(11,unit==='second'?19:16)});previous=p;}
    if(unit==='year')d.setUTCFullYear(d.getUTCFullYear()+step);else if(unit==='month')d.setUTCMonth(d.getUTCMonth()+step);else d=new Date(t+ms*step);
  }
  return <g className="ruler" pointerEvents="none">{ticks.map(t=><g key={t.p}>{h?<><line x1={t.p} x2={t.p} y1="35" y2={height}/><text x={t.p} y="24" textAnchor="middle">{t.label}</text></>:<><line x1="76" x2={width} y1={t.p} y2={t.p}/><text x="68" y={t.p+4} textAnchor="end">{t.label}</text></>}</g>)}</g>;
}
