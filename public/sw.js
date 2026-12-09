self.addEventListener('push',event=>{
 let data={title:'Doodl Connect',body:'New activity',url:'/',tag:'doodl-activity'};
 try{if(event.data)data={...data,...event.data.json()}}catch{}
 let url='/';try{const next=new URL(data.url||'/',self.location.origin);if(next.origin===self.location.origin&&next.pathname==='/')url=next.pathname+next.search}catch{}
 event.waitUntil(self.registration.showNotification(String(data.title).slice(0,100),{
  body:String(data.body).slice(0,180),icon:'/icon.svg',badge:'/icon.svg',tag:String(data.tag||'doodl-activity'),data:{url}
 }));
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 event.waitUntil((async()=>{
  const url=new URL(event.notification.data?.url||'/',self.location.origin);
  const target=url.origin===self.location.origin&&url.pathname==='/'?url.pathname+url.search:'/';
  const windows=await clients.matchAll({type:'window',includeUncontrolled:true});
  const existing=windows.find(w=>new URL(w.url).origin===self.location.origin&&!new URL(w.url).searchParams.has('test'));
  if(existing){await existing.focus();const id=url.searchParams.get('activity');if(id)existing.postMessage({type:'DOODL_ACTIVITY',id});else await existing.navigate(target);return}
  await clients.openWindow(target);
 })());
});
