import test from 'node:test';
import assert from 'node:assert/strict';
import {record,step} from '../src/history.js';
import {makeCheckpoint,validateCheckpoint,checkPath,pack,unpack} from '../src/project.js';
import {Registry} from '../src/registry.js';
const story=()=>({parameters:{languares:['en'],title:{en:'test'}},blocks:{intro:[1,2,3]}});
const asset=(path,data)=>({path,blob:new Blob([data]),type:'text/plain'});
test('snapshots clone story and keep asset bytes',async()=>{const s=story();const cp=makeCheckpoint({story:s,assets:[asset('art/a.png','abc')]});s.blocks.intro[0]=99;assert.equal(cp.story.blocks.intro[0],1);assert.equal(await cp.assets[0].blob.text(),'abc');});
test('reject invalid paths, duplicate assets and format mismatch',()=>{for(const p of ['../a','/a','x/../a','a\\b','C:/a','a//b',''])assert.throws(()=>checkPath(p));assert.throws(()=>makeCheckpoint({story:story(),assets:[asset('a','one'),asset('a','two')]}),/Duplicate/);assert.throws(()=>validateCheckpoint({version:99}),/Unsupported/);});
test('history preserves redo when no-op and discards redo on edit',()=>{assert.deepEqual(record(['c','b','a'],1,'b'),{history:['c','b','a'],cursor:1});assert.deepEqual(record(['c','b','a'],1,'d'),{history:['d','b','a'],cursor:0});assert.deepEqual(step(['c','b','a'],0,1),{cursor:1,snapshot:'b'});assert.equal(record(['c','b','a'],0,'d',2).history.length,2);});
test('registry rejects unsupported capabilities and cleans up',async()=>{let n=0;const r=new Registry({capabilities:['a']});const p={id:'x',apiVersion:1,requires:['a'],activate:()=>{n++;return()=>n--;}};await r.enable(p);assert.equal(n,1);await assert.rejects(()=>r.enable(p),/Already/);await assert.rejects(()=>r.enable({...p,id:'y',requires:['b']}),/Missing/);await r.disable('x');assert.equal(n,0);});
// Test the manifest/asset contract through a ZIP-shaped in-memory fake, not real ZIP compression.
class FakeZip {
  files=new Map();
  file(name,v){if(arguments.length>1){this.files.set(name,v);return this;}const x=this.files.get(name);return x===undefined?null:{async:async kind=>kind==='string'?x:x instanceof Blob?new Uint8Array(await x.arrayBuffer()):x};}
  async generateAsync(){const blob=new Blob([]);blob.files=this.files;blob.arrayBuffer=async()=>Object.assign(new ArrayBuffer(0),{files:blob.files});return blob;}
  async loadAsync(blob){this.files=blob.files;return this;}
}
test('archive roundtrip preserves nested assets with equal basenames',async()=>{const cp=makeCheckpoint({story:story(),assets:[asset('art/a.png','one'),asset('other/a.png','two')]});const z=await pack(cp,FakeZip);const restored=await unpack(z,FakeZip);assert.deepEqual(restored.story,cp.story);assert.deepEqual(await Promise.all(restored.assets.map(a=>a.blob.text())),['one','two']);});
test('archive rejects missing bytes and wrong size',async()=>{const cp=makeCheckpoint({story:story(),assets:[asset('a','x')]});const z=await pack(cp,FakeZip);z.files.set('assets/0',new Blob(['xxx']));await assert.rejects(()=>unpack(z,FakeZip),/size mismatch/);z.files.delete('assets/0');await assert.rejects(()=>unpack(z,FakeZip),/Missing asset/);});
