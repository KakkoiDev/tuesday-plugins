// Extends the existing snapshot semantics without changing native story format.
export function record(history, cursor, snapshot, limit=100) {
  if (!Number.isInteger(limit)||limit<2) throw Error('Invalid history limit');
  const next=history.slice(cursor);
  if(next[0]===snapshot) return {history:[...history],cursor};
  return {history:[snapshot,...next].slice(0,limit),cursor:0};
}
export function step(history,cursor,delta){
  if(!history.length) return {cursor:0,snapshot:null};
  const i=Math.max(0,Math.min(history.length-1,cursor+delta));return {cursor:i,snapshot:history[i]};
}
