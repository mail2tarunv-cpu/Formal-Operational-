import {useCallback,useEffect,useRef,useState} from 'react';
import {supabase,check} from './client.js';
import {createRefreshQueue} from './refreshQueue.js';

export function notificationLabel(n,chats=[],friends=[],invites=[]){
 const chat=chats.find(c=>c.circle_id===n.circle_id);
 const friend=friends.find(f=>f.friend_id===n.actor_id);
 const invite=invites.find(i=>i.circle_id===n.circle_id);
 const name=friend?.display_name||invite?.inviter_name||(chat?.last_sender_id===n.actor_id?chat.last_sender_name:null)||'A friend';
 const room=chat?(chat.kind==='duo'?(chat.other_name||chat.name):chat.name):invite?.name||'Doodl';
 const titles={message:name+' sent a message',friend:name+' added you',invite:name+' invited you',submitted:name+' finished drawing',vote:'Time to vote',reveal:'Your doodle is ready!',prompt:'Time to draw',comment:name+' commented on your drawing',reaction:name+' reacted to your drawing'};
 return {title:titles[n.kind]||'New activity',subtitle:n.kind==='friend'?'Start a chat':room};
}
export function suppressBanner(event,screen,groupId){
 return screen==='activity'||(screen==='room'&&event.circle_id===groupId&&['message','submitted','vote','prompt','reveal'].includes(event.kind));
}
export function useActivity({userId,screen,groupId,ready,modal,refresh}){
 const [events,setEvents]=useState([]),[loaded,setLoaded]=useState(false),[error,setError]=useState(false),[banner,setBanner]=useState(null);
 const seen=useRef(new Set()),pending=useRef([]),initialized=useRef(false),timer=useRef(null),refreshRef=useRef(refresh),loadRef=useRef(null),seq=useRef(0),account=useRef(userId);
 refreshRef.current=refresh;account.current=userId;
 const queue=useRef(null);if(!queue.current)queue.current=createRefreshQueue();
 const lastSync=useRef({account:null,time:0});
 const load=useCallback(async(sync=false)=>{
  if(!userId)return;
  return queue.current.run('activity:'+userId,async()=>{
  const request=++seq.current;
  try{
   if(sync&&(lastSync.current.account!==userId||Date.now()-lastSync.current.time>=30000)){
    lastSync.current={account:userId,time:Date.now()};await supabase.rpc('sync_doodl_round_notices').then(check).catch(()=>{});
   }
   const rows=check(await supabase.from('doodl_notifications').select('*').eq('recipient_id',userId).order('created_at',{ascending:false}).limit(150));
   if(account.current!==userId||request!==seq.current)return;
   if(initialized.current){for(const row of [...rows].reverse())if(!seen.current.has(row.id)&&!row.read_at){if(row.kind==='message')pending.current=pending.current.filter(n=>n.kind!=='message'||n.circle_id!==row.circle_id);pending.current.push(row)}}
   rows.forEach(row=>seen.current.add(row.id));initialized.current=true;setEvents(rows);setLoaded(true);setError(false);
  }catch{if(account.current===userId&&request===seq.current){setError(true);setLoaded(true)}}
  },true);
 },[userId]);
 loadRef.current=load;
 const mark=useCallback(async(ids)=>{
  if(!userId||!ids.length)return;
  const readAt=new Date().toISOString();
  try{check(await supabase.from('doodl_notifications').update({read_at:readAt}).eq('recipient_id',userId).in('id',ids).is('read_at',null));if(account.current===userId)setEvents(old=>old.map(n=>ids.includes(n.id)?{...n,read_at:n.read_at||readAt}:n))}
  catch{loadRef.current?.()}
 },[userId]);
 useEffect(()=>{
  seen.current.clear();pending.current=[];initialized.current=false;setEvents([]);setBanner(null);setLoaded(false);setError(false);
  if(!userId){setLoaded(true);return}
  let active=true,debounce;const update=(payload)=>{clearTimeout(debounce);debounce=setTimeout(()=>{if(active){loadRef.current?.();if(payload?.eventType==='INSERT')refreshRef.current?.()}},120)};
  const channel=supabase.channel('activity:'+userId+':'+crypto.randomUUID()).on('postgres_changes',{event:'*',schema:'public',table:'doodl_notifications',filter:'recipient_id=eq.'+userId},update).subscribe(status=>{if(status==='SUBSCRIBED')loadRef.current?.(true)});
  loadRef.current?.(true);
  let reconciling=false,lastReconcile=0;
  const reconcile=async()=>{if(!active||document.hidden||reconciling||Date.now()-lastReconcile<5000)return;
   reconciling=true;lastReconcile=Date.now();try{await refreshRef.current?.();if(active)await loadRef.current?.(true)}finally{reconciling=false}};
  const interval=setInterval(reconcile,30000);const resume=()=>{if(!document.hidden)reconcile()};document.addEventListener('visibilitychange',resume);window.addEventListener('focus',resume);
  return()=>{active=false;seq.current++;clearTimeout(debounce);clearTimeout(timer.current);clearInterval(interval);document.removeEventListener('visibilitychange',resume);window.removeEventListener('focus',resume);supabase.removeChannel(channel)}
 },[userId]);
 const dismiss=useCallback(()=>{clearTimeout(timer.current);setBanner(null)},[]);
 useEffect(()=>{
  if(!ready||modal||screen==='draw'||screen==='prompt'||document.hidden)return;
  if(banner&&(suppressBanner(banner,screen,groupId)||!events.some(e=>e.id===banner.id&&!e.read_at))){dismiss();return}
  if(banner)return;
  while(pending.current.length){const next=pending.current.shift();if(suppressBanner(next,screen,groupId)||!events.some(e=>e.id===next.id&&!e.read_at))continue;
   if(['reaction','submitted'].includes(next.kind))continue;
   setBanner(next);timer.current=setTimeout(()=>setBanner(null),4500);break;
  }
 },[events,banner,screen,groupId,ready,modal,dismiss]);
 return {events,loaded,error,banner:ready&&!modal&&screen!=='draw'&&screen!=='prompt'&&screen!=='activity'?banner:null,dismiss,mark,reload:load};
}
