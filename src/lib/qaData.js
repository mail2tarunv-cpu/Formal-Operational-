// Local starter examples attached to an authenticated guest. No network or production writes.
import {challengeTitle} from "./challengeCard.js";
let me=null;
const now=()=>new Date().toISOString(), clone=x=>JSON.parse(JSON.stringify(x));
const day=(offset=0)=>{const p=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const v=Object.fromEntries(p.map(x=>[x.type,x.value]));const d=new Date(Date.UTC(+v.year,+v.month-1,+v.day+offset));return d.toISOString().slice(0,10)};
const commentLikes={};
const today=day(), profiles={}, circles={}, boards={}, messages={}, comments={}, reactions={}, votes={}, friendIds=new Set(), blocked=new Set(), invites=[], notices=[], unread={};
let serial=0, points=310;
const runId=Date.now().toString(36);const id=prefix=>'qa-'+runId+'-'+prefix+'-'+(++serial);
const names=[['qa-me','Alex',310],['qa-maya','Maya',420],['qa-jordan','Jordan',270],['qa-sam','Sam',190],['qa-riley','Riley',140],['qa-taylor','Taylor',90],['qa-avery','Avery',60]];
for(const [id,name,p] of names)profiles[id]={id,display_name:name,points:p,avatar_path:'',avatar_url:''};
const friendRow=uid=>({friend_id:uid,display_name:profiles[uid].display_name,points:profiles[uid].points,sample:true});
const artCache=new Map();
function art(theme,index){
 const key=theme+':'+index;if(artCache.has(key))return artCache.get(key);
 const cv=document.createElement('canvas');cv.width=cv.height=300;const ctx=cv.getContext('2d');
 if(theme===12){ctx.lineJoin='round';ctx.lineCap='round';ctx.strokeStyle='#2843AA';ctx.lineWidth=5;ctx.fillStyle=['#ec706c','#ecab52','#6bbfa7','#a58bd6'][index%4];ctx.beginPath();if(index===1){ctx.moveTo(35,180);ctx.lineTo(265,180);ctx.lineTo(220,225);ctx.lineTo(80,225);ctx.closePath();ctx.fill();ctx.stroke();ctx.beginPath();ctx.moveTo(150,180);ctx.lineTo(150,55);ctx.lineTo(240,155);ctx.lineTo(150,155);ctx.fill();ctx.stroke()}else if(index===2){ctx.ellipse(150,160,103,54,0,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.strokeRect(130,75,38,33);for(const x of [100,150,200]){ctx.beginPath();ctx.arc(x,160,15,0,Math.PI*2);ctx.stroke()}}else{ctx.ellipse(134,150,82,52,0,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.beginPath();ctx.moveTo(210,150);ctx.lineTo(264,104);ctx.lineTo(264,196);ctx.closePath();ctx.fill();ctx.stroke();ctx.beginPath();ctx.arc(93,143,6,0,Math.PI*2);ctx.stroke()}const url=cv.toDataURL('image/png');artCache.set(key,url);return url;}ctx.fillStyle='#fffdf8';ctx.fillRect(0,0,300,300);ctx.lineJoin='round';ctx.lineCap='round';ctx.lineWidth=4;
 const colors=['#2843AA','#DE785C','#67A793','#E3A23B','#8E79BD'];
 const color=colors[(theme+index)%colors.length];ctx.strokeStyle=color;ctx.fillStyle=color;
 const path=(pts,fill=false)=>{ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));if(fill){ctx.closePath();ctx.fill()}else ctx.stroke()};
 const circle=(x,y,r,fill=false)=>{ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);fill?ctx.fill():ctx.stroke()};
 if(index%3===0){for(let j=0;j<4;j++){const x=28+j*61,h=60+(j*31+theme*19)%110;ctx.strokeRect(x,245-h,44,h);path([[x-4,245-h],[x+22,221-h],[x+48,245-h]]);for(let y=258-h;y<234;y+=24)ctx.strokeRect(x+10,y,10,12)}path([[12,245],[288,245]]);circle(239,48,20)}
 else if(index%3===1){circle(208,79,31);for(let j=0;j<8;j++){const t=j*Math.PI/4;path([[208+40*Math.cos(t),79+40*Math.sin(t)],[208+52*Math.cos(t),79+52*Math.sin(t)]])}for(let j=0;j<3;j++){const x=28+j*57,y=120+(j%2)*40;path([[x,y],[x+10,y-12],[x+22,y-15],[x+34,y-5],[x+46,y],[x+42,y+10],[x,y+10],[x,y]])}path([[20,248],[74,199],[111,229],[175,174],[283,248]])}
 else {for(let j=0;j<5;j++){const x=38+j*51,y=120+(j%2)*30;path([[x,255],[x,y]]);circle(x,y-9,11);for(let k=0;k<5;k++){const t=k*Math.PI*2/5;circle(x+19*Math.cos(t),y-9+19*Math.sin(t),8)}path([[x,219],[x-17,199],[x,204],[x+17,189],[x,219]])}path([[16,255],[285,255]])}
 for(let j=0;j<5;j++){const x=20+(j*73+theme*17)%260,y=23+(j*41)%70;path([[x-4,y],[x+4,y]]);path([[x,y-4],[x,y+4]])}
 const url=cv.toDataURL('image/png');artCache.set(key,url);return url;
}
function makeBoard(circle,phase,theme,offset=0,artists){
 const round={id:id('round'),circle_id:circle.id,day:day(offset),theme_index:theme,quick_started_at:null};
 const parts=circle.people.map((user_id,prompt_index)=>({user_id,prompt_index}));
 const participants=artists??(theme===12&&phase==='drawing'?[]:phase==='drawing'?circle.people.slice(1,2):circle.people);
 const submissions=participants.map((user_id,i)=>({id:id('art'),round_id:round.id,user_id,prompt_index:parts.find(p=>p.user_id===user_id)?.prompt_index,storage_path:'',url:art(theme,parts.find(p=>p.user_id===user_id)?.prompt_index??i),submitted_at:now()}));
 const consents=submissions.map(s=>({user_id:s.user_id,approved:offset<0?((-offset)%2===0||s.user_id!==me):s.user_id!==me}));
 const board={round,phase,parts,submissions,myVote:null,consents,session:null};boards[round.id]=board;
 if(phase==='revealed')votes[round.id]=submissions.map(s=>({submission_id:s.id}));
 for(const sub of submissions){comments[sub.id]=[{id:id('comment'),user_id:circle.people.find(p=>p!==sub.user_id)||me,body:'Love the colours on this one!',created_at:now()}];reactions[sub.id]=[{emoji:'❤️',count:2,mine:false},{emoji:'🔥',count:1,mine:false}]}
 return board;
}
function makeCircle(name,people,phase='drawing',theme=0,history=true,kind=people.length===2?'duo':'group'){
 const circle={id:id('chat'),name,kind,sample:true,player_count:Math.max(people.length,kind==='group'?3:2),owner_id:me,timezone:'America/New_York',created_at:now(),people,invite_code:'QA-TEST'};
 circles[circle.id]=circle;const board=makeBoard(circle,phase,theme);
 circle.current=board.round.id;
 messages[circle.id]=people.length>1?[{id:id('message'),circle_id:circle.id,user_id:people[1],kind:'user',body:'Did you see today’s theme?',created_at:now()},{id:id('message'),circle_id:circle.id,user_id:me,kind:'user',body:'Yes! I have an idea for my part.',created_at:now()},{id:id('message'),circle_id:circle.id,user_id:people[1],kind:'user',body:({'Maya':'I’m drawing a tiny rocket!','After school club':'Did you vote yet?','Weekend doodlers':'Haha, look at that one','Jordan':'What should we draw next?'})[name]||'Can’t wait to see it 🎨',created_at:now()}]:[];
 unread[circle.id]=people.length>1?2:0;
 if(history)for(let k=1;k<=Math.min(17,new Date().getDate()-1+9);k++)if(k%4!==0)makeBoard(circle,'revealed',(theme+k)%9,-k,circle.people);
 return circle;
}
function seedExamples(){
 for(const uid of ['qa-maya','qa-jordan','qa-sam','qa-riley'])friendIds.add(uid);blocked.add('qa-taylor');
 makeCircle('Maya',[me,'qa-maya'],'drawing',0);
 makeCircle('After school club',[me,'qa-jordan','qa-sam'],'voting',1);
 makeCircle('Weekend doodlers',[me,'qa-maya','qa-riley'],'revealed',4);
 makeCircle('Jordan',[me,'qa-jordan'],'revealed',5);
 makeCircle('New group',[me],'upcoming',3,false,'group');
 invites.push({circle_id:'qa-invite',name:'Sketch club',kind:'group',inviter_name:'Riley',inviter_id:'qa-riley',sample:true});
 makeCircle('Ocean explorers',[me,'qa-jordan','qa-riley'],'revealed',12,false,'group');
}
let sampleOwner=null;
export const isSampleId=id=>typeof id==='string'&&id.startsWith('qa-');
export const sampleReady=()=>!!sampleOwner;
export function initSampleData(uid){
 if(!uid||sampleOwner===uid)return;
 for(const table of [circles,boards,messages,comments,reactions,votes,unread,commentLikes])for(const key of Object.keys(table))delete table[key];
 friendIds.clear();blocked.clear();invites.length=0;notices.length=0;
 if(sampleOwner)delete profiles[sampleOwner];
 sampleOwner=uid;me=uid;profiles[uid]={id:uid,display_name:'You',avatar_path:'',avatar_url:'',points:0};
 points=310;seedExamples();blocked.delete('qa-taylor');
}
export function setSampleProfile(profile){if(sampleReady()&&profile?.id===sampleOwner)profiles[sampleOwner]={...profiles[sampleOwner],...profile};}
const ensureVotesIn=cid=>{const c=circles[cid];if(!c||c.people.length<3)return;const b=current(cid);if(b.phase!=='revealed')return;const list=messages[cid]??=[];if(!list.some(m=>m.kind==='system'&&m.round_id===b.round.id))list.push({id:id('message'),circle_id:cid,user_id:null,kind:'system',round_id:b.round.id,body:'Votes are in!\nTheme: '+challengeTitle(b.round.theme_index),created_at:now()})};
const findBoard=round=>{const b=boards[round];if(!b)throw Error('Round not found');return b};
const findCircle=cid=>{const c=circles[cid];if(!c)throw Error('Chat not found');return c};
const visible=b=>({...b,voteCount:(votes[b.round.id]||[]).length,submissions:b.submissions.map(s=>({...s,url:b.phase==='drawing'&&s.user_id!==me?'':s.url})).filter(s=>!blocked.has(s.user_id))});
const current=cid=>findBoard(findCircle(cid).current);
const histories=cid=>Object.values(boards).filter(b=>b.round.circle_id===cid).sort((a,b)=>a.round.day.localeCompare(b.round.day));
const noWatch=()=>()=>{};
export const qa={
 readProfile:uid=>profiles[uid],
 updateProfile:(uid,patch)=>Object.assign(profiles[uid],patch),
 allProfiles:ids=>ids.map(uid=>profiles[uid]).filter(Boolean),
 uploadAvatar:(uid,file)=>{const url=URL.createObjectURL(file);profiles[uid].avatar_path=url;profiles[uid].avatar_url=url;return profiles[uid]},
 signedAvatarUrl:path=>path,
 readCircles:()=>Object.values(circles).filter(c=>c.people.includes(me)),
 createCircle:(name,count)=>makeCircle(name,[me], 'upcoming',0,false,'group').id,
 joinCircle:()=>{throw Error('Use a friend invite in this test.')},
 leaveCircle:cid=>{delete circles[cid];return true},
 removeMember:(cid,uid)=>{const c=findCircle(cid);c.people=c.people.filter(p=>p!==uid);return true},
 getMembers:cid=>findCircle(cid).people.map(user_id=>({user_id,joined_at:now(),profile:profiles[user_id]})),
 loadRound:cid=>visible(current(cid)),
 listDrawings:rid=>visible(findBoard(rid)).submissions,
 listRoundHistory:(cid,currentDay,offset=0)=>histories(cid).filter(b=>b.round.day<currentDay).reverse().slice(offset,offset+24).map(b=>b.round),
 getRoundDetails:rid=>{const b=findBoard(rid);if(b.phase!=='revealed')throw Error('This round has not been revealed yet.');return {...b.round,...visible(b),phase:b.phase}},
 listRoundVotes:rid=>votes[rid]||[],
 getPreviousRound:(cid,currentDay)=>{const b=histories(cid).filter(b=>b.round.day<currentDay).at(-1);return b?qa.getRoundDetails(b.round.id):null},
 submitDrawing:(rid,cid,uid,blob)=>{const b=findBoard(rid);if(b.submissions.some(s=>s.user_id===uid))throw Error('Already submitted');const s={id:id('art'),round_id:rid,user_id:uid,prompt_index:b.parts.find(p=>p.user_id===uid)?.prompt_index,url:URL.createObjectURL(blob),storage_path:'',submitted_at:now()};b.submissions.push(s);{for(const p of b.parts.filter(p=>p.user_id!==uid&&!b.submissions.some(s=>s.user_id===p.user_id)))b.submissions.push({id:id('art'),round_id:rid,user_id:p.user_id,prompt_index:p.prompt_index,url:art(b.round.theme_index,p.prompt_index),storage_path:'',submitted_at:now()});}if(b.submissions.length>=findCircle(cid).people.length){b.phase=findCircle(cid).kind==='duo'?'revealed':'voting';points+=10}return s},
 approveSharing:(rid,uid,approved)=>{const b=findBoard(rid);b.consents=b.consents.filter(c=>c.user_id!==uid).concat({user_id:uid,approved});return true},
 startDrawingSession:(rid,duration)=>{const b=findBoard(rid);b.session={started_at:now(),duration_seconds:duration,deadline:new Date(Date.now()+duration*1000).toISOString()};return b.session},
 startQuickRound:cid=>{current(cid).phase='drawing';return true},
 canExportRound:rid=>{const b=findBoard(rid);return b.submissions.every(s=>b.consents.some(c=>c.user_id===s.user_id&&c.approved))},
 castVote:(rid,sid)=>{const b=findBoard(rid);b.myVote=sid;(votes[rid]??=[]).push({submission_id:sid});{for(const p of b.parts.filter(p=>p.user_id!==me))votes[rid].push({submission_id:b.submissions.find(s=>s.user_id!==p.user_id).id})}b.phase='revealed';points+=10;return true},
 leaderboard:cid=>findCircle(cid).people.map((user_id,i)=>({user_id,points:90-i*20})),
 listMessages:cid=>{ensureVotesIn(cid);return (messages[cid]||[]).filter(m=>!blocked.has(m.user_id))},
 sendMessage:(cid,uid,body)=>{const m={id:id('message'),circle_id:cid,user_id:uid,body,kind:'user',created_at:now()};(messages[cid]??=[]).push(m);return m},
 deleteMessage:(mid,uid)=>{for(const cid of Object.keys(messages))messages[cid]=messages[cid].filter(m=>m.id!==mid||m.user_id!==uid);return true},
 listComments:sid=>(comments[sid]||[]).filter(c=>!blocked.has(c.user_id)),
 postComment:(sid,uid,body)=>{const c={id:id('comment'),submission_id:sid,user_id:uid,body,created_at:now()};(comments[sid]??=[]).push(c);return c},
 reportContent:()=>true,
 blockUser:(uid,bid)=>{blocked.add(bid);return true},
 listBlocks:()=>Array.from(blocked,blocked_id=>({blocked_id})),
 watchCircle:noWatch,watchFriendships:noWatch,watchChatInvites:noWatch,
 myFriendCode:()=> 'DOOD-4294',
 addFriendByCode:code=>{const uid={'DOOD-1234':'qa-avery','DOOD-2222':'qa-maya','DOOD-3333':'qa-sam'}[code];if(!uid)throw Error('That friend code was not found. Check it and try again.');const already_friends=friendIds.has(uid);friendIds.add(uid);return {...friendRow(uid),already_friends}},
 pendingFriendNotices:()=>notices,
 markFriendNoticeSeen:uid=>{const i=notices.findIndex(n=>n.friend_id===uid);if(i>=0)notices.splice(i,1);return true},
 listFriends:()=>Array.from(friendIds).filter(uid=>!blocked.has(uid)).map(friendRow),
 listChats:()=>Object.values(circles).filter(c=>c.people.includes(me)&&!(c.kind==='duo'&&c.people.some(p=>blocked.has(p)))).map(c=>{const b=current(c.id),last=messages[c.id]?.at(-1),other=c.people.find(uid=>uid!==me);return {...c,sample:true,circle_id:c.id,round_id:b.round.id,theme_index:b.round.theme_index,member_count:c.people.length,other_user_id:other,other_name:profiles[other]?.display_name,phase:b.phase,has_part:true,has_drawn:b.submissions.some(s=>s.user_id===me),has_voted:!!b.myVote,unread_count:unread[c.id]||0,last_body:last?.body,last_kind:last?.kind,last_at:last?.created_at,last_sender_id:last?.user_id,last_sender_name:profiles[last?.user_id]?.display_name}}),
 listChatInvites:()=>invites,
 createChat:(name,ids)=>{const existing=!name&&Object.values(circles).find(c=>c.kind==='duo'&&c.people.includes(ids[0]));return existing?.id||makeCircle(name||profiles[ids[0]].display_name,[me,...ids],'drawing',name?12:2,false,name?'group':'duo').id},
 respondChatInvite:(cid,accept)=>{const i=invites.findIndex(x=>x.circle_id===cid);if(i<0)return null;invites.splice(i,1);return accept?makeCircle('Sketch club',[me,'qa-riley','qa-sam'],'drawing',12,false).id:null},
 markChatRead:cid=>{unread[cid]=0;return true},
 chatRoundStatus:rid=>{const b=findBoard(rid);return b.parts.map(p=>({user_id:p.user_id,state:b.submissions.some(s=>s.user_id===p.user_id)?'done':p.user_id===me&&b.session?'drawing':'not_started'}))},
 myPoints:()=>points,
 pauseDrawingSession:rid=>{const b=findBoard(rid);if(b.session)b.session.remaining=Math.max(0,Date.parse(b.session.deadline)-Date.now());return true},
 resumeDrawingSession:rid=>{const b=findBoard(rid);b.session.deadline=new Date(Date.now()+(b.session.remaining??600000)).toISOString();return b.session.deadline},
 toggleReaction:(sid,emoji)=>{const rows=reactions[sid]??=[];const same=rows.find(x=>x.emoji===emoji&&x.mine);const prev=rows.find(x=>x.mine);if(prev){prev.count-=1;prev.mine=false}if(same){reactions[sid]=rows.filter(x=>x.count>0);return false}let r=rows.find(x=>x.emoji===emoji);if(!r){r={emoji,count:0,mine:false};rows.push(r)}r.count+=1;r.mine=true;reactions[sid]=rows.filter(x=>x.count>0);return true},
 listReactions:sid=>reactions[sid]||[],
 toggleCommentLike:cid=>{const l=commentLikes[cid]??={count:0,mine:false};l.count+=l.mine?-1:1;l.mine=!l.mine;return l.mine},
 listCommentLikes:sid=>(comments[sid]||[]).filter(c=>commentLikes[c.id]?.count>0).map(c=>({comment_id:c.id,count:commentLikes[c.id].count,mine:commentLikes[c.id].mine})),
 duoLeaderboard:cid=>findCircle(cid).people.map((user_id,i)=>({user_id,chat_points:80-i*10,total_points:user_id===me?points:profiles[user_id].points})),
 unblockUser:(uid,bid)=>blocked.delete(bid),
 listRoundMonth:(cid,start,end)=>histories(cid).filter(b=>b.round.day>=start&&b.round.day<end).map(b=>b.round)
};
export const qaCall=(name,args)=>{if(!Object.hasOwn(qa,name))throw Error('No isolated QA implementation for '+name);const result=qa[name](...args);return typeof result==='function'?result:result===undefined?undefined:clone(result)};
