import test from 'node:test';
import assert from 'node:assert/strict';
import { Registry } from '../src/registry.js';
import { makeCheckpoint,pack,unpack } from '../src/project.js';
import { CheckpointQueue } from '../src/checkpoint-queue.js';
const story={parameters:{languares:['en'],title:{en:'Story'}},intro:[{text:'Hello'}]};
const cp=()=>makeCheckpoint({story,assets:[{path:'art/a.png',blob:new Blob(['abc'])}]});
class Zip {
 files=new Map(); file(n,v){if(arguments.length===2){this.files.set(n,v);return this;}const x=this.files.get(n);return x===undefined?null:{async:async t=>t==='string'?x:x instanceof Blob?new Uint8Array(await x.arrayBuffer()):x};}
 async generateAsync(){const b=new Blob([]);b.files=this.files;b.arrayBuffer=async()=>Object.assign(new ArrayBuffer(0),{files:b.files});return b;} async loadAsync(b){this.files=b.files;return this;}
}
test('REL-06: same-size asset corruption is detected',async()=>{const z=await pack(cp(),Zip);z.files.set('assets/0',new Blob(['xyz']));await assert.rejects(unpack(z,Zip),/integrity|hash/i);});
test('EXT-01: concurrent enable runs activation at most once',async()=>{const r=new Registry({capabilities:[]});let calls=0,release;const wait=new Promise(x=>release=x);const plugin={id:'one',apiVersion:1,activate:async()=>{calls++;await wait;}};const a=r.enable(plugin);const b=r.enable(plugin);const outcome=Promise.allSettled([a,b]);release();const results=await outcome;assert.equal(calls,1);assert.equal(results.filter(x=>x.status==='fulfilled').length,1);});
test('REL-04: stale write completion never reports success for a different project',async()=>{let release,started;const gate=new Promise(x=>release=x),entered=new Promise(x=>started=x);const q=new CheckpointQueue({id:'a',fingerprint:()=> 'same',capture:async()=>cp(),write:async()=>{started();await gate;}});const p=q.save();await entered;q.reset('b');release();assert.equal(await p,false);assert.equal(q.isCurrent(),false);});
test('REL-06: checkpoint metadata is validated',()=>{assert.throws(()=>makeCheckpoint({story,assets:[],name:{bad:true},createdAt:NaN}),/metadata/i);});

import {stageFolder,readFolderProject} from '../src/folder.js';
const file=(path,contents,type='')=>{const f=new Blob([contents],{type});Object.defineProperty(f,'webkitRelativePath',{value:'Novel/'+path});return f;};
test('REL-02: folder selection is staged and JSON validated before replacing project',async()=>{
 const original=structuredClone(story),staged=stageFolder([file('novel.json',JSON.stringify(story)),file('art/a.png','image')]);
 const restored=await readFolderProject(staged,'novel.json');assert.deepEqual(restored.story,story);assert.equal(await restored.assets[1].blob.text(),'image');assert.deepEqual(story,original);
 await assert.rejects(readFolderProject(stageFolder([file('novel.json','not JSON')]),'novel.json'),/Invalid project JSON/);
 await assert.rejects(readFolderProject(stageFolder([file('novel.json','{}')]),'novel.json'),/Invalid Tuesday/);
});
test('REL-07: normalized native asset paths must not collide',()=>{assert.throws(()=>stageFolder([file('a.mp3','one'),file('a.MP3','two')]),/collision/);assert.throws(()=>stageFolder([file('../escape','x')]),/Unsafe/);});
test('REL-02: missing or ambiguous projects require explicit selection',async()=>{const staged=stageFolder([file('a.json',JSON.stringify(story)),file('b.json',JSON.stringify(story))]);assert.equal(staged.projects.length,2);await assert.rejects(readFolderProject(staged,'missing.json'),/not found/);});
