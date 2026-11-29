// Host-independent checkpoint and portable archive model. No Tuesday internals here.
export const FORMAT = 'tuesday-plugins/project';
export const VERSION = 1;
export const MANIFEST = 'manifest.json';
export const MAX_ASSETS = 10000;
export const MAX_BYTES = 512 * 1024 * 1024;
export function assertStory(story) {
  if (!story || typeof story !== 'object' || Array.isArray(story) || !story.parameters || typeof story.parameters !== 'object' || Array.isArray(story.parameters)) throw Error('Invalid Tuesday 1 story parameters');
  if (!Array.isArray(story.parameters.languares) || !story.parameters.languares.length) throw Error('Missing Tuesday 1 story languages');
  return story;
}
export function checkPath(path) {
  if (typeof path !== 'string' || !path || path.startsWith('/') || path.includes('\\') || /[\x00-\x1f]/.test(path) || path.split('/').some(p => !p || p === '.' || p === '..') || /^[a-z]:/i.test(path)) throw Error('Unsafe asset path: '+path);
  return path;
}
export function validateCheckpoint(cp) {
  if (cp?.format !== FORMAT || cp.version !== VERSION || cp.engine !== 'tuesday-1') throw Error('Unsupported project format or engine');
  if (typeof cp.name !== 'string' || !cp.name.trim() || !Number.isSafeInteger(cp.createdAt) || cp.createdAt < 0) throw Error('Invalid checkpoint metadata');
  assertStory(cp.story);
  if (!Array.isArray(cp.assets) || cp.assets.length > MAX_ASSETS) throw Error('Invalid asset list');
  const seen = new Set(); let bytes=0;
  for (const a of cp.assets) {
    checkPath(a.path);
    if (seen.has(a.path)) throw Error('Duplicate asset: '+a.path);
    seen.add(a.path);
    if (!(a.blob instanceof Blob)) throw Error('Missing asset contents: '+a.path);
    bytes+=a.blob.size;
    if (bytes > MAX_BYTES) throw Error('Project exceeds starter pack 512 MiB limit');
  }
  return cp;
}
export function makeCheckpoint({story,assets,name='project',createdAt=Date.now()}) {
  return validateCheckpoint({format:FORMAT,version:VERSION,engine:'tuesday-1',name,createdAt,story:structuredClone(story),assets:assets.map(a=>({path:a.path,blob:a.blob,type:a.type||a.blob.type||''}))});
}
async function hash(bytes) {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
}
// JSZip is supplied by the host; no bundled upstream code or external dependencies.
export async function pack(cp, Zip) {
  validateCheckpoint(cp);
  const zip = new Zip();
  const manifest = {...cp,integrity:'sha256',assets:[]};
  for (let i=0;i<cp.assets.length;i++) {
    const a=cp.assets[i],bytes=new Uint8Array(await a.blob.arrayBuffer());
    const entry=`assets/${i}`;
    manifest.assets.push({path:a.path,type:a.type,entry,size:bytes.length,sha256:await hash(bytes)});
    zip.file(entry,bytes);
  }
  zip.file(MANIFEST, JSON.stringify(manifest));
  return zip.generateAsync({type:'blob',compression:'STORE'});
}
export async function unpack(blob, Zip) {
  if (blob.size > MAX_BYTES + 16*1024*1024) throw Error('Archive too large');
  const zip=await new Zip().loadAsync(await blob.arrayBuffer());
  const entry=zip.file(MANIFEST);
  if (!entry) throw Error('Missing project manifest');
  // JSZip does not guarantee a bounded inflate; only open projects you trust.
  const manifest=JSON.parse(await entry.async('string'));
  if (manifest.format!==FORMAT || manifest.version!==VERSION || manifest.engine!=='tuesday-1') throw Error('Unsupported archive format');
  if (manifest.integrity !== undefined && manifest.integrity !== 'sha256') throw Error('Unsupported archive integrity format');
  assertStory(manifest.story);
  if (!Array.isArray(manifest.assets)||manifest.assets.length>MAX_ASSETS) throw Error('Invalid asset manifest');
  let bytes=0; const assets=[]; const paths=new Set();
  for (const [i,a] of manifest.assets.entries()) {
    checkPath(a.path);
    if (paths.has(a.path)||a.entry!==`assets/${i}`||!Number.isSafeInteger(a.size)||a.size<0) throw Error('Invalid asset entry');
    paths.add(a.path); bytes+=a.size;
    if(bytes>MAX_BYTES) throw Error('Declared assets too large');
    const f=zip.file(a.entry); if(!f) throw Error('Missing asset: '+a.path);
    const data=await f.async('uint8array'); if(data.byteLength!==a.size) throw Error('Asset size mismatch: '+a.path);
    if (manifest.integrity === 'sha256' && (!/^[0-9a-f]{64}$/.test(a.sha256) || await hash(data)!==a.sha256)) throw Error('Asset integrity check failed: '+a.path);
    assets.push({path:a.path,type:a.type,blob:new Blob([data],{type:a.type||''})});
  }
  return validateCheckpoint({...manifest,assets});
}
