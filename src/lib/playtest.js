// Desktop playtest devices share the origin, not their guest sessions.
export const PLAYTEST_DEVICES=Object.freeze(['a','b','c']);
export function getPlaytestDevice(search=''){
 const slot=new URLSearchParams(search).get('device');
 return PLAYTEST_DEVICES.includes(slot)?slot:null;
}
export function isPlaytestDashboard(search=''){
 const p=new URLSearchParams(search);
 return p.get('playtest')==='1'&&!getPlaytestDevice(search);
}
// Old sample-mode bookmarks now open the same real app, preserving other parameters.
export function retireSampleRoute(href){
 const url=new URL(href);
 if(url.searchParams.has('test')){
  for(const key of ['test','empty','joined'])url.searchParams.delete(key);
 }
 return url.href;
}
export function deviceAuthOptions(slot){
 return PLAYTEST_DEVICES.includes(slot)?{storageKey:'doodl-playtest-auth-'+slot,detectSessionInUrl:false}:{};
}
export function scopedStorage(storage,slot){
 const prefix=PLAYTEST_DEVICES.includes(slot)?'doodl-playtest-'+slot+':':'';
 return {getItem:key=>storage.getItem(prefix+key),setItem:(key,value)=>storage.setItem(prefix+key,value),removeItem:key=>storage.removeItem(prefix+key)};
}
export function deviceUrl(slot){
 if(!PLAYTEST_DEVICES.includes(slot))throw Error('Unknown playtest device');
 return '/?device='+slot;
}
const search=typeof window!=='undefined'?window.location.search:'';
export const PLAYTEST_DEVICE=getPlaytestDevice(search);
export const appStorage=typeof window!=='undefined'?scopedStorage({getItem:k=>window.localStorage.getItem(k),setItem:(k,v)=>window.localStorage.setItem(k,v),removeItem:k=>window.localStorage.removeItem(k)},PLAYTEST_DEVICE):null;
export const appSessionStorage=typeof window!=='undefined'?scopedStorage({getItem:k=>window.sessionStorage.getItem(k),setItem:(k,v)=>window.sessionStorage.setItem(k,v),removeItem:k=>window.sessionStorage.removeItem(k)},PLAYTEST_DEVICE):null;
