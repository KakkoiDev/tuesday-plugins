// Stage native browser folder inputs without touching the current editor.
import {assertStory,checkPath,makeCheckpoint,MAX_BYTES,MAX_ASSETS} from './project.js';
export function stageFolder(files){
  const input=Array.from(files);if(!input.length)throw Error('Empty folder selection');
  if(input.length>MAX_ASSETS)throw Error('Too many files');
  const root=input[0].webkitRelativePath.split('/')[0];if(!root)throw Error('Missing folder path');
  const assets=[],projects=[],seen=new Set();let bytes=0;
  for(const f of input){
    const prefix=root+'/';if(!f.webkitRelativePath.startsWith(prefix))throw Error('Multiple folder roots');
    const original=checkPath(f.webkitRelativePath.slice(prefix.length));
    // Tuesday 1 strips .mp3 and .MP3 from its internal asset keys. Reject collisions rather than silently selecting a file.
    const path=checkPath(original.replace('.mp3','').replace('.MP3',''));
    if(seen.has(path))throw Error('Asset key collision: '+path);seen.add(path);
    bytes+=f.size;if(bytes>MAX_BYTES)throw Error('Folder exceeds 512 MiB limit');
    assets.push({path,type:f.type,blob:f});
    if(!original.includes('/')&&/\.json$/i.test(original))projects.push({name:original,file:f});
  }
  return {root:root+'/',assets,projects};
}
export async function readFolderProject(staged,name){
  const item=staged.projects.find(x=>x.name===name);if(!item)throw Error('Project JSON not found');
  let story;try{story=JSON.parse(await item.file.text());}catch{throw Error('Invalid project JSON');}
  assertStory(story);
  return makeCheckpoint({story,assets:staged.assets,name});
}
