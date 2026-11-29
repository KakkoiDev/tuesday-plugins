import {pack,unpack} from './project.js';
import {openDB,checkpoint,list,remove} from './storage.js';
export const safetyPlugin={id:'project-safety',apiVersion:1,requires:['project.snapshot','project.restore','archive'],async activate(host){
  const db=await openDB();let id=crypto.randomUUID(), timer, last=null, pending=null, queue=Promise.resolve(), closed=false;
  const panel=document.createElement('details');panel.id='tp-safety';panel.style.cssText='position:fixed;bottom:8px;right:8px;z-index:99999;background:#fff;color:#222;border:1px solid #888;border-radius:8px;padding:8px;max-width:min(340px,92vw);font:14px system-ui;box-shadow:0 2px 8px #0003';
  const summary=document.createElement('summary');summary.textContent='Project safety';panel.append(summary);
  const status=document.createElement('p');status.setAttribute('role','status');status.textContent='Ready; edits will be checkpointed';panel.append(status);
  const say=(s)=>{status.textContent=s;};
  function button(name,fn){const b=document.createElement('button');b.type='button';b.textContent=name;b.style.cssText='min-height:44px;padding:6px;margin:2px;color:#222;background:#eee;border:1px solid #aaa;border-radius:4px;cursor:pointer';b.onclick=()=>Promise.resolve().then(fn).catch(e=>say('Error: '+e.message));panel.append(b);return b;}
  function save(force=false){
    if(!host.stable())return Promise.reject(Error('Project switch in progress'));
    const fingerprint=host.fingerprint(),workspace=id;
    if(!force&&(fingerprint===last||pending?.fingerprint===fingerprint&&pending?.id===id))return queue;
    const marker={id:workspace,fingerprint};pending=marker;
    // Snapshot immediately; queue only the durable commits, not the capture itself.
    const captured=host.capture().then(cp=>({cp}),error=>({error}));
    const task=queue.catch(()=>{}).then(async()=>{const result=await captured;if(result.error)throw result.error;await checkpoint(db,workspace,result.cp);if(workspace===id){last=fingerprint;say('Checkpoint saved '+new Date().toLocaleTimeString());}});
    queue=task;task.then(()=>{if(pending===marker)pending=null;},e=>{if(pending===marker)pending=null;say('Checkpoint FAILED: '+e.message);});return task;
  }
  function schedule(){clearTimeout(timer);timer=setTimeout(()=>save().catch(()=>{}),350);}
  const offChange=host.onChange(schedule),offSession=host.onSession(()=>{clearTimeout(timer);id=crypto.randomUUID();last=null;schedule();});
  // Detect committed state changes that bypass state_save, but do not autosave the initial blank session.
  last=host.fingerprint();const poll=setInterval(()=>{if(!closed&&host.stable()&&host.fingerprint()!==last)save().catch(()=>{});},4000);
  const onHide=()=>{if(document.visibilityState==='hidden'&&host.stable()&&host.fingerprint()!==last)save().catch(()=>{});};document.addEventListener('visibilitychange',onHide);
  button('Checkpoint now',()=>save(true));
  button('Download project',async()=>{const cp=await host.capture();const blob=await pack(cp,host.Zip);const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='project.tplugins.zip';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);say('Download requested. Verify the file before relying on it.');});
  const input=document.createElement('input');input.type='file';input.accept='.zip';input.hidden=true;panel.append(input);
  input.onchange=async()=>{try{const file=input.files[0];if(!file)return;if(!confirm('Open only a trusted project. Tuesday games may contain executable scripts. Replace current editor contents after checkpointing?'))return;const cp=await unpack(file,host.Zip);if(host.stable())await save(true);else if(!confirm('The original project open did not finish. Continue without checkpointing this incomplete state?'))return;host.restore(cp);id=crypto.randomUUID();last=null;await save(true);}catch(e){say('Import failed: '+e.message);}finally{input.value='';}};
  button('Open project archive',()=>input.click());
  const recovery=document.createElement('div');panel.append(recovery);
  button('Recovery snapshots',async()=>{recovery.replaceChildren();for(const item of await list(db)){
    const section=document.createElement('div');const label=document.createElement('p');label.textContent=item.name;section.append(label);
    for(const cp of item.revisions){const b=document.createElement('button');b.textContent=new Date(cp.createdAt).toLocaleString();b.style.minHeight='44px';b.onclick=async()=>{try{if(!confirm('Checkpoint current work and restore this snapshot?'))return;if(host.stable())await save(true);else if(!confirm('The original project open did not finish. Continue without checkpointing this incomplete state?'))return;host.restore(cp);id=crypto.randomUUID();last=null;await save(true);}catch(e){say('Restore failed: '+e.message);}};section.append(b);}
    const del=document.createElement('button');del.textContent='Delete recovery set';del.onclick=async()=>{if(confirm('Permanently delete these local recovery snapshots?')){try{await remove(db,item.id);section.remove();}catch(e){say(e.message);}}};section.append(del);recovery.append(section);
  }});
  document.body.append(panel);
  return()=>{closed=true;clearTimeout(timer);clearInterval(poll);offChange();offSession();document.removeEventListener('visibilitychange',onHide);panel.remove();queue.catch(()=>{}).finally(()=>db.close());};
}};
