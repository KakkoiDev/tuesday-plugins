import {pack,unpack} from './project.js';
import {openDB,checkpoint,list,remove} from './storage.js';
import {CheckpointQueue} from './checkpoint-queue.js';
export const safetyPlugin={id:'project-safety',apiVersion:1,requires:['project.snapshot','project.restore','archive'],async activate(host){
  const db=await openDB();let timer, closed=false, switching=false;
  const panel=document.createElement('details');panel.id='tp-safety';panel.style.cssText='position:fixed;bottom:8px;right:8px;z-index:99999;background:#fff;color:#222;border:1px solid #888;border-radius:8px;padding:8px;max-width:min(340px,92vw);font:14px system-ui;box-shadow:0 2px 8px #0003';
  const summary=document.createElement('summary');summary.textContent='Project safety';panel.append(summary);
  const status=document.createElement('p');status.setAttribute('role','status');status.textContent='Ready; edits will be checkpointed';panel.append(status);
  const notice=document.createElement('p');notice.setAttribute('aria-live','polite');panel.append(notice);
  const say=(s)=>{notice.textContent=s;};
  function button(name,fn){const b=document.createElement('button');b.type='button';b.textContent=name;b.style.cssText='min-height:44px;padding:6px;margin:2px;color:#222;background:#eee;border:1px solid #aaa;border-radius:4px;cursor:pointer';b.onclick=()=>Promise.resolve().then(fn).catch(e=>say('Error: '+e.message));panel.append(b);return b;}
  const q=new CheckpointQueue({id:crypto.randomUUID(),fingerprint:()=>host.fingerprint(),capture:()=>host.capture(),write:(id,cp)=>checkpoint(db,id,cp)});
  function renderStatus(){
    const state=q.state();status.textContent=switching?'Protecting current project before switching…':state==='saving'?'Saving checkpoint…':state==='failed'?'Checkpoint FAILED: '+q.error.message:state==='saved'?'Checkpoint saved':'Changes not yet checkpointed';
  }
  async function save(force=false){
    if(!host.stable())throw Error('Project switch in progress');
    const task=q.save({force});renderStatus();
    try{await task;}finally{renderStatus();}
  }
  function schedule(){renderStatus();clearTimeout(timer);timer=setTimeout(()=>{if(!switching)save().catch(()=>{});},350);}
  function reset(){clearTimeout(timer);q.reset(crypto.randomUUID());schedule();}
  async function protect(action,{allowIncomplete=false}={}){
    if(switching)throw Error('Another project switch is in progress');
    switching=true;clearTimeout(timer);renderStatus();
    try{
      if(host.stable())return await q.protect(action);
      if(allowIncomplete&&confirm('The current project did not finish opening. Recover without checkpointing its incomplete state?'))return action();
      throw Error('Project open is incomplete; use recovery or finish opening it');
    }finally{switching=false;renderStatus();if(host.stable()&&!q.isCurrent())schedule();}
  }
  const offChange=host.onChange(schedule),offSession=host.onSession(reset);
  const offGuard=host.guardSwitch?.(action=>protect(action).catch(e=>say('Switch blocked: '+e.message)))||(()=>{});
  // Avoid repeated queue entries while an IndexedDB write is running.
  const poll=setInterval(()=>{if(!closed){renderStatus();if(!switching&&!q.pending&&host.stable()&&!q.isCurrent())save().catch(()=>{});}},4000);
  const onHide=()=>{if(document.visibilityState==='hidden'&&!switching&&host.stable()&&!q.isCurrent())save().catch(()=>{});};document.addEventListener('visibilitychange',onHide);
  button('Checkpoint now',()=>save(true));
  button('Download project',async()=>{const cp=await host.capture();const blob=await pack(cp,host.Zip);const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='project.tplugins.zip';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);say('Download requested. Verify the file before relying on it.');});
  const input=document.createElement('input');input.type='file';input.accept='.zip';input.hidden=true;panel.append(input);
  input.onchange=async()=>{try{const file=input.files[0];if(!file)return;if(!confirm('Open only a trusted project. Tuesday games may contain executable scripts. Replace current editor contents after checkpointing?'))return;const cp=await unpack(file,host.Zip);await protect(()=>{host.restore(cp);reset();},{allowIncomplete:true});await save(true);}catch(e){say('Import failed: '+e.message);}finally{input.value='';}};
  button('Open project archive',()=>input.click());
  const recovery=document.createElement('div');panel.append(recovery);
  button('Recovery snapshots',async()=>{recovery.replaceChildren();for(const item of await list(db)){
    const section=document.createElement('div');const label=document.createElement('p');label.textContent=item.name;section.append(label);
    for(const cp of item.revisions){const b=document.createElement('button');b.textContent=new Date(cp.createdAt).toLocaleString();b.style.minHeight='44px';b.onclick=async()=>{try{if(!confirm('Checkpoint current work and restore this snapshot?'))return;await protect(()=>{host.restore(cp);reset();},{allowIncomplete:true});await save(true);}catch(e){say('Restore failed: '+e.message);}};section.append(b);}
    const del=document.createElement('button');del.textContent='Delete recovery set';del.onclick=async()=>{if(confirm('Permanently delete these local recovery snapshots?')){try{if(item.id===q.id)throw Error('Cannot delete the active recovery set');await remove(db,item.id);section.remove();}catch(e){say(e.message);}}};section.append(del);recovery.append(section);
  }});
  document.body.append(panel);
  return()=>{closed=true;clearTimeout(timer);clearInterval(poll);offChange();offSession();offGuard();document.removeEventListener('visibilitychange',onHide);panel.remove();q.tail.catch(()=>{}).finally(()=>db.close());};
}};
