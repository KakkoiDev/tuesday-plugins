import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {makeCheckpoint,pack,unpack} from '../src/project.js';
const require=createRequire(import.meta.url);
const Zip=require(process.env.JSZIP_PATH||'jszip');
test('REL-06: actual JSZip archive round trip with Unicode filenames, binary data and nested assets',async()=>{
 const story={parameters:{languares:['ja','en'],title:{ja:'物語'}},start:[{text:'こんにちは'}]};
 const bytes=new Uint8Array([0,255,1,128,42]);
 const cp=makeCheckpoint({story,assets:[{path:'画像/猫.png',blob:new Blob([bytes],{type:'image/png'})},{path:'other/猫.png',blob:new Blob(['other'])}]});
 const z=await pack(cp,Zip);assert.ok(z.size>0);
 // Browser JSZip supports Blob input, Node JSZip expects a typed array; production decoder uses a typed array for both.
 const restored=await unpack(z,Zip);assert.deepEqual(restored.story,story);assert.deepEqual(new Uint8Array(await restored.assets[0].blob.arrayBuffer()),bytes);assert.equal(await restored.assets[1].blob.text(),'other');
});
