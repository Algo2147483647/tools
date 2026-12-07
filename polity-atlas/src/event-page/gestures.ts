import {useEffect,useRef,useState,type RefObject} from 'react';
export type Camera={x:number;y:number;scale:number};
export function zoomAt(c:Camera,factor:number,x:number,y:number):Camera{const scale=Math.max(.04,Math.min(8,c.scale*factor));return {scale,x:x-(x-c.x)*scale/c.scale,y:y-(y-c.y)*scale/c.scale};}
export function useGestures(ref:RefObject<HTMLDivElement|null>,clear:()=>void,onPin:(id:string,cross:number)=>void,horizontal:boolean,locked:boolean){
  const [camera,setCamera]=useState<Camera>({x:0,y:0,scale:1});const current=useRef(camera);current.current=camera;
  const callbacks=useRef({clear,onPin,horizontal,locked});callbacks.current={clear,onPin,horizontal,locked};
  const moved=useRef(false);
  useEffect(()=>{const el=ref.current;if(!el)return;
    const pointers=new Map<number,{x:number;y:number}>();let start:{x:number;y:number;id?:string;cross:number}|null=null;let pinDelta=0;let pinPreview:SVGGElement[]=[];
    const resetPreview=()=>{pinPreview.forEach(n=>n.removeAttribute('transform'));pinPreview=[];};
    const point=(e:PointerEvent)=>{const r=el.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top};};
    const down=(e:PointerEvent)=>{if(e.button!==0)return;const p=point(e),target=(e.target as Element).closest<SVGGElement>('[data-event]');pointers.set(e.pointerId,p);
      if(pointers.size===1){moved.current=false;start={...p,id:target?.dataset.event,cross:Number(target?.dataset.cross??0)};pinDelta=0;}
      if(pointers.size>1){moved.current=true;start=null;resetPreview();}
    };
    const move=(e:PointerEvent)=>{if(!pointers.has(e.pointerId))return;const old=[...pointers.values()],p=point(e),previous=pointers.get(e.pointerId)!;pointers.set(e.pointerId,p);
      if(pointers.size===2){const next=[...pointers.values()],center=(a:typeof next)=>({x:(a[0].x+a[1].x)/2,y:(a[0].y+a[1].y)/2}),a=center(old),b=center(next);const distance=(a:typeof next)=>Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);setCamera(c=>{const z=zoomAt(c,distance(next)/Math.max(1,distance(old)),a.x,a.y);return {...z,x:z.x+b.x-a.x,y:z.y+b.y-a.y};});moved.current=true;return;}
      if(!start)return;if(Math.hypot(p.x-start.x,p.y-start.y)>4){moved.current=true;el.setPointerCapture(e.pointerId);}
      if(start.id&&!callbacks.current.locked){pinDelta=((callbacks.current.horizontal?p.y:p.x)-(callbacks.current.horizontal?start.y:start.x))/current.current.scale;
        pinPreview=[...el.querySelectorAll<SVGGElement>('[data-event]')].filter(n=>n.dataset.event===start!.id);pinPreview.forEach(n=>n.setAttribute('transform',callbacks.current.horizontal?`translate(0 ${pinDelta})`:`translate(${pinDelta} 0)`));
      }else if(!start.id)setCamera(c=>({...c,x:c.x+p.x-previous.x,y:c.y+p.y-previous.y}));
    };
    const up=(e:PointerEvent)=>{pointers.delete(e.pointerId);resetPreview();if(!pointers.size){if(start&&moved.current&&start.id&&!callbacks.current.locked)callbacks.current.onPin(start.id,Math.max(180,start.cross+pinDelta));else if(start&&!start.id&&!moved.current)callbacks.current.clear();start=null;}else{start=null;moved.current=true;}};
    const cancel=(e:PointerEvent)=>{pointers.delete(e.pointerId);start=null;moved.current=true;resetPreview();};
    const wheel=(e:WheelEvent)=>{e.preventDefault();const r=el.getBoundingClientRect();if(e.shiftKey||Math.abs(e.deltaX)>0){setCamera(c=>({...c,x:c.x-(e.deltaX||e.deltaY),y:c.y-(e.deltaX?e.deltaY:0)}));}else setCamera(c=>zoomAt(c,Math.exp(-Math.max(-200,Math.min(200,e.deltaY))*.002),e.clientX-r.left,e.clientY-r.top));};
    // Capture suppresses the synthetic click after pan, pinch, or node drag.
    const click=(e:MouseEvent)=>{if(moved.current){e.preventDefault();e.stopPropagation();}};
    el.addEventListener('pointerdown',down);el.addEventListener('pointermove',move);el.addEventListener('pointerup',up);el.addEventListener('pointercancel',cancel);el.addEventListener('wheel',wheel,{passive:false});el.addEventListener('click',click,true);
    return()=>{el.removeEventListener('pointerdown',down);el.removeEventListener('pointermove',move);el.removeEventListener('pointerup',up);el.removeEventListener('pointercancel',cancel);el.removeEventListener('wheel',wheel);el.removeEventListener('click',click,true);};
  },[ref]);
  return {camera,setCamera};
}
