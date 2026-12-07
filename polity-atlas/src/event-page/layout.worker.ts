import {layout} from './layout';
import type {Catalog} from './protocol';
import type {Settings} from './settings';
import type {TextMetric} from './layout';
self.onmessage=(e:MessageEvent<{catalog:Catalog;settings:Settings;metrics:Record<string,TextMetric>;pins:Record<string,number>}>)=>{try{self.postMessage({drawing:layout(e.data.catalog,Date.now(),e.data.settings,e.data.metrics,e.data.pins)});}catch(error){self.postMessage({error:error instanceof Error?error.message:String(error)});}};
