// Adapter for Kirilllive/tuesday-js commit fce9b24c20c5a9c124753cc8daa314f7af88ddc8.
// These global lexical bindings are supplied by the editor's classic script.
import {makeCheckpoint,validateCheckpoint} from './project.js';
import {record,step} from './history.js';
import {stageFolder,readFolderProject} from './folder.js';
export function createTuesday1Host(){
  if(typeof story_script==='undefined'||typeof project_files==='undefined'||typeof state_save!=='function'||typeof JSZip==='undefined'||typeof update_novel!=='function')throw Error('Unsupported Tuesday 1 editor');
  const listeners=new Set(); const sessions=new Set();
  let restoring=false,initializing=0,stable=true,epoch=0,saving=false;
  const original={save:window.state_save,back:window.state_back,newNovel:window.new_novel,nativeSave:window.save_file};
  const emit=()=>{if(!restoring&&!initializing)for(const fn of listeners)fn();};
  window.new_novel=function(...args){epoch++;stable=false;initializing++;try{return original.newNovel.apply(this,args);}finally{initializing--;}};
  window.state_save=function(){
    const next=record(back_up,state_num,JSON.stringify(story_script));back_up=next.history;state_num=next.cursor;not_save=true;emit();
  };
  window.state_back=function(n){
    const next=step(back_up,state_num,n);if(next.snapshot===null)return;
    state_num=next.cursor;story_script=JSON.parse(next.snapshot);not_save=true;
    update_novel();emit();
  };
  window.save_file=async function(){
    if(saving){alert('A save is already in progress');return;}
    const savedEpoch=epoch, text=JSON.stringify(story_script), name=String(getName()).replace(/\.json$/i,'').replace(/[^\p{L}\p{N}_-]+/gu,'_')||'project';
    saving=true;
    try{
    if(typeof window.showSaveFilePicker==='function'&&window.self===window.top){
      try{
        const file=await window.showSaveFilePicker({suggestedName:name+'.json',types:[{description:'Tuesday JSON',accept:{'application/json':['.json']}}]});
        const writer=await file.createWritable();try{await writer.write(text);await writer.close();}catch(e){try{await writer.abort();}catch{}throw e;}
        if(epoch===savedEpoch&&JSON.stringify(story_script)===text)not_save=false;
      }catch(e){if(e.name!=='AbortError')alert('Save failed: '+e.message);}
    }else{
      const url=URL.createObjectURL(new Blob([text],{type:'application/json'}));download_files(name+'.json',url);setTimeout(()=>URL.revokeObjectURL(url),30000);
      // Browser download completion is not observable. Keep dirty state conservative.
    }
    }finally{saving=false;}
  };
  const session=()=>{epoch++;stable=true;if(!restoring)for(const fn of sessions)fn();};
  document.addEventListener('tue_story_open',session);document.addEventListener('tue_story_new',session);
  const getName=()=>typeof name_file==='string'?name_file:(typeof story_script.parameters?.title==='string'?story_script.parameters.title:Object.values(story_script.parameters?.title||{})[0])||'project';
  const stagedNewFolders=new WeakMap();
  function swapAssets(assets,root){
    const next=[];
    try{for(const a of assets)next.push([a.path,URL.createObjectURL(a.blob),a.type]);}catch(e){for(const a of next)URL.revokeObjectURL(a[1]);throw e;}
    const previous=project_files;project_files=next;countBytes=assets.reduce((n,a)=>n+a.blob.size,0);wf=root;epoch++;
    for(const a of previous)URL.revokeObjectURL(a[1]);not_save=true;emit();
  }
  const host={
    capabilities:['project.snapshot','project.restore','history','archive'],Zip:JSZip,
    name:getName, stable:()=>stable&&!restoring&&!initializing,
    onChange(fn){listeners.add(fn);return()=>listeners.delete(fn);},onSession(fn){sessions.add(fn);return()=>sessions.delete(fn);},
    fingerprint(){return JSON.stringify(story_script)+'\n'+JSON.stringify(project_files);},
    guardSwitch(guard){
      let generation=0;
      const fileChange=async e=>{
        if(e.target!==img_file||!e.target.files?.length)return;
        e.stopImmediatePropagation();const serial=++generation,mode=load_new;
        try{
          const staged=stageFolder(e.target.files), field=document.getElementById('project_foler');
          // Selecting assets for a new-project dialog must not modify the old project.
          if(mode&&field&&document.getElementById('new_title')){stagedNewFolders.set(field,staged);field.value=staged.root;return;}
          if(mode){
            if(!confirm('Replace this project’s working-folder assets? A recovery checkpoint will be created first.'))return;
            await guard(()=>{if(serial!==generation)throw Error('Folder selection changed; retry');swapAssets(staged.assets,staged.root);if(field?.isConnected)field.value=staged.root;});
            return;
          }
          if(!staged.projects.length)throw Error('No project JSON found in this folder');
          const name=await chooseProject(staged.projects.map(x=>x.name));if(!name)return;
          const cp=await readFolderProject(staged,name);
          if(serial!==generation)return;
          await guard(()=>{if(serial!==generation)throw Error('Folder selection changed; retry');host.restore(cp);wf=staged.root;session();});
        }catch(e){alert('Folder not opened: '+e.message);}
      };
      const newClick=e=>{
        const el=e.target.closest?.('[onclick]');
        if(el?.getAttribute('onclick')!=='scen_editor_apply();open_tool();new_novel();create_project();')return;
        e.preventDefault();e.stopImmediatePropagation();
        const field=document.getElementById('project_foler'),staged=field&&stagedNewFolders.get(field);
        guard(()=>{if(!el.isConnected)throw Error('Project dialog closed; retry');scen_editor_apply();open_tool();new_novel();swapAssets(staged?.assets||[],staged?.root);create_project();});
      };
      document.addEventListener('change',fileChange,true);document.addEventListener('click',newClick,true);
      return()=>{document.removeEventListener('change',fileChange,true);document.removeEventListener('click',newClick,true);};
    },
    async capture(){
      if(!stable||restoring||initializing)throw Error('Project switch is incomplete; finish opening or creating the project first');
      const story=structuredClone(story_script),name=getName();
      // Start reads before yielding so a subsequent folder change does not replace the list.
      const rows=project_files.map(r=>[...r]);
      const assets=await Promise.all(rows.map(async ([path,url,type])=>{const r=await fetch(url);if(!r.ok)throw Error('Cannot read '+path);return {path,type,blob:await r.blob()};}));
      return makeCheckpoint({story,name,assets});
    },
    restore(cp){
      validateCheckpoint(cp);
      const previous={story:story_script,files:project_files,history:back_up,cursor:state_num,dirty:not_save,name:name_file,lang:languare,bytes:countBytes};
      const next=[];restoring=true;
      try{
        for(const a of cp.assets)next.push([a.path,URL.createObjectURL(a.blob),a.type]);
        if(typeof scene_screen!=='undefined'&&scene_screen){scen_edit_update(false);open_tool();}
        story_script=structuredClone(cp.story);project_files=next;name_file=String(cp.name).replace(/\.json$/i,'')+'.json';languare=story_script.parameters.languares[0];countBytes=cp.assets.reduce((n,a)=>n+a.blob.size,0);
        back_up=[JSON.stringify(story_script)];state_num=0;not_save=true;update_novel();
      }catch(e){
        for(const a of next)URL.revokeObjectURL(a[1]);
        story_script=previous.story;project_files=previous.files;back_up=previous.history;state_num=previous.cursor;not_save=previous.dirty;name_file=previous.name;languare=previous.lang;countBytes=previous.bytes;
        try{update_novel();}catch{}throw e;
      }finally{restoring=false;}
      epoch++;stable=true;for(const a of previous.files)URL.revokeObjectURL(a[1]);
    },
    dispose(){window.save_file=original.nativeSave;window.state_save=original.save;window.state_back=original.back;window.new_novel=original.newNovel;document.removeEventListener('tue_story_open',session);document.removeEventListener('tue_story_new',session);listeners.clear();sessions.clear();}
  };
  return host;
}

function chooseProject(names){
  if(names.length===1)return Promise.resolve(names[0]);
  return new Promise(resolve=>{
    const dialog=document.createElement('dialog'),form=document.createElement('form');form.method='dialog';
    const label=document.createElement('label');label.textContent='Choose a project file ';const select=document.createElement('select');
    for(const name of names){const o=document.createElement('option');o.value=name;o.textContent=name;select.append(o);}
    label.append(select);const open=document.createElement('button');open.value='open';open.textContent='Open';const cancel=document.createElement('button');cancel.value='cancel';cancel.textContent='Cancel';form.append(label,open,cancel);dialog.append(form);document.body.append(dialog);
    dialog.addEventListener('close',()=>{const result=dialog.returnValue==='open'?select.value:null;dialog.remove();resolve(result);},{once:true});dialog.showModal();
  });
}
