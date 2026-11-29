// Adapter for Kirilllive/tuesday-js commit fce9b24c20c5a9c124753cc8daa314f7af88ddc8.
// These global lexical bindings are supplied by the editor's classic script.
import {makeCheckpoint,validateCheckpoint} from './project.js';
import {record,step} from './history.js';
export function createTuesday1Host(){
  if(typeof story_script==='undefined'||typeof project_files==='undefined'||typeof state_save!=='function'||typeof JSZip==='undefined'||typeof update_novel!=='function')throw Error('Unsupported Tuesday 1 editor');
  const listeners=new Set(); const sessions=new Set();
  let restoring=false,initializing=0,stable=true;
  const original={save:window.state_save,back:window.state_back,newNovel:window.new_novel,nativeSave:window.save_file};
  const emit=()=>{if(!restoring&&!initializing)for(const fn of listeners)fn();};
  window.new_novel=function(...args){stable=false;initializing++;try{return original.newNovel.apply(this,args);}finally{initializing--;}};
  window.state_save=function(){
    const next=record(back_up,state_num,JSON.stringify(story_script));back_up=next.history;state_num=next.cursor;not_save=true;emit();
  };
  window.state_back=function(n){
    const next=step(back_up,state_num,n);if(next.snapshot===null)return;
    state_num=next.cursor;story_script=JSON.parse(next.snapshot);not_save=true;
    update_novel();emit();
  };
  window.save_file=async function(){
    const text=JSON.stringify(story_script), name=String(getName()).replace(/\.json$/i,'').replace(/[^\p{L}\p{N}_-]+/gu,'_')||'project';
    if(typeof window.showSaveFilePicker==='function'&&window.self===window.top){
      try{
        const file=await window.showSaveFilePicker({suggestedName:name+'.json',types:[{description:'Tuesday JSON',accept:{'application/json':['.json']}}]});
        const writer=await file.createWritable();try{await writer.write(text);await writer.close();}catch(e){try{await writer.abort();}catch{}throw e;}
        if(JSON.stringify(story_script)===text)not_save=false;
      }catch(e){if(e.name!=='AbortError')alert('Save failed: '+e.message);}
    }else{
      const url=URL.createObjectURL(new Blob([text],{type:'application/json'}));download_files(name+'.json',url);setTimeout(()=>URL.revokeObjectURL(url),30000);
      // Browser download completion is not observable. Keep dirty state conservative.
    }
  };
  const session=()=>{stable=true;if(!restoring)for(const fn of sessions)fn();};
  document.addEventListener('tue_story_open',session);document.addEventListener('tue_story_new',session);
  const getName=()=>typeof name_file==='string'?name_file:(typeof story_script.parameters?.title==='string'?story_script.parameters.title:Object.values(story_script.parameters?.title||{})[0])||'project';
  return {
    capabilities:['project.snapshot','project.restore','history','archive'],Zip:JSZip,
    name:getName, stable:()=>stable&&!restoring&&!initializing,
    onChange(fn){listeners.add(fn);return()=>listeners.delete(fn);},onSession(fn){sessions.add(fn);return()=>sessions.delete(fn);},
    fingerprint(){return JSON.stringify(story_script)+'\n'+JSON.stringify(project_files);},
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
      stable=true;for(const a of previous.files)URL.revokeObjectURL(a[1]);
    },
    dispose(){window.save_file=original.nativeSave;window.state_save=original.save;window.state_back=original.back;window.new_novel=original.newNovel;document.removeEventListener('tue_story_open',session);document.removeEventListener('tue_story_new',session);listeners.clear();sessions.clear();}
  };
}
