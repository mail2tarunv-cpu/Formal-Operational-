import {PLAYTEST_DEVICE} from './playtest.js';
import { TEST_MODE, qaCall } from './qaData.js';
import {supabase,check} from './client.js';

let keyPromise,registrationPromise;
const supported=()=>!PLAYTEST_DEVICE&&typeof window!=='undefined'&&'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
function decodeKey(base64) {
 const pad='='.repeat((4-base64.length%4)%4);
 const raw=atob((base64+pad).replace(/-/g,'+').replace(/_/g,'/'));
 return Uint8Array.from(raw,c=>c.charCodeAt(0));
}
export function preparePush(){
 if(TEST_MODE||!supported())return;
 if(!keyPromise)keyPromise=supabase.rpc('doodl_push_public_key').then(check).catch(()=>null).then(k=>{if(!k)keyPromise=null;return k});
 if(!registrationPromise)registrationPromise=navigator.serviceWorker.register('/sw.js',{scope:'/'}).then(()=>navigator.serviceWorker.ready).catch(()=>{registrationPromise=null;return null});
}
export async function pushStatus(userId){
 if(TEST_MODE)return qaCall('pushState',[]);
 if(PLAYTEST_DEVICE)return 'unavailable';
 if(!supported())return 'unavailable';
 if(Notification.permission==='denied')return 'blocked';
 preparePush();
 const key=await keyPromise;if(!key)return 'notconfigured';
 const reg=await registrationPromise,sub=await reg?.pushManager.getSubscription();
 if(Notification.permission!=='granted'||!sub)return 'off';
 const {data,error}=await supabase.from('push_subscriptions').select('endpoint').eq('user_id',userId).eq('endpoint',sub.endpoint).maybeSingle();
 return error||!data?'off':'on';
}
export async function enablePush(userId,timezone) {
 if(TEST_MODE)return qaCall('enablePush',[]);
 if(!supported())throw new Error('On iPhone, add Doodl to your Home Screen, then open it to enable alerts.');
 const permission=Notification.permission==='granted'?'granted':await Notification.requestPermission();
 if(permission!=='granted')throw new Error('Notification permission was not granted.');
 preparePush();const key=await keyPromise;
 if(!key)throw new Error('Phone alerts are not ready yet.');
 const registration=await registrationPromise;
 if(!registration)throw new Error('Could not register this device for notifications.');
 const previous=await registration.pushManager.getSubscription();
 const subscription=previous||await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:decodeKey(key)});
 const json=subscription.toJSON();
 const {error}=await supabase.from('push_subscriptions').upsert({
  endpoint:json.endpoint,user_id:userId,p256dh:json.keys.p256dh,auth:json.keys.auth,
  timezone:timezone||Intl.DateTimeFormat().resolvedOptions().timeZone||'America/New_York',
  foreground:!document.hidden,last_seen_at:new Date().toISOString()
 },{onConflict:'endpoint'});
 if(error)throw error;
 return true;
}
export async function disablePush(userId){
 if(TEST_MODE)return qaCall('disablePush',[]);
 if(PLAYTEST_DEVICE)return;
 const reg=await navigator.serviceWorker.getRegistration('/');
 const sub=await reg?.pushManager.getSubscription();
 if(!sub)return;
 const {error}=await supabase.from('push_subscriptions').delete().eq('endpoint',sub.endpoint).eq('user_id',userId);
 if(error)throw error;
 await sub.unsubscribe();
}
export async function pushPresence(userId,foreground=!document.hidden){
 if(TEST_MODE||!supported()||Notification.permission!=='granted')return;
 try{const reg=await navigator.serviceWorker.getRegistration('/'),sub=await reg?.pushManager.getSubscription();if(!sub)return;await supabase.from('push_subscriptions').update({foreground,last_seen_at:new Date().toISOString()}).eq('user_id',userId).eq('endpoint',sub.endpoint)}catch{}
}
export const DEFAULT_PUSH_PREFS={messages:true,reminders:true,drawing_updates:true,quiet_hours:true};
export async function getPushPreferences(userId){
 if(TEST_MODE)return {...DEFAULT_PUSH_PREFS};
 const row=check(await supabase.from('doodl_notification_preferences').select('messages,reminders,drawing_updates,quiet_hours').eq('user_id',userId).maybeSingle());
 return {...DEFAULT_PUSH_PREFS,...row};
}
export async function setPushPreferences(userId,prefs){
 if(TEST_MODE)return prefs;
 check(await supabase.from('doodl_notification_preferences').upsert({user_id:userId,...prefs},{onConflict:'user_id'}));return prefs;
}
