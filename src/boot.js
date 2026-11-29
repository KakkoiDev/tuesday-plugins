import {Registry} from './registry.js';
import {createTuesday1Host} from './tuesday1.js';
import {safetyPlugin} from './safety-plugin.js';
try{
  const host=createTuesday1Host();const registry=new Registry(host);
  try{await registry.enable(safetyPlugin);}catch(e){host.dispose();throw e;}
  window.tuesdayPlugins={registry,host};
}catch(e){console.error('Tuesday Plugins could not start',e);const p=document.createElement('p');p.setAttribute('role','alert');p.style.cssText='position:fixed;bottom:0;right:0;background:#fff;color:#900;z-index:99999;padding:12px';p.textContent='Tuesday Plugins unavailable: '+e.message;document.body.append(p);}
