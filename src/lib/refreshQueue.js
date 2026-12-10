// Collapse redundant reads. Mutations may request one trailing refresh so data
// written during an existing request is not missed. Independent rooms never block each other.
export function createRefreshQueue(){
 const active=new Map();
 return {run(key,task,fresh=false){
  const existing=active.get(key);
  if(existing){
   if(!fresh)return existing.promise;
   if(!existing.trailing)existing.trailing=existing.promise.catch(()=>{}).then(()=>this.run(key,task,false));
   return existing.trailing;
  }
  const entry={promise:null,trailing:null};
  entry.promise=Promise.resolve().then(task).finally(()=>{if(active.get(key)===entry)active.delete(key)});
  active.set(key,entry);return entry.promise;
 }};
}
export const roomNeedsRefresh=screen=>['room','prompt','draw','doodle','galleryround','grouprank','duoboard','month'].includes(screen);
