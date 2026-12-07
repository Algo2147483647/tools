export type Settings = typeof defaults;
export const defaults = {
  orientation: 'vertical' as 'vertical'|'horizontal', axis: 'adaptive' as 'adaptive'|'linear',
  compactness: .5, spacing: 84, timeSpacing: 48, edgeRouting: 'avoid' as 'avoid'|'direct',
  tickUnit: 'auto' as 'auto'|'year'|'month'|'day'|'hour'|'minute'|'second', tickStep: 1,
  pointShape: 'circle' as 'circle'|'square'|'diamond', pointSize: 12, pointVisible: true,
  pointFill: '', pointBorder: '', pointBorderWidth: 1.5, dateVisible: true,
  anchorShape: 'auto' as 'auto'|'circle'|'square'|'diamond', anchorSize: 8, anchorVisible: true,
  intervalWidth: 12, intervalRadius: 4, intervalStyle: 'soft' as 'soft'|'solid'|'outline',
  intervalBorder: 'auto' as 'auto'|'none'|'solid'|'dashed', intervalBorderWidth: 1.5,
  intervalTitle: 'outside' as 'outside'|'inside'|'hidden', intervalAlign: 'center' as 'start'|'center'|'end',
  font: 'Georgia', fontSize: 13, dateSize: 10, textColor: '', dateColor: '',
  leaderStyle: 'solid' as 'none'|'solid'|'dashed', leaderWidth: .7, leaderColor: '',
  edgeWidth: 1.7, edgeOpacity: .55, arrows: true, edgeLabels: false, locked: false,
};
export function sanitizeSettings(value:unknown):Settings {
  const out={...defaults}; if(!value||typeof value!=='object')return out;
  const enums:Record<string,string[]>={orientation:['vertical','horizontal'],axis:['adaptive','linear'],edgeRouting:['avoid','direct'],tickUnit:['auto','year','month','day','hour','minute','second'],pointShape:['circle','square','diamond'],anchorShape:['auto','circle','square','diamond'],intervalStyle:['soft','solid','outline'],intervalBorder:['auto','none','solid','dashed'],intervalTitle:['outside','inside','hidden'],intervalAlign:['start','center','end'],leaderStyle:['none','solid','dashed'],font:['Georgia','Arial','Microsoft YaHei','serif','sans-serif']};
  for(const key of Object.keys(defaults) as (keyof Settings)[]){const v=(value as Record<string,unknown>)[key];if(typeof v!==typeof defaults[key])continue;
    if(typeof v==='number'&&(!Number.isFinite(v)||v<0||v>500))continue;
    if(enums[key]&&!enums[key].includes(v as string))continue;
    if(typeof v==='string'&&!enums[key]&&v!==''&&!/^#[\da-f]{6}$/i.test(v))continue;
    (out as Record<string,unknown>)[key]=v;
  }
  out.compactness=Math.min(1,out.compactness);out.edgeOpacity=Math.min(1,out.edgeOpacity);
  out.fontSize=Math.max(8,out.fontSize);out.dateSize=Math.max(8,out.dateSize);out.spacing=Math.max(30,out.spacing);out.timeSpacing=Math.max(20,out.timeSpacing);out.tickStep=Math.max(1,out.tickStep);
  return out;
}
