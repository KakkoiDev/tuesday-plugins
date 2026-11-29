// Atomic IndexedDB writes. Per-workspace snapshots avoid cross-project overwrite.
const DB='tuesday-plugins-v1'; const STORE='checkpoints';
export const KEEP=3;
export function openDB() {
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open(DB,1);
    req.onupgradeneeded=()=>req.result.createObjectStore(STORE,{keyPath:'id'});
    req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error('Storage upgrade blocked by another tab'));
  });
}
function transaction(db,mode,fn){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(STORE,mode);let result;
    tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(tx.error||Error('Storage write failed'));tx.onabort=()=>reject(tx.error||Error('Storage transaction aborted'));
    try{fn(tx.objectStore(STORE),v=>{result=v;});}catch(e){tx.abort();reject(e);}
  });
}
export async function checkpoint(db,id,cp){
  return transaction(db,'readwrite',(s)=>{
    const r=s.get(id);r.onsuccess=()=>s.put({id,name:cp.name,updatedAt:cp.createdAt,revisions:[cp,...(r.result?.revisions||[])].slice(0,KEEP)});
  });
}
export function list(db){return transaction(db,'readonly',(s,set)=>{const r=s.getAll();r.onsuccess=()=>set(r.result.sort((a,b)=>b.updatedAt-a.updatedAt));});}
export function remove(db,id){return transaction(db,'readwrite',s=>s.delete(id));}
