import StirLoader,{minimumLoaderTime} from './components/StirLoader.jsx';
import React, {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import { ArrowLeft, ArrowRight, Bell, Check, CheckCircle2, ChevronDown, ChevronRight, CircleHelp,
 Copy, Download, Ellipsis, Eye, Heart, Home, Image as ImageIcon, Images, Info, LockKeyhole,
 LogOut, MessageCircle, Pencil, Plus, Send, Settings, Share2, Shield, SlidersHorizontal,
 Sparkles, Trash2, Trophy, UploadCloud, UserRound, UserRoundPlus, UsersRound, X, Flag, Ban,
 Clock3, CalendarDays, RotateCw, Play, Palette, CheckCheck, Rocket, Waves, Gamepad2, Store, Globe2, BookOpen, FerrisWheel, Flower2, TrainFront, Coffee, Cloud, Landmark
} from 'lucide-react';
import Canvas from './components/Canvas.jsx';
import {themeImage,titleCase,formatInvite,normalizeInvite} from './lib/themeArt.js';
import {canShareRound,contributed,gameMode,isGuestName} from './lib/game.js';
import {enablePush,disablePush} from './lib/push.js';
import {supabase,backendConfigured,groupDate,THEMES,explainError,check,signedAvatarUrl} from './lib/client.js';
import {
 readProfile,updateProfile,allProfiles,uploadAvatar,readCircles,createCircle,joinCircle,leaveCircle,
 getMembers,loadRound,getPreviousRound,submitDrawing,castVote,approveSharing,leaderboard,listMessages,sendMessage,
 listComments,postComment,reportContent,blockUser,watchCircle,startDrawingSession,startQuickRound,canExportRound,listRoundHistory,getRoundDetails,listRoundVotes,listBlocks,unblockUser,
 myFriendCode,addFriendByCode,listFriends,pendingFriendNotices,markFriendNoticeSeen,watchFriendships,
 listChats,listChatInvites,createChat,respondChatInvite,markChatRead,chatRoundStatus,watchChatInvites,myPoints,pauseDrawingSession,resumeDrawingSession,toggleReaction,listReactions,duoLeaderboard
} from './lib/data.js';

const ThemeCover=({index,className='',alt=''})=><img className={'theme-cover '+className} src={themeImage(index)} alt={alt} decoding="async"/>;
const RoomSlots=({members,count})=><div className="room-slots">{Array.from({length:count},(_,i)=>{const m=members[i];return <div key={m?.user_id||i}><span className={m?'slot-avatar':'slot-avatar slot-open'}>{m?<Avatar profile={m.profile} size={56}/>:<Plus size={22}/>}</span><strong>{m?.profile?.display_name||'Open spot'}</strong><small>{m?'Joined':'Waiting'}</small></div>})}</div>;
const IconBtn=({icon:Icon,label,onClick,active=false})=><button type="button" className={'icon-btn '+(active?'active':'')} aria-label={label} title={label} onClick={onClick}><Icon size={21}/></button>;
import brandLogo from '../logo.png';
import avatarSheet from '../avatars.png';
import drawingArtist from '../artist.png';
import emptyChatArt from '../Cobalt Blue Kids Drawing Together.png';
import emptyGalleryArt from '../Young Artist in an Empty Gallery.png';
const avatarIndex=(key='Artist')=>Array.from(String(key)).reduce((h,ch)=>(h*31+ch.charCodeAt(0))>>>0,0)%4;
const IllustratedAvatar=({name='Artist'})=>{let i=avatarIndex(name);try{const v=localStorage.getItem('doodl-avatar-'+name);if(v!==null&&/^[0-3]$/.test(v))i=Number(v)}catch{}return <span aria-hidden="true" className="illustrated-avatar" style={{backgroundImage:'url('+avatarSheet+')',backgroundPosition:(i%2?'100%':'0%')+' '+(i>=2?'100%':'0%')}}/>};
const Avatar=({profile,size=42})=><span className="real-avatar" style={{width:size,height:size}} title={profile?.display_name||'Artist'}>{profile?.avatar_url?<img src={profile.avatar_url} alt={profile.display_name+' photo'}/>:<IllustratedAvatar name={profile?.display_name}/>}</span>;
const GroupAvatars=({members,size=31})=><div className="avatar-stack">{members.slice(0,5).map(m=><Avatar key={m.user_id} profile={m.profile} size={size}/>)}</div>;
const Btn=({children,onClick,icon:Icon,secondary=false,disabled=false,className='',type='button'})=><button type={type} className={'button '+(secondary?'button-alt':'')+' '+className} onClick={onClick} disabled={disabled}>{children}{Icon&&<Icon size={17}/>}</button>;
function Modal({title,subtitle,onClose,children}){
 const panelRef=useRef(null),closeRef=useRef(onClose);
 closeRef.current=onClose;
 useEffect(()=>{
  const previous=document.activeElement;
  const focusable=()=>[...(panelRef.current?.querySelectorAll('button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])')||[])];
  const focusFirst=focusable()[0];
  focusFirst?.focus();
  const onKey=e=>{
   if(e.key==='Escape'){e.preventDefault();closeRef.current?.();return}
   if(e.key==='Tab'){
    const items=focusable();if(!items.length)return;
    const first=items[0],last=items[items.length-1];
    if(e.shiftKey&&(document.activeElement===first||!panelRef.current?.contains(document.activeElement))){e.preventDefault();last.focus()}
    else if(!e.shiftKey&&(document.activeElement===last||!panelRef.current?.contains(document.activeElement))){e.preventDefault();first.focus()}
   }
  };
  document.addEventListener('keydown',onKey);
  return()=>{document.removeEventListener('keydown',onKey);previous?.focus?.()};
 },[]);
 return <div className="sheet-overlay" onPointerDown={e=>{if(e.target===e.currentTarget)onClose()}}>
  <section ref={panelRef} className="sheet" role="dialog" aria-modal="true" aria-label={title}>
   <header className="sheet-head"><div className="sheet-grabber" aria-hidden="true"/><div className="sheet-toolbar"><button type="button" className="sheet-cancel" onClick={onClose}>{/report|create|join|edit|name/i.test(title)?'Cancel':'Close'}</button><h2>{title}</h2><span aria-hidden="true" className="sheet-toolbar-spacer"/></div>{subtitle&&<p>{subtitle}</p>}</header>
   <div className="sheet-inner">{children}</div>
  </section>
 </div>;
}
function AppLoad(){return <main className="live-app app-load" aria-label="Doodl Connect" aria-busy="true">
 <div className="app-load-lockup">
  <svg className="brand-splash-logo splash-ink-logo" viewBox="0 0 451 244" role="img" aria-label="Doodl Connect">
   <defs>
    <filter id="splash-white-ink" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
     <feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  -1.19 0 0 0 1.19"/>
     <feComposite in2="SourceGraphic" operator="in"/>
    </filter>
    <mask id="splash-pen-reveal" maskUnits="userSpaceOnUse" x="0" y="0" width="451" height="244" style={{maskType:'luminance'}}>
     <rect width="451" height="244" fill="white"/>
     <path className="splash-stroke-mask" d="M92 187 C88 203 77 218 83 230 C100 252 137 238 174 228 C204 220 225 213 244 232" fill="none" stroke="black" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" pathLength="1"/>
    </mask>
   </defs>
   <g mask="url(#splash-pen-reveal)"><image href={brandLogo} width="451" height="244" filter="url(#splash-white-ink)"/></g>
  </svg>
 </div>
</main>}
const tutorialPages=[
 {title:'Make it yours.',body:'Every doodle needs an artist.',note:'01 — Meet the artist'},
 {title:'Better together.',body:'One theme, different imaginations. Try finishing a city by drawing its sky.',note:'02 — Your first doodle'},
 {title:'Find your people.',body:'Share your private invite code or enter a friend’s code.',note:'03 — Connect'},
 {title:'A doodle a day.',body:'A new theme brings friends together. We can remind you when it is time to draw.',note:'04 — Daily ritual'}
];
function NotebookTutorial({onFinish,profile,user,onSave,onAdded,onNotify,preview=false}){
 const [page,setPage]=useState(()=>{if(preview)return 0;try{return Math.max(0,Math.min(3,Number(localStorage.getItem('doodl-chapter-'+user.id))||0))}catch{return 0}}),[turn,setTurn]=useState(null);
 const [name,setName]=useState(isGuestName(profile?.display_name)?'':profile?.display_name||''),[avatar,setAvatar]=useState(0),[busy,setBusy]=useState(false),[problem,setProblem]=useState(''),[mode,setMode]=useState('book'),[art,setArt]=useState(''),[code,setCode]=useState(''),[friend,setFriend]=useState(''),[notice,setNotice]=useState(''),[closing,setClosing]=useState(false);
 useEffect(()=>{if(preview){if(page===2)setCode('DOOD-0000');return}try{localStorage.setItem('doodl-chapter-'+user.id,String(page))}catch{}if(page===2)myFriendCode().then(setCode).catch(()=>setNotice('Could not load your code. You can connect later.'))},[page,user.id]);
 useEffect(()=>()=>{if(art)URL.revokeObjectURL(art)},[art]);
 const save=async()=>{if(busy||name.trim().length<2)return;setBusy(true);setProblem('');try{await onSave(name.trim(),avatar);move(1)}catch(e){setProblem(explainError(e))}finally{setBusy(false)}};
 const add=async()=>{if(busy||friend.length!==4||'DOOD-'+friend===code)return;setBusy(true);try{if(preview){setNotice('Practice only — no friend added.');return}const f=await addFriendByCode('DOOD-'+friend);setNotice((f.display_name||'Friend')+' added.');setFriend('');onAdded?.()}catch(e){setNotice(explainError(e))}finally{setBusy(false)}};
 const complete=async(allow)=>{if(busy||closing)return;setBusy(true);try{if(allow&&!preview)await onNotify()}catch{}finally{setBusy(false);setClosing(true)}};
 useEffect(()=>{if(!closing)return;const t=setTimeout(onFinish,reducedMotion()?0:650);return()=>clearTimeout(t)},[closing]);
 const next=()=>{if(page===0)save();else if(page===1)setMode('practice');else if(page===2)move(1);else complete(false)};

 const lock=useRef(false),timer=useRef(null),target=useRef(0);
 useEffect(()=>()=>clearTimeout(timer.current),[]);
 const finishTurn=()=>{if(!lock.current)return;clearTimeout(timer.current);setTurn(null);setPage(target.current);lock.current=false};
 const move=delta=>{
  const to=page+delta;if(lock.current||to<0||to>=tutorialPages.length)return;
  if(reducedMotion()){setPage(to);return}
  lock.current=true;target.current=to;setTurn({from:page,to,delta});timer.current=setTimeout(finishTurn,1050);
 };
 const sheet=(index,side,extra='')=>{
  const item=tutorialPages[index];
  return <section className={'notebook-page notebook-'+side+' '+extra}>{side==='left'?<><span className="notebook-page-number">{String(index+1).padStart(2,'0')}</span><div className="notebook-art-space">{index===1&&<img src={emptyChatArt} alt="Two friends drawing together"/>}</div></>:<><small>{item.note}</small><h2>{item.title}</h2><p>{item.body}</p><span className="notebook-footnote">doodl together.</span></>}</section>
 };
 const forward=turn?.delta===1;
 if(mode==='practice')return <Canvas practice roundId="local-practice" userId={user.id} prompt={{label:'The sky'}} theme={{name:'A little city'}} onClose={()=>setMode('book')} onSubmit={async blob=>{setArt(URL.createObjectURL(blob));setMode('reveal')}} onMessage={setProblem}/>;
 if(mode==='reveal')return <main className="live-app practice-reveal"><h1>Look what you made!</h1><p>This is how your part becomes a shared doodle.</p><img src={art} alt="Your completed practice city"/><Btn onClick={()=>{setMode('book');move(1)}}>Continue</Btn></main>;
 return <main className={"live-app tutorial-book onboarding-book "+(closing?"book-closing":"")} aria-label="Doodl Connect tutorial">
  <header className="tutorial-heading"><small>DOODL CONNECT</small><h1>Your doodl notebook</h1><p aria-live="polite">{page+1} of 4 chapters</p></header>
  <div className="notebook-stage">
   <div className="notebook-back" aria-hidden="true"/>
   <div className="notebook-spread notebook-fixed">
    {sheet(turn&&!forward?turn.to:page,'left')}
    {sheet(turn&&forward?turn.to:page,'right')}
    <div className="notebook-spine" aria-hidden="true"/>
    {turn&&<><div className={'notebook-cast-shadow '+(forward?'forward':'backward')} aria-hidden="true"/><div className={'notebook-leaf '+(forward?'forward':'backward')} onAnimationEnd={e=>{if(e.target===e.currentTarget)finishTurn()}} aria-hidden="true">
     <div className="notebook-face front">{sheet(turn.from,forward?'right':'left')}</div>
     <div className="notebook-face reverse">{sheet(turn.to,forward?'left':'right')}</div>
    </div></>}
   </div>
  </div>
  <div className="onboarding-actions" aria-label="Chapter actions">
 {page===0&&<><label htmlFor="onboard-name">What should we call you?</label><input id="onboard-name" enterKeyHint="next" onKeyDown={e=>{if(e.key==='Enter'&&!busy&&!turn){e.preventDefault();save()}}} className="field-input" maxLength={32} value={name} onChange={e=>setName(e.target.value)} placeholder="Your name"/><div className="onboard-avatars">{[0,1,2,3].map(i=><button key={i} aria-label={'Character '+(i+1)} aria-pressed={avatar===i} onClick={()=>setAvatar(i)}><span className="illustrated-avatar" style={{backgroundImage:'url('+avatarSheet+')',backgroundPosition:(i%2?'100%':'0%')+' '+(i>=2?'100%':'0%')}}/></button>)}</div></>}
 {page===1&&<><Btn onClick={()=>setMode('practice')}>Try drawing</Btn><button className="onboard-skip" onClick={()=>move(1)}>Skip practice</button></>}
 {page===2&&<><div className="onboard-code"><strong>{code||'Loading code…'}</strong><button disabled={!code} aria-label="Copy invite code" onClick={()=>navigator.clipboard.writeText(code).then(()=>setNotice('Copied!')).catch(()=>setNotice('Copy unavailable'))}><Copy size={18}/></button><button disabled={!code} aria-label="Share invite code" onClick={async()=>{try{if(navigator.share)await navigator.share({text:'Add me on Doodl Connect: '+code});else{await navigator.clipboard.writeText(code);setNotice('Copied!')}}catch{}}}><Share2 size={18}/></button></div><div className="onboard-code"><input className="field-input" aria-label="Friend code digits" inputMode="numeric" placeholder="Friend’s 4-digit code" value={friend} onChange={e=>setFriend(e.target.value.replace(/\D/g,'').slice(0,4))}/><button disabled={busy||friend.length!==4||'DOOD-'+friend===code} onClick={add}>Add</button></div>{notice&&<p role="status">{notice}</p>}</>}
 {page===3&&<><Btn disabled={busy||closing} onClick={()=>complete(true)}>Allow notifications</Btn><button className="onboard-skip" onClick={()=>complete(false)} disabled={busy||closing}>Not now</button></>}
 {problem&&<p role="alert">{problem}</p>}
 </div><footer className="tutorial-controls"><button className="tutorial-arrow" onClick={()=>move(-1)} disabled={page===0||!!turn||busy||closing} aria-label="Previous page"><ArrowLeft size={22}/></button><div className="tutorial-dots" aria-label={'Page '+(page+1)+' of 4'}>{tutorialPages.map((_,i)=><span key={i} className={i===page?'active':''}/>)}</div><button className="tutorial-arrow" disabled={!!turn||busy||closing||(page===0&&name.trim().length<2)} onClick={next} aria-label={page===3?'Finish tutorial':'Next page'}>{page===3?<Check size={23}/>:<ArrowRight size={22}/>}</button></footer>
  <span className="tutorial-next-label">{page===3?'Let’s doodl':page===2?'Continue or skip':'Turn the page'}</span>
 </main>
}
function IllustratedMenu({onNavigate,profile,chats=[],loaded=true}){
 const now=new Date(),date=now.toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'});
 const first=profile?.display_name&&!isGuestName(profile.display_name)?profile.display_name.trim().split(/\s+/)[0]:'Artist';
 const draws=chats.filter(needsDrawing).length,votes=chats.filter(needsVote).length;
 const summary=!loaded?'Your sketchbook awaits.':draws?draws+' doodle'+(draws===1?' is':'s are')+' waiting for you.':votes?votes+' doodle'+(votes===1?' is':'s are')+' ready for your vote.':!chats.length?'Everything starts with a doodle.':'You’re all caught up.';
 return <div className="editorial-menu personal-home">
 <header className="personal-home-header"><svg viewBox="0 0 451 244" className="personal-wordmark" role="img" aria-label="Doodl Connect"><defs><filter id="home-white-ink" colorInterpolationFilters="sRGB"><feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  -1.19 0 0 0 1.19"/><feComposite in2="SourceGraphic" operator="in"/></filter></defs><image href={brandLogo} width="451" height="244" filter="url(#home-white-ink)"/></svg></header>
 <section className="personal-greeting"><time>{date}</time><h1>Hey, {first}!</h1><p aria-live="polite">{summary}</p><svg className="greeting-underline" viewBox="0 0 164 8" aria-hidden="true"><path d="M2 3Q78 10 162 2" fill="none" stroke="#FFD9CA" strokeWidth="2" strokeLinecap="round"/></svg></section>
 <nav aria-label="Main navigation">{['Chats','Gallery','Profile','Settings'].map((name,i)=><button key={name} onClick={()=>onNavigate(name)}>{name}{i<3?',':''}</button>)}</nav><img src={drawingArtist} alt="" className="menu-artist"/>
 </div>
}
function EditorialPrompt({theme,prompt,onBack,onStart}){return <section className="editorial-prompt"><button className="back-btn" aria-label="Back to chat" onClick={onBack}><ChevronRight className="nav-back-chevron" size={24}/></button><span className="prompt-creature" aria-hidden="true"><Sparkles size={42} strokeWidth={1.2}/></span><small>PROMPT</small><p>Imagine {titleCase(theme?.name||'today’s world')}. Your part is {String(prompt.label||'your drawing').toLowerCase()}. {prompt.description||'What would it look like in your own imagination?'}</p><img src={drawingArtist} alt="" className="prompt-artist"/><Btn onClick={onStart}>Start doodle</Btn></section>}
function NotificationPrompt({busy,onAllow,onSkip}){
 const items=[[Pencil,'Your doodle prompt is ready','7:00 AM'],[Heart,'Voting opens','7:00 PM'],[Eye,'Results are revealed','7:00 AM the next day']];
 return <main className="live-app notify-prompt" aria-labelledby="notify-title">
  <div className="notify-body">
   <div className="notify-bell" aria-hidden="true"><Bell size={64} fill="currentColor" strokeWidth={1.5}/></div>
   <h1 id="notify-title">Never miss your daily doodle</h1>
   <p className="notify-lead">Turn on notifications so Doodl Connect can let you know when something is waiting for you.</p>
   <ul className="notify-list">{items.map(([Icon,title,time])=><li key={title}><span className="notify-item-icon" aria-hidden="true"><Icon size={17}/></span><span><strong>{title}</strong><small>{time}</small></span></li>)}</ul>
  </div>
  <div className="notify-actions">
   <Btn onClick={onAllow} disabled={busy}>{busy?'Asking…':'Allow notifications'}</Btn>
   <button type="button" className="notify-skip" onClick={onSkip}>Not now</button>
   <p className="notify-footnote">You can change this any time in Settings.</p>
  </div>
 </main>;
}
function EmptyGallery({onCreate,hasChat=false,ready=false,waiting=false,past=false}){
 const title=waiting?'Good things take a little time.':past?'Nothing on this page yet.':'Every masterpiece starts with a doodle.';
 const message=waiting?'Your shared artwork will appear here when the round is revealed.':past?'There are no drawings in this round. Find your next doodle in Chats.':hasChat?'Make something with your friends. Your finished drawings will find a home here.':'Start a chat with a friend and make something together. Your finished doodles will appear here.';
 return <section className="gallery-empty-state"><div className="gallery-empty-art"><img src={emptyGalleryArt} alt="An artist hanging their first drawing in an empty gallery"/></div><h2>{title}</h2><p>{message}</p><Btn onClick={onCreate} icon={ArrowRight}>{ready?'Start doodling':hasChat?'Go to chats':'Find a friend'}</Btn></section>
}
function NewPlayerHome({onNewChat,onJoin,onNotice,onActivity,onRanks}){
 const steps=['Add friends with an invite code','Start a 1-on-1 or group chat (up to 4)','Draw each day\u2019s prompt together'];
 return <div className="chats-empty">
  <div className="chats-head">
   <div className="chats-title"><h1>Chats</h1><span className="points-pill">0 pts</span></div>
   <div className="chats-actions">
    <button type="button" className="ring-btn" aria-label="Activity" onClick={onActivity}><Bell size={18} fill="currentColor"/></button>
    <button type="button" className="ring-btn" aria-label="Leaderboard" onClick={onRanks}><span className="bars" aria-hidden="true"><i/><i/><i/></span></button>
    <button type="button" className="plus-btn" aria-label="New chat" onClick={onNewChat}><Plus size={22}/></button>
   </div>
  </div>
  <div className="chats-empty-text"><img className="brand-empty-artist" src={emptyChatArt} alt="" /><h2>No chats yet</h2><p>Add a friend with an invite code to start your first daily doodle together.</p></div>
  <div className="how-it-works"><small>HOW IT WORKS</small>{steps.map((t,i)=><div key={t}><span>{i+1}</span><p>{t}</p></div>)}</div>
  <div className="chats-empty-actions">
   <Btn onClick={onJoin}>Add a friend with a code</Btn>
  </div>
 </div>;
}
const clock=iso=>{if(!iso)return '';const d=new Date(iso);return d.toDateString()===new Date().toDateString()?d.toLocaleTimeString([],{hour:'numeric',minute:'2-digit'}):d.toLocaleDateString([],{month:'short',day:'numeric'})};
const chatTitle=c=>c.kind==='duo'?(c.other_name||c.name):c.name;
const needsDrawing=c=>c.phase==='drawing'&&c.has_part&&!c.has_drawn&&c.member_count>1;
const needsVote=c=>c.phase==='voting'&&!c.has_voted&&c.player_count>=3&&c.member_count>1;
function chatBadge(c){
 if(c.unread_count>0)return{label:'New',n:c.unread_count};
 if(needsVote(c))return{label:'Vote',n:1};
 if(needsDrawing(c))return{label:'Draw',n:1};
 return null;
}
function chatPreview(c,me){
 if(!c.last_body)return c.member_count<2?'Waiting for friends to accept':'No messages yet';
 const who=c.last_kind==='system'?'Doodl Connect':c.last_sender_id===me?'You':(c.last_sender_name||'Artist');
 return who+': '+c.last_body;
}
const REACTIONS=['\u2764\uFE0F','\u{1F602}','\u{1F62E}','\u{1F44F}','\u{1F525}','\u{1F60D}','\u{1F3A8}','\u{1F44D}'];
function ChatsHome({me,points,pointsByFriend,chats,invites,onOpen,onNewChat,onNotice,onRespond,respondBusy,onActivity,onRanks}){
 return <div className="chats-home">
  <div className="chats-head">
   <div className="chats-title"><h1>Chats</h1><span className="points-pill">{points} pts</span></div>
   <div className="chats-actions">
    <button type="button" className="ring-btn bell-btn" aria-label="Chat invites" onClick={onActivity}><Bell size={18} fill="currentColor"/>{invites.length>0&&<span className="bell-count">{invites.length}</span>}</button>
    <button type="button" className="ring-btn" aria-label="All friends leaderboard" onClick={onRanks}><Trophy size={18}/></button><button type="button" className="plus-btn" aria-label="New chat" onClick={onNewChat}><Plus size={22}/></button>
   </div>
  </div>
  
  {invites.length>0&&<section id="chat-invites" className="chat-invites"><small>Chat invites</small>{invites.map(i=><div className="invite-row" key={i.circle_id}>
   <span className="chat-avatar" aria-hidden="true"><IllustratedAvatar name={i.inviter_name}/></span>
   <div><strong>{i.inviter_name}</strong><p>{i.kind==='duo'?'wants to start a 1-on-1 chat':'invited you to “'+i.name+'”'}</p></div>
   <div className="invite-actions"><button type="button" className="decline" disabled={respondBusy} onClick={()=>onRespond(i,false)}>Decline</button><button type="button" className="accept" disabled={respondBusy} onClick={()=>onRespond(i,true)}>Accept</button></div>
  </div>)}</section>}
  <small className="your-chats">Your chats</small>
  {chats.length===0?<p className="chats-none">No chats yet. Tap + to start one with a friend.</p>:<div className="chat-list">{chats.map(c=>{const b=chatBadge(c),title=chatTitle(c);return <button type="button" key={c.circle_id} className="chat-row" onClick={()=>onOpen(c)}>
   <span className="chat-avatar" aria-hidden="true"><IllustratedAvatar name={title}/></span>
   <span className="chat-main"><span className="chat-line"><span className="chat-title"><strong>{title}</strong>{c.kind==='duo'&&pointsByFriend[c.other_user_id]!=null&&<em className="pts-outline">{pointsByFriend[c.other_user_id]} pts</em>}</span><time>{clock(c.last_at||c.created_at)}</time></span>
    <span className="chat-line"><span className="chat-preview">{chatPreview(c,me)}</span>{b&&<span className="chat-badge"><i>{b.label}</i><b>{b.n}</b></span>}</span></span>
  </button>})}</div>}
 </div>;
}
function FriendsLeaderboard({friends,me,profile,points,onBack,title='Leaderboard',description='Everyone you’ve added, with points from every chat.'}){
 const rows=[{id:me,name:profile?.display_name||'You',points:Number(points)||0,profile},...friends.filter(f=>f.friend_id!==me).map(f=>({id:f.friend_id,name:f.display_name,points:Number(f.points)||0,profile:{display_name:f.display_name}}))].sort((a,b)=>b.points-a.points||a.name.localeCompare(b.name));
 const rank=1+rows.filter(r=>r.points>(Number(points)||0)).length;
 return <div className="screen supplemental-screen"><div className="room-head"><button className="back-btn" aria-label="Back" onClick={onBack}><ChevronRight className="nav-back-chevron" size={24}/></button><h1>{title}</h1></div><p className="screen-subtitle">{description}</p><div className="rank-summary"><small>YOUR RANK</small><h2>You’re #{rank}</h2><p>{Number(points)||0} pts total</p></div><div className="rank-rows">{rows.map(r=><div key={r.id} className={'rank-row '+(r.id===me?'rank-self':'')}><b>{1+rows.filter(x=>x.points>r.points).length}</b><Avatar profile={r.profile} size={40}/><strong>{r.id===me?'You':r.name}</strong><span>{r.points} pts</span></div>)}</div></div>
}
function ActivityScreen({chats,invites,busy,onBack,onOpen,onRespond,onMark}){
 const unread=chats.filter(c=>Number(c.unread_count)>0);
 const ready=chats.filter(c=>!unread.includes(c)&&(needsDrawing(c)||needsVote(c)));
 return <div className="screen supplemental-screen"><div className="room-head"><button className="back-btn" aria-label="Back to chats" onClick={onBack}><ChevronRight className="nav-back-chevron" size={24}/></button><h1>Activity</h1>{unread.length>0&&<button className="activity-mark" onClick={onMark}>Mark chats read</button>}</div>
 {invites.length>0&&<><small className="activity-label">INVITATIONS</small>{invites.map(i=><div className="activity-row unread" key={i.circle_id}><Avatar profile={{display_name:i.inviter_name}}/><div><strong>{i.inviter_name} invited you</strong><p>{i.name}</p><div className="invite-actions"><button disabled={busy} className="decline" onClick={()=>onRespond(i,false)}>Decline</button><button disabled={busy} className="accept" onClick={()=>onRespond(i,true)}>Accept</button></div></div></div>)}</>}
 {unread.length>0&&<><small className="activity-label">UNREAD CHATS</small>{unread.map(c=><button className="activity-row unread" key={c.circle_id} onClick={()=>onOpen(c)}><Avatar profile={{display_name:chatTitle(c)}}/><div><strong>{chatTitle(c)}</strong><p>{c.last_body||'New activity'} · {clock(c.last_at)}</p></div><i/></button>)}</>}
 {ready.length>0&&<><small className="activity-label">READY FOR YOU</small>{ready.map(c=><button className="activity-row" key={c.circle_id} onClick={()=>onOpen(c)}><span className="activity-symbol">{needsVote(c)?<Heart size={20}/>:<Pencil size={20}/>}</span><div><strong>{needsVote(c)?'Voting is open':'Your doodle is ready'}</strong><p>{chatTitle(c)}</p></div><ChevronRight size={17}/></button>)}</>}
 {!invites.length&&!unread.length&&!ready.length&&<div className="empty-small"><Bell size={32}/><h3>You're all caught up.</h3><p>New chat invitations and drawing activity will appear here.</p></div>}</div>
}
function FriendResult({toast,title,heading,friend,text,primary,onPrimary,secondary,onSecondary,onBack}){
 return <div className="screen add-friend">
  <div className="friend-toast" role="status"><Check size={18}/><span>{toast}</span></div>
  <div className="add-friend-head"><button type="button" className="back-btn" aria-label="Back" onClick={onBack}><ChevronRight className="nav-back-chevron" size={24}/></button><h1>{title}</h1></div>
  <div className="friend-added">
   <div className="friend-check" aria-hidden="true"><Check size={44} strokeWidth={3}/></div>
   <h2>{heading}</h2>
   <div className="friend-card"><span className="friend-avatar" aria-hidden="true"><IllustratedAvatar name={friend.name}/></span><strong>{friend.name}</strong><span className="friend-points">{friend.points} pts</span></div>
   <p>{text}</p>
  </div>
  <div className="add-friend-actions"><Btn onClick={onPrimary}>{primary}</Btn><Btn secondary onClick={onSecondary}>{secondary}</Btn></div>
 </div>;
}
function FriendJoined({friend,onBack,onChat}){
 const f={id:friend.friend_id,name:friend.display_name,points:Number(friend.points)||0};
 return <FriendResult toast={f.name+' joined with your invite code'} title="New friend" heading="New friend!" friend={f} text={f.name+' used your invite code'+(friend.code?' '+friend.code:'')+' to add you. Start a chat to begin your first daily doodle.'} primary={'Start a chat with '+f.name} onPrimary={()=>onChat(f)} secondary="Back to chats" onSecondary={onBack} onBack={onBack}/>;
}
function AddFriend({onBack,onAdded,onChat,onNotice}){
 const[myCode,setMyCode]=useState(''),[codeError,setCodeError]=useState(false);
 const[friendCode,setFriendCode]=useState(''),[added,setAdded]=useState(null),[sending,setSending]=useState(false),[problem,setProblem]=useState('');
 const loadCode=useCallback(()=>{setCodeError(false);myFriendCode().then(setMyCode).catch(()=>setCodeError(true))},[]);
 useEffect(()=>{loadCode()},[loadCode]);
 const valid=/^DOOD-\d{4}$/.test(friendCode)&&friendCode!==myCode;
 const edit=v=>{setProblem('');const digits=v.replace(/\D/g,'').slice(0,4);setFriendCode(digits?'DOOD-'+digits:'')};
 const submit=async()=>{
  if(!valid||sending)return;
  setSending(true);setProblem('');
  try{const f=await addFriendByCode(friendCode);setAdded({id:f.friend_id,name:f.display_name,points:Number(f.points)||0,already:f.already_friends});onAdded?.()}
  catch(e){setProblem(explainError(e))}
  finally{setSending(false)}
 };
 if(added)return <FriendResult toast={added.already?added.name+' is already your friend':added.name+' was added to your friends'} title="Add a friend" heading={added.already?'Already friends':'Friend added!'} friend={added} text={(added.already?'You and '+added.name+' are already friends. ':'We let '+added.name+' know you added them. ')+'Start a chat to begin your first daily doodle.'} primary={'Start a chat with '+added.name} onPrimary={()=>onChat(added)} secondary="Add another friend" onSecondary={()=>{setAdded(null);setFriendCode('')}} onBack={onBack}/>;
 return <div className="screen add-friend">
  <div className="add-friend-head"><button type="button" className="back-btn" aria-label="Back" onClick={onBack}><ChevronRight className="nav-back-chevron" size={24}/></button><h1>Add a friend</h1></div>
  <p className="add-friend-lead">Share your code with a friend, or enter theirs to connect.</p>
  <section className="my-code" aria-label="Your invite code">
   <small>Your invite code</small>
   <strong>{myCode||(codeError?'Unavailable':'…')}</strong>
   {codeError&&<button type="button" className="sheet-link" onClick={loadCode}>Try again</button>}
   <div className="my-code-actions"><Btn secondary icon={Copy} disabled={!myCode} onClick={async()=>{try{await navigator.clipboard.writeText(myCode);onNotice('Code copied.')}catch{onNotice('Could not copy. Select the code and copy it.')}}}>Copy</Btn><Btn secondary icon={Share2} disabled={!myCode} onClick={async()=>{try{if(navigator.share)await navigator.share({title:'Doodl Connect',text:'Add me on Doodl Connect with my invite code: '+myCode});else{await navigator.clipboard.writeText(myCode);onNotice('Code copied.')}}catch(e){if(e?.name!=='AbortError')onNotice('Could not share. Try copying your code instead.')}}}>Share</Btn></div>
  </section>
  <div className="or-divider"><span/><small>or</small><span/></div>
  <label className="add-friend-field"><small>Enter a friend's code</small><div className="friend-code-entry"><span aria-hidden="true">DOOD–</span><input aria-label="Four-digit friend invite code" className="field-input" value={friendCode.replace(/^DOOD-/, '')} onChange={e=>edit(e.target.value)} placeholder="1234" autoComplete="off" inputMode="numeric" aria-describedby="friend-code-help"/></div><small id="friend-code-help">Enter the four digits from your friend’s invite code.</small></label>
  {friendCode&&friendCode===myCode&&<p className="add-friend-problem" role="alert">That is your own invite code.</p>}
  {problem&&<p className="add-friend-problem" role="alert">{problem}</p>}
  <Btn disabled={!valid||sending} onClick={submit}>{sending?'Adding…':'Add friend'}</Btn>
 </div>;
}
function NewChat({friends,startWith,busy,onBack,onAddFriend,onStart}){
 const[kind,setKind]=useState('one');
 const[picked,setPicked]=useState(startWith?[startWith]:[]);
 const[chatName,setChatName]=useState('');
 const toggle=id=>setPicked(list=>kind==='one'?[id]:list.includes(id)?list.filter(x=>x!==id):list.length<3?[...list,id]:list);
 const choose=k=>{setKind(k);setPicked(list=>k==='one'?list.slice(0,1):list)};
 const first=friends.find(f=>f.friend_id===picked[0]);
 const ready=kind==='one'?picked.length===1:picked.length>=2&&chatName.trim().length>=2;
 return <div className="screen new-chat">
  <div className="add-friend-head"><button type="button" className="back-btn" aria-label="Back" onClick={onBack}><ChevronRight className="nav-back-chevron" size={24}/></button><h1>New chat</h1></div>
  <div className="chat-kind" role="group" aria-label="Chat type">{[['one','1-on-1'],['group','Group']].map(([k,label])=><button key={k} type="button" aria-pressed={kind===k} className={kind===k?'active':''} onClick={()=>choose(k)}>{label}</button>)}</div>
  {kind==='group'&&<label className="add-friend-field"><small>Chat name</small><input className="field-input" value={chatName} onChange={e=>setChatName(e.target.value)} placeholder="Name your chat" maxLength={40}/></label>}
  <div className="friends-head"><span>{kind==='one'?'Choose a friend':'Choose friends'}</span><span>{kind==='one'?'Pick 1 friend':picked.length+' of 3 selected'}</span></div>
  <div className="friend-list">
   <button type="button" className="friend-row" onClick={onAddFriend}><span className="add-icon" aria-hidden="true"><Plus size={20}/></span><strong>Add a friend</strong><ChevronRight className="row-chevron" size={22} aria-hidden="true"/></button>
   {friends.map(f=>{const on=picked.includes(f.friend_id);return <button key={f.friend_id} type="button" className="friend-row" role={kind==='one'?'radio':'checkbox'} aria-checked={on} onClick={()=>toggle(f.friend_id)}>
    <span className="friend-avatar" aria-hidden="true"><IllustratedAvatar name={f.display_name}/></span><strong>{f.display_name}</strong><span className="friend-points">{Number(f.points)||0} pts</span>
    {kind==='one'?<span className={'radio-dot'+(on?' on':'')} aria-hidden="true"/>:<span className={'friend-check-box'+(on?' on':'')} aria-hidden="true">{on&&<Check size={15} strokeWidth={3}/>}</span>}
   </button>})}
   {!friends.length&&<p className="friend-empty">No friends yet. Add one with an invite code.</p>}
  </div>
  <div className="add-friend-actions"><Btn disabled={!ready||busy} onClick={()=>onStart({kind,friendIds:picked,chatName:chatName.trim()})}>{kind==='one'?'Start chat'+(first?' with '+first.display_name:''):'Create chat'}</Btn></div>
 </div>;
}
function Waiting({message='Loading your circle…'}){return <div className="center-message"><div className="spinner"/><p>{message}</p></div>}
function SetupRequired(){return <div className="setup-page">
 <div className="setup-mark"><Pencil size={30}/></div>
 <div className="eyebrow">DOODL CONNECT / PROJECT SETUP</div>
 <h1>The app is ready for its database.</h1>
 <p>Accounts, private circles, messages, drawings and votes need one dedicated Supabase project. The Vercel deployment does not have a database attached yet.</p>
 <div className="setup-checks">
  <div><Check size={18}/> Full React application</div><div><Check size={18}/> Private-group schema and access rules prepared</div>
  <div><Check size={18}/> Auth, real uploads, messaging and voting code</div>
  <div className="pending"><Clock3 size={18}/> Create/connect a dedicated Supabase project</div>
  <div className="pending"><Clock3 size={18}/> Apply migration and set Vercel environment variables</div>
 </div>
 <p className="setup-note">Required environment variables: <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_PUBLISHABLE_KEY</code>. No user data is collected on this setup screen.</p>
 </div>}
// Separate device identity, backed by Supabase Auth rather than public database access.
let guestPromise=null;
function startGuestSession(){
 if(!guestPromise)guestPromise=(async()=>{
  const existing=await supabase.auth.getSession();
  if(existing.error)throw existing.error;
  if(existing.data.session?.user)return existing.data.session.user;
  const newSession=await supabase.auth.signInAnonymously();
  if(newSession.error)throw newSession.error;
  if(!newSession.data.user)throw new Error('Guest session could not be created.');
  return newSession.data.user;
 })().finally(()=>{guestPromise=null});
 return guestPromise;
}
function GuestUnavailable({error,onRetry}){
 return <main className="guest-unavailable">
  <span className="wordmark">doodl connect</span>
  <div className="guest-unavailable-content"><div className="guest-unavailable-icon"><UsersRound size={29}/></div>
   <h1>Couldn't connect.</h1>
   <p>Check your connection and try again. You don't need an account to play.</p>
   {error&&<p className="guest-error" role="alert">Guest access is temporarily unavailable.</p>}
   <Btn icon={RotateCw} onClick={onRetry}>Try again</Btn>
  </div>
  <p className="guest-footnote">Your drawings and messages stay in your private room.</p>
 </main>;
}
function composeArtwork(theme,members,submissions){
 return new Promise(async(resolve,reject)=>{
  try{
   const available=submissions;
   if(!available.length||available.some(x=>!x.url))throw new Error('One or more drawings could not load. Refresh and try again.');
   const canvas=document.createElement('canvas');const c=canvas.getContext('2d');
   canvas.width=1080;canvas.height=1350;c.fillStyle='#f4f0ea';c.fillRect(0,0,1080,1350);
   c.fillStyle='#1d1e20';c.font='bold 24px Arial';c.fillText('DOODL CONNECT / MADE TOGETHER',62,78);
   c.font='bold 50px Arial';c.fillText(theme.name,62,151);c.fillStyle='#d96f5e';c.fillRect(62,180,956,4);
   const cols=available.length===1?1:2;const rows=Math.ceil(available.length/cols);
   const cellW=(956-(cols-1)*14)/cols,cellH=Math.min(956,(995-(rows-1)*14)/rows);
   for(let i=0;i<available.length;i++){
    const item=available[i],x=available.length===3&&i===2?62+(956-cellW)/2:62+(i%cols)*(cellW+14),y=211+Math.floor(i/cols)*(cellH+14);
    c.fillStyle='#ded8d1';c.fillRect(x,y,cellW,cellH);
    const res=await fetch(item.url);if(!res.ok)throw new Error('Could not load every drawing. Try again.');
    const blob=await res.blob();
    const img=await createImageBitmap(blob);
    const scale=Math.min(cellW/img.width,cellH/img.height);const w=img.width*scale,h=img.height*scale;
    c.drawImage(img,x+(cellW-w)/2,y+(cellH-h)/2,w,h);img.close?.();
   }
   c.fillStyle='#242526';c.font='24px Arial';c.fillText('Made by '+available.length+' '+(available.length===1?'artist':'artists')+' · Doodl Connect',62,1287);
   canvas.toBlob(b=>b?resolve(b):reject(new Error('Could not export artwork')),'image/png');
  }catch(e){reject(e)}
 });
}
function MemberPicker({circle,members,me,onReport,onBlock}){
 return <div className="member-list">{members.map(member=><div className="member-row" key={member.user_id}>
  <Avatar profile={member.profile} size={42}/><div className="member-identity"><strong>{member.profile.display_name}{member.user_id===me?' (you)':''}</strong><small>{member.user_id===circle.owner_id?'Host':'Member'}</small></div>
  {member.user_id!==me&&<button className="member-report" onClick={()=>onReport(member.user_id)} aria-label={'Report '+member.profile.display_name}><Flag size={16}/></button>}
 </div>)}</div>;
}
const readPreference=(key,fallback=false)=>{try{return localStorage.getItem('doodl-pref-'+key)===null?fallback:localStorage.getItem('doodl-pref-'+key)==='true'}catch{return fallback}};
const reducedMotion=()=>readPreference('motion')||window.matchMedia('(prefers-reduced-motion: reduce)').matches;
function useDoodlPreferences(demo=false){
 const [motion,setMotion]=useState(()=>demo?false:readPreference('motion')),[large,setLarge]=useState(()=>demo?false:readPreference('large'));
 useEffect(()=>{document.documentElement.classList.toggle('doodl-reduced-motion',motion);document.documentElement.classList.toggle('doodl-large-text',large);if(!demo)try{localStorage.setItem('doodl-pref-motion',String(motion));localStorage.setItem('doodl-pref-large',String(large))}catch{}return()=>{document.documentElement.classList.remove('doodl-reduced-motion','doodl-large-text')}},[motion,large]);
 return {motion,large,setMotion,setLarge};
}
function ProfileStudio({profile,friends=[],points=0,chats=[],code,onSave,onAdd,onChat,onBlock,onReport,onGallery,onBack}){
 const initial=()=>{try{const v=localStorage.getItem('doodl-avatar-'+profile?.display_name);if(v!==null&&/^[0-3]$/.test(v))return Number(v)}catch{}return avatarIndex(profile?.display_name)};
 const [editing,setEditing]=useState(false),[name,setName]=useState(profile?.display_name||''),[avatar,setAvatar]=useState(initial),[saving,setSaving]=useState(false),[manage,setManage]=useState(false),[feedback,setFeedback]=useState('');
 const save=async()=>{if(saving||name.trim().length<2)return;setSaving(true);setFeedback('');try{await onSave(name.trim(),avatar);setEditing(false)}catch(e){setFeedback(explainError(e))}finally{setSaving(false)}};
 const share=async()=>{try{if(navigator.share)await navigator.share({text:'Add me on Doodl Connect: '+code});else{await navigator.clipboard.writeText(code);setFeedback('Invite code copied.')}}catch(e){if(e.name!=='AbortError')setFeedback('Could not share. Try copying your code.')}};
 const copy=async()=>{try{await navigator.clipboard.writeText(code);setFeedback('Invite code copied.')}catch{setFeedback('Select and copy the code above.')}};
 return <div className="profile-studio"><header className="profile-hero"><div className="profile-topline"><button className="back-btn" aria-label="Back" onClick={onBack}><ChevronRight className="nav-back-chevron" size={24}/></button><button className="profile-edit" onClick={()=>{setName(profile?.display_name||'');setAvatar(initial());setEditing(!editing);setFeedback('')}}>{editing?'Cancel':'Edit profile'} <Pencil size={15}/></button></div><div className="profile-hero-avatar"><Avatar profile={profile} size={90}/></div><h1>{profile?.display_name||'Artist'}</h1><p>Your little corner of Doodl.</p></header>
 <div className="profile-body">
 {editing&&<section className="profile-edit-panel"><label className="field-label" htmlFor="edit-name">YOUR DISPLAY NAME OR NICKNAME</label><input id="edit-name" className="field-input" maxLength={32} value={name} onChange={e=>setName(e.target.value)}/><small>Choose a character</small><div className="profile-avatar-options">{[0,1,2,3].map(i=><button key={i} aria-label={'Character '+(i+1)} aria-pressed={i===avatar} onClick={()=>setAvatar(i)}><span className="illustrated-avatar" style={{backgroundImage:'url('+avatarSheet+')',backgroundPosition:(i%2?'100%':'0%')+' '+(i>=2?'100%':'0%')}}/></button>)}</div><Btn disabled={saving||name.trim().length<2} onClick={save}>{saving?'Saving…':'Save changes'}</Btn></section>}
 <div className="profile-stats">{[[points,'Points'],[friends.length,'Friends'],[chats.length,'Chats']].map(([n,label])=><div key={label}><strong>{n}</strong><small>{label}</small></div>)}</div>
 <section className="profile-invite"><small>YOUR PRIVATE INVITE CODE</small><div><strong>{code||'Unavailable'}</strong><button disabled={!code} onClick={copy} aria-label="Copy invite code"><Copy size={20}/></button><button disabled={!code} onClick={share} aria-label="Share invite code"><Share2 size={20}/></button></div><p>Only share this with people you know.</p></section>
 {feedback&&<p className="profile-feedback" role="status">{feedback}</p>}
 <section className="profile-friends"><div className="profile-section-heading"><h2>My friends</h2><button onClick={onAdd}><Plus size={17}/> Add</button></div>{friends.length?<><div className="profile-friends-list">{friends.map(f=><div key={f.friend_id}><Avatar profile={{display_name:f.display_name}} size={50}/><span>{f.display_name}</span></div>)}</div><Btn secondary onClick={()=>setManage(!manage)}>{manage?'Done':'Manage friends'}</Btn>{manage&&<div className="profile-manage">{friends.map(f=><div key={f.friend_id}><Avatar profile={{display_name:f.display_name}} size={38}/><strong>{f.display_name}</strong><button aria-label={'Chat with '+f.display_name} onClick={()=>onChat(f.friend_id)}><MessageCircle size={19}/></button><button aria-label={'Report '+f.display_name} onClick={()=>onReport(f.friend_id)}><Flag size={19}/></button><button aria-label={'Block '+f.display_name} onClick={()=>onBlock(f.friend_id)}><Ban size={19}/></button></div>)}</div>}</>:<p className="screen-subtitle">Add someone you know and make something together.</p>}</section>
 <button className="profile-gallery-link" onClick={onGallery}><span><BookOpen size={23}/></span><div><strong>My sketchbook</strong><small>Explore your shared drawings</small></div><ChevronRight size={20}/></button>
 </div></div>
}
function SettingsStudio({prefs,onBack,pushState,onPush,onReplay,onBlocked,blockedCount=0}){
 const [detail,setDetail]=useState(''),[working,setWorking]=useState(false),[feedback,setFeedback]=useState('');
 const entries={privacy:['Private by design','Your profile is not publicly searchable. Friends connect through private invite codes. Drawings and messages stay in your chats. All contributing artists must approve external artwork sharing.'],guidelines:['Keep Doodl kind','Respect other people’s drawings. Do not share personal information, bully others, or post inappropriate content. You can report messages, artwork or users and block someone at any time. If something makes you feel unsafe, tell a trusted adult.'],help:['How to play','Open a chat to find its daily theme and your assigned part. Draw for up to ten minutes; you can pause. In group rounds, vote for a friend’s drawing. When results are ready, explore the gallery and see what you made together.'],account:['Your account','You are using a guest account on this browser. Clearing browser data can make you lose access to your profile. Account recovery and account deletion are not yet available in this student prototype.'],about:['About Doodl Connect','A collaborative drawing experience for friends. This is a student prototype; some account and notification features are still in development.']};
 const item=(Icon,label,action,sub)=> <button className="settings-row" onClick={action}><Icon size={20}/><span><strong>{label}</strong>{sub&&<small>{sub}</small>}</span><ChevronRight size={17}/></button>;
 const toggle=(label,desc,value,change)=><button className="settings-row" role="switch" aria-checked={value} onClick={()=>change(!value)}><span><strong>{label}</strong><small>{desc}</small></span><span className={'settings-switch '+(value?'on':'')} aria-hidden="true"><i/></span></button>;
 if(detail)return <div className="screen settings-studio"><div className="room-head"><button className="back-btn" aria-label="Back to settings" onClick={()=>setDetail('')}><ArrowLeft size={22}/></button><h1>{entries[detail][0]}</h1></div><p className="settings-detail-copy">{entries[detail][1]}</p>{detail==='help'&&<Btn onClick={onReplay}>Replay tutorial</Btn>}</div>;
 return <div className="screen settings-studio"><div className="room-head"><button className="back-btn" aria-label="Back" onClick={onBack}><ChevronRight className="nav-back-chevron" size={24}/></button><h1>Settings</h1></div>
 <section><h2>Notifications</h2><div className="settings-group"><button className="settings-row" disabled={working||pushState==='unavailable'||pushState==='blocked'} onClick={async()=>{setWorking(true);setFeedback('');try{await onPush(pushState!=='on')}catch(e){setFeedback(explainError(e))}finally{setWorking(false)}}}><Bell size={20}/><span><strong>Daily doodle reminders</strong><small>{pushState==='blocked'?'Blocked in browser settings':pushState==='unavailable'?'Unavailable on this device':pushState==='on'?'On for this device':'Off for this device'}</small></span><span className={'settings-switch '+(pushState==='on'?'on':'')}><i/></span></button></div><p>Turn reminders off whenever you need a break.</p>{feedback&&<p role="status">{feedback}</p>}</section>
 <section><h2>Privacy &amp; safety</h2><div className="settings-group">{item(Shield,'Private by design',()=>setDetail('privacy'))}{item(Ban,'Blocked accounts',onBlocked,blockedCount+' blocked')}{item(Flag,'Community guidelines',()=>setDetail('guidelines'))}</div></section>
 <section><h2>Accessibility</h2><div className="settings-group">{toggle('Reduce motion','Less movement during transitions',prefs.motion,prefs.setMotion)}{toggle('Larger text','Make reading more comfortable',prefs.large,prefs.setLarge)}</div></section>
 <section><h2>Help &amp; account</h2><div className="settings-group">{item(BookOpen,'How to play',()=>setDetail('help'))}{item(RotateCw,'Replay tutorial',onReplay)}{item(UserRound,'Account information',()=>setDetail('account'))}{item(Info,'About Doodl Connect',()=>setDetail('about'))}</div></section>
 </div>
}
function BlockedStudio({rows,onBack,onUnblock}){const [busy,setBusy]=useState(''),[feedback,setFeedback]=useState('');return <div className="screen settings-studio"><div className="room-head"><button className="back-btn" aria-label="Back to settings" onClick={onBack}><ChevronRight className="nav-back-chevron" size={24}/></button><h1>Blocked accounts</h1></div><p className="screen-subtitle">Blocking helps you control who you interact with.</p>{rows.length?rows.map((r,i)=><div className="blocked-row" key={r.id}><Ban size={20}/><strong>{r.name||'Blocked account '+(i+1)}</strong><button disabled={!!busy} onClick={async()=>{if(!window.confirm('Unblock this account?'))return;setBusy(r.id);setFeedback('');try{await onUnblock(r.id)}catch(e){setFeedback(explainError(e))}finally{setBusy('')}}}>Unblock</button></div>):<div className="empty-small"><Shield size={32}/><h3>No blocked accounts</h3></div>}{feedback&&<p role="alert">{feedback}</p>}</div>}
async function saveCharacter(userId,index){
 const img=new Image();img.src=avatarSheet;await img.decode();
 const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
 const sw=img.naturalWidth/2.1875,sh=img.naturalHeight/2.302;
 canvas.getContext('2d').drawImage(img,index%2?img.naturalWidth-sw:0,index>=2?img.naturalHeight-sh:0,sw,sh,0,0,256,256);
 const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('Could not prepare character')),'image/png'));
 await uploadAvatar(userId,new File([blob],'character.png',{type:'image/png'}));
}

function Doodl() {
 const[user,setUser]=useState(undefined),[profile,setProfile]=useState(null);
 const prefs=useDoodlPreferences(),[profileCode,setProfileCode]=useState(''),[pushState,setPushState]=useState('off'),[blockedRows,setBlockedRows]=useState([]),[replaying,setReplaying]=useState(()=>new URLSearchParams(window.location.search).get('tutorial')==='1');
 const checkPush=async()=>{if(!('Notification' in window)||!('serviceWorker' in navigator)||!('PushManager' in window)){setPushState('unavailable');return}if(Notification.permission==='denied'){setPushState('blocked');return}try{const reg=await navigator.serviceWorker.getRegistration('/');const sub=await reg?.pushManager.getSubscription();setPushState(Notification.permission==='granted'&&sub?'on':'off')}catch{setPushState('off')}};
 const refreshBlocked=async()=>{if(!user?.id)return;const blocks=await listBlocks(user.id);const ids=blocks.map(b=>b.blocked_id);let people=[];try{people=await allProfiles(ids)}catch{}setBlockedRows(ids.map(id=>({id,name:people.find(p=>p.id===id)?.display_name||''})));setBlocked(ids)};
 const setReminder=async(on)=>{try{if(on)await enablePush(user.id,group?.timezone);else await disablePush(user.id)}finally{await checkPush()}};

 const[guestError,setGuestError]=useState('');
 const[splashDone,setSplashDone]=useState(false);
 const[tutorialDone,setTutorialDone]=useState(()=>{try{return localStorage.getItem('doodl-tutorial-v2')==='done'}catch{return false}});
 const tutorialPreviewRequested=new URLSearchParams(window.location.search).get('tutorial')==='1';
 const finishTutorial=()=>{try{localStorage.setItem('doodl-tutorial-v2','done')}catch{}setTutorialDone(true);setNotifyDone(true)};
 const[notifyDone,setNotifyDone]=useState(tutorialDone),[notifyBusy,setNotifyBusy]=useState(false);
 useEffect(()=>{const t=setTimeout(()=>setSplashDone(true),2000);return()=>clearTimeout(t)},[]);
 const[groups,setGroups]=useState([]),[groupId,setGroupId]=useState('');
 const[screen,setScreen]=useState('menu'),[modal,setModal]=useState('');
 const scrollRegion=useRef(null),[friendReturn,setFriendReturn]=useState('home'),[newChatReturn,setNewChatReturn]=useState('home'),[galleryReturn,setGalleryReturn]=useState('menu');
 useEffect(()=>{if(scrollRegion.current)scrollRegion.current.scrollTop=0},[screen]);
 useEffect(()=>{if(!user?.id)return;if(screen==='profile'){myFriendCode().then(setProfileCode).catch(()=>setProfileCode(''));loadFriends();}if(screen==='settings'||screen==='blocked'){checkPush();refreshBlocked().catch(handleError)}},[screen,user?.id]);
 const[composing,setComposing]=useState(false),[combinedArt,setCombinedArt]=useState('');
 useEffect(()=>()=>{if(combinedArt)URL.revokeObjectURL(combinedArt)},[combinedArt]);
 const[busy,setBusy]=useState(false),[error,setError]=useState(''),[toast,setToast]=useState('');
 const[members,setMembers]=useState([]),[loadedBoard,setBoard]=useState(null),[previous,setPrevious]=useState(null);
 const[chat,setChat]=useState([]),[scores,setScores]=useState([]);
 const[history,setHistory]=useState([]),[historyMore,setHistoryMore]=useState(false),[roundVotes,setRoundVotes]=useState([]),[blocked,setBlocked]=useState([]);
 const[historyBusy,setHistoryBusy]=useState(false),[sending,setSending]=useState(false);
 const chatEnd=useRef(null),chatScroll=useRef(null);
 const[newCircle,setNewCircle]=useState(''),[playerCount,setPlayerCount]=useState(3),[joinCode,setJoinCode]=useState('');
 const initialInvite='';
 const[message,setMessage]=useState(''),[comment,setComment]=useState(''),[selectedDrawing,setSelectedDrawing]=useState(null),[comments,setComments]=useState([]);
 const[displayName,setDisplayName]=useState(''),[now,setNow]=useState(new Date()),[avatarBusy,setAvatarBusy]=useState(false);
 const[reportTarget,setReportTarget]=useState(null),[reportReason,setReportReason]=useState('');
 const[loading,setLoading]=useState(false),[profileLoading,setProfileLoading]=useState(false);
 const activeGroupRef=useRef('');
 const namePrompted=useRef(false);
 const[friendNotices,setFriendNotices]=useState([]),[friends,setFriends]=useState([]),[chatWith,setChatWith]=useState('');
 const loadFriends=useCallback(()=>listFriends().then(setFriends).catch(()=>{}),[]);
 const loadFriendNotices=useCallback(()=>pendingFriendNotices().then(setFriendNotices).catch(()=>{}),[]);
 useEffect(()=>{if(!user?.id)return;loadFriendNotices();loadFriends();return watchFriendships(user.id,()=>{loadFriendNotices();loadFriends()})},[user?.id,loadFriendNotices,loadFriends]);
 // A friend used my code: show the "New friend" screen once onboarding is done, but never interrupt drawing.
 useEffect(()=>{if(notifyDone&&friendNotices.length&&(screen==='home'||screen==='addfriend'))setScreen('friendjoined')},[notifyDone,friendNotices,screen]);
 const openNewChat=id=>{setNewChatReturn(screen==='profile'?'profile':screen==='addfriend'?(friendReturn==='newchat'?newChatReturn:friendReturn):'home');if(friendNotices.some(n=>n.friend_id===id))markFriendNoticeSeen(id).catch(()=>{});setChatWith(id||'');setFriendNotices(l=>l.filter(n=>n.friend_id!==id));setScreen('newchat')};
 const dismissFriendNotice=async()=>{const n=friendNotices[0];if(n){try{await markFriendNoticeSeen(n.friend_id)}catch{}}setFriendNotices(l=>l.slice(1));setScreen('home')};
 const[duoRows,setDuoRows]=useState([]),[reacts,setReacts]=useState([]),[morePicker,setMorePicker]=useState(false),[myPts,setMyPts]=useState(0),[chats,setChats]=useState([]),[invites,setInvites]=useState([]),[chatsLoaded,setChatsLoaded]=useState(false),[respondBusy,setRespondBusy]=useState(false),[status,setStatus]=useState([]);
  const activeDrawingRef=useRef(null);
 const group=groups.find(g=>g.id===groupId)||null;
 const board=loadedBoard?.round?.circle_id===groupId?loadedBoard:null;
 activeGroupRef.current=group?.id||'';
 const mode=gameMode(group?.player_count);
 const roomReady=Boolean(group&&board&&members.length>=Math.min(2,group.player_count));
 const canQuickStart=Boolean(group&&board&&group.owner_id===user?.id&&roomReady&&members.length===group.player_count&&!board.round.quick_started_at&&!board.submissions.length);
 const theme=THEMES[board?.round?.theme_index]||THEMES[0];
 const mine=board?.parts.find(p=>p.user_id===user?.id);
 const prompt={label:theme.prompt[mine?.prompt_index||0]||'Your prompt',description:theme.description[mine?.prompt_index||0]||''};
 const mySubmission=board?.submissions.find(s=>s.user_id===user?.id);
 const phase=board?.phase||'upcoming';
 const drawingExpired=Boolean(board?.session?.deadline&&new Date(board.session.deadline).getTime()<=now.getTime());
 const friendPts=useMemo(()=>Object.fromEntries(friends.map(f=>[f.friend_id,Number(f.points)||0])),[friends]);
  const people=useMemo(()=>Object.fromEntries(members.map(m=>[m.user_id,m.profile])),[members]);
 const handleError=(e)=>{setError(explainError(e));};
 const alert=(text)=>setToast(text);
 useEffect(()=>{if(!toast)return;const t=setTimeout(()=>setToast(''),3400);return()=>clearTimeout(t)},[toast]);
 const bootGuest=useCallback(async()=>{
  setGuestError('');setUser(undefined);
  try{setUser(await startGuestSession())}
  catch(e){setGuestError(explainError(e));setUser(null)}
 },[]);
 useEffect(()=>{
  if(!supabase)return;
  const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>{
   if(session?.user){setUser(session.user);setGuestError('')}
  });
  bootGuest();
  return()=>subscription.unsubscribe();
 },[bootGuest]);
 useEffect(()=>{
  if(!user?.id||!initialInvite)return;
  setJoinCode(initialInvite);setModal('join');
  const clean=new URL(window.location.href);clean.searchParams.delete('join');window.history.replaceState(null,'',clean.pathname+clean.search+clean.hash);
 },[user?.id,initialInvite]);
 useEffect(()=>{const interval=setInterval(()=>setNow(new Date()),30000);return()=>clearInterval(interval)},[]);
 
 useEffect(()=>{if(screen==='draw'&&board&&board.phase!=='drawing')setScreen('gallery');},[screen,board?.phase]);
 const refreshCircles=useCallback(async()=>{
  if(!user)return;
  const data=await readCircles(user.id);
  setGroups(data);
  setGroupId(previousId=>data.some(g=>g.id===previousId)?previousId:(data[0]?.id||''));
  return data;
 },[user?.id]);
 const loadChats=useCallback(async()=>{
   if(!user?.id)return;
   try{const [c,i,pts]=await Promise.all([listChats(),listChatInvites(),myPoints().catch(()=>0)]);setChats(c);setInvites(i);setMyPts(pts);await refreshCircles();setChatsLoaded(true)}
   catch(e){setChatsLoaded(true);handleError(e)}
  },[user?.id,refreshCircles]);
  useEffect(()=>{
   if(!user?.id)return;
   loadChats();
   const stop=watchChatInvites(user.id,loadChats),t=setInterval(()=>{if(screen==='home')loadChats()},15000);
   return()=>{stop();clearInterval(t)};
  },[user?.id,screen==='home',loadChats]);
  useEffect(()=>{if(screen==='room'&&group)markChatRead(group.id).catch(()=>{})},[screen,group?.id,chat.length]);
  const refreshProfile=useCallback(async()=>{
  if(!user)return;
  setProfileLoading(true);
  try{const p=await readProfile(user.id);let avatar_url='';
   if(p.avatar_path)avatar_url=await signedAvatarUrl(p.avatar_path).catch(()=>'')
   setProfile({...p,avatar_url});setDisplayName(isGuestName(p.display_name)?'':p.display_name)
  }finally{setProfileLoading(false)}
 },[user?.id]);

 useEffect(()=>{if(!user){setGroups([]);setProfile(null);setBoard(null);return}
  Promise.all([refreshProfile(),refreshCircles()]).catch(handleError);
 },[user?.id,refreshProfile,refreshCircles]);
 const refreshGroup=useCallback(async(silent=false)=>{
  if(!group||!user)return;
  const requested=group.id;
  if(!silent)setLoading(true);
  try{
   const [m,b,msg,rank,blocks]=await Promise.all([getMembers(requested),loadRound(requested,user.id),listMessages(requested),group.player_count>=3?leaderboard(requested):Promise.resolve([]),listBlocks(user.id)]);
   const [past,votes,stat]=await Promise.all([listRoundHistory(requested,b.round.day),b.phase==='revealed'&&group.player_count>=3?listRoundVotes(b.round.id):Promise.resolve([]),chatRoundStatus(b.round.id).catch(()=>[])]);
   if(activeGroupRef.current!==requested)return;
   setMembers(m);setBoard(b);setChat(msg);setScores(rank);setBlocked(blocks.map(x=>x.blocked_id));setRoundVotes(votes);setStatus(stat);setHistory(old=>old.length>24&&old[0]?.id===past[0]?.id?old:past);setHistoryMore(old=>past.length===24&&(history.length<=24||old));
  }catch(e){if(activeGroupRef.current===requested)handleError(e)}
  finally{if(!silent&&activeGroupRef.current===requested)setLoading(false)}
 },[group?.id,group?.player_count,user?.id,history.length>24]);
 useEffect(()=>{setBoard(null);setMembers([]);setChat([]);setScores([]);setPrevious(null);setHistory([]);setHistoryMore(false);setRoundVotes([]);activeDrawingRef.current=null;setSelectedDrawing(null);setComments([]);setMessage('');setComment('')},[groupId]);
 useEffect(()=>{const el=chatScroll.current;if(screen==='room'&&el)el.scrollTop=el.scrollHeight;},[chat.length,screen,group?.id,board?.round?.id]);
 useEffect(()=>{
  if(!group)return;
  refreshGroup();
  const update=()=>refreshGroup(true);
  const stop=watchCircle(group.id,update,board?.round?.id);
  const interval=setInterval(update,20000);
  return()=>{stop();clearInterval(interval)};
 },[group?.id,refreshGroup,board?.round?.id]);
 const switchTab=(name)=>{setScreen(name);setModal('');setError('')};
 const [galleryFromMenu,setGalleryFromMenu]=useState(false);
 const navigateMenu=name=>{if(name==='Gallery'){setGalleryReturn('menu');setGalleryFromMenu(true);switchTab('gallery')}else if(name==='Profile'){switchTab('profile')}else switchTab(name==='Chats'?'home':'settings')};
 const startChat=async({kind,friendIds,chatName})=>{
   if(busy)return;setBusy(true);
   try{
    const id=await createChat(kind==='one'?null:chatName,friendIds,Intl.DateTimeFormat().resolvedOptions().timeZone||'America/New_York');
    await loadChats();setGroupId(id);setChatWith('');setScreen('room');
    if(kind!=='one')alert('Invites sent. Friends join when they accept.');
   }catch(e){handleError(e)}finally{setBusy(false)}
  };
  const respondInvite=async(invite,accept)=>{
   setRespondBusy(true);
   try{const joined=await respondChatInvite(invite.circle_id,accept);await loadChats();if(joined){setGroupId(invite.circle_id);setScreen('room')}else alert(accept?'That invite is no longer available.':'Invite declined.')}
   catch(e){handleError(e)}finally{setRespondBusy(false)}
  };
  const create=async()=>{
  const roomName=newCircle.trim()||(playerCount===1?'My studio':playerCount===2?'Drawing duo':'Drawing trio');
  if(roomName.length<2)return alert('Enter a room name with at least two characters.');
  setBusy(true);try{
   const id=await createCircle(roomName,playerCount,Intl.DateTimeFormat().resolvedOptions().timeZone||'America/New_York');
   await refreshCircles();setGroupId(id);setNewCircle('');setModal(playerCount===1?'':'created');setScreen('home');
  }catch(e){handleError(e)}finally{setBusy(false)}
 };
 const join=async()=>{
  setBusy(true);try{const id=await joinCircle(normalizeInvite(joinCode));await refreshCircles();setGroupId(id);setJoinCode('');setModal('');setScreen('home');alert('You joined the room.')}
  catch(e){handleError(e)}finally{setBusy(false)}
 };
 const startSession=durationSeconds=>{if(!roomReady||!mine)throw new Error('Wait for your room and assigned prompt.');return startDrawingSession(board.round.id,durationSeconds)};
 const openHistory=async item=>{setHistoryBusy(true);try{const detail=await getRoundDetails(item.id);if(activeGroupRef.current!==item.circle_id)return;setPrevious(detail);setModal('previous')}catch(e){handleError(e)}finally{setHistoryBusy(false)}};
 const moreHistory=async()=>{if(historyBusy||!board)return;setHistoryBusy(true);const id=group.id;try{const page=await listRoundHistory(id,board.round.day,history.length);if(activeGroupRef.current!==id)return;setHistory(old=>[...old,...page.filter(x=>!old.some(o=>o.id===x.id))]);setHistoryMore(page.length===24)}catch(e){handleError(e)}finally{setHistoryBusy(false)}};
 const launchQuickRound=async()=>{
  if(!group||!canQuickStart)return;
  try{setBusy(true);await startQuickRound(group.id);await refreshGroup(true);alert('Quick round started. You have 10 minutes to draw.');}
  catch(e){handleError(e)}finally{setBusy(false)}
 };
 const onSubmit=async blob=>{
  await submitDrawing(board.round.id,group.id,user.id,blob,mySubmission?.storage_path);
  await refreshGroup(true);setScreen('room');alert('Doodle submitted.');
 };
 const vote=async item=>{
  if(mode!=='trio')return;
  try{await castVote(board.round.id,item.id);await refreshGroup(true);alert('Your vote is saved.')}
  catch(e){handleError(e)}
 };
 const send=async e=>{
  e.preventDefault();if(!message.trim()||sending||!group)return;
  const body=message.trim(),id=group.id;setSending(true);
  try{await sendMessage(id,user.id,body);if(activeGroupRef.current===id){setMessage('');const fresh=await listMessages(id);if(activeGroupRef.current===id)setChat(fresh);}}
  catch(e){handleError(e)}finally{setSending(false)}
 };
 const loadSocial=async(item)=>{
   const id=group?.id;
   try{const [rows,rx]=await Promise.all([listComments(item.id),listReactions(item.id).catch(()=>[])]);
    if(activeGroupRef.current===id&&activeDrawingRef.current===item.id){setComments(rows);setReacts(rx)}}catch(e){handleError(e)}
  };
  const viewDoodle=userId=>{
   const item=board?.submissions.find(s=>s.user_id===userId);if(!item)return;
   activeDrawingRef.current=item.id;setSelectedDrawing(item);setComments([]);setReacts([]);setComment('');setMorePicker(false);setScreen('doodle');
   loadSocial(item);
  };
  const openDrawing=item=>viewDoodle(item.user_id);
  const react=async emoji=>{
   if(!selectedDrawing)return;
   try{await toggleReaction(selectedDrawing.id,emoji);setMorePicker(false);await loadSocial(selectedDrawing)}
   catch(e){handleError(e)}
  };
  useEffect(()=>{
   if(screen!=='doodle'||!selectedDrawing)return;
   const t=setInterval(()=>loadSocial(selectedDrawing),8000);return()=>clearInterval(t);
  },[screen,selectedDrawing?.id,phase,group?.id]);
 const sendComment=async e=>{
  e.preventDefault();if(!comment.trim()||!selectedDrawing)return;
  try{await postComment(selectedDrawing.id,user.id,comment.trim());setComment('');setComments(await listComments(selectedDrawing.id))}
  catch(e){handleError(e)}
 };
 const shareCode=async()=>{
  if(!group)return;
  const invite=new URL(window.location.href);
  invite.pathname='/';invite.hash='';
  invite.searchParams.set('join',group.invite_code);
  const message='Join my Doodl Connect circle, '+group.name+'. Code: '+group.invite_code;
  try{
   if(navigator.share)await navigator.share({title:'Doodl Connect · '+group.name,text:message,url:invite.toString()});
   else{await navigator.clipboard.writeText(invite.toString());alert('Invite link copied.')}
  }catch(e){if(e.name!=='AbortError')alert('Could not share. Copy the code instead.')}
 };
 const copyCode=async()=>{
  if(!group)return;
  try{await navigator.clipboard.writeText(group.invite_code);alert('Code copied.')}
  catch{alert('Your code is '+group.invite_code)}
 };
 const exportArt=async(round)=>{
  if(!round?.submissions?.length)return alert('No drawings to export.');
  setBusy(true);
  try{
   const soloOwn=group?.player_count===1&&round.submissions.length===1&&round.submissions[0].user_id===user.id;
   if(soloOwn&&!canShareRound(round))await approveSharing(round.id,user.id,true);
   else if(!canShareRound(round))return alert('Every contributing artist must approve sharing.');
   if(!(await canExportRound(round.id)))return alert('Sharing permission changed. Refresh your gallery.');
   setComposing(true);const [blob]=await Promise.all([composeArtwork(THEMES[round.theme_index],members,round.submissions),minimumLoaderTime(1200)]);setComposing(false);
   const file=new File([blob],'our-doodl-connect.png',{type:'image/png'});
   if(navigator.canShare&&navigator.canShare({files:[file]}))await navigator.share({files:[file],title:'Our Doodl Connect'});
   else{const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download=file.name;link.click();setTimeout(()=>URL.revokeObjectURL(url),2000);alert('Artwork saved.')}
   await refreshGroup(true);
  }catch(e){if(e.name!=='AbortError')handleError(e)}
  finally{setBusy(false);setComposing(false)}
 };
 const previewCombined=async(round)=>{if(composing||!round?.submissions?.length)return;setComposing(true);try{const [blob]=await Promise.all([composeArtwork(THEMES[round.theme_index],members,round.submissions),minimumLoaderTime(1200)]);setCombinedArt(URL.createObjectURL(blob));setModal('combined')}catch(e){handleError(e)}finally{setComposing(false)}};
 const setSharing=async(round)=>{
  const accepted=round.consents?.some(c=>c.user_id===user.id&&c.approved);
  try{await approveSharing(round.id,user.id,!accepted);if(previous?.id===round.id)setPrevious(await getRoundDetails(round.id));await refreshGroup(true);alert(accepted?'Sharing permission withdrawn.':'You approved group sharing.')}
  catch(e){handleError(e)}
 };
 const saveProfile=async()=>{if(displayName.trim().length<2)return alert('Please enter at least two characters.');
  try{setBusy(true);await updateProfile(user.id,{display_name:displayName.trim()});sessionStorage.setItem('doodl-name-prompt-'+user.id,'1');await refreshProfile();setModal(m=>m==='name'?'':m);}
  catch(e){handleError(e)}finally{setBusy(false)}
 };
 const changeAvatar=async e=>{const file=e.target.files?.[0];if(!file)return;setAvatarBusy(true);
  try{await uploadAvatar(user.id,file);await refreshProfile();alert('Profile photo updated.')}
  catch(e){handleError(e)}finally{setAvatarBusy(false)}
 };
 const submitReport=async()=>{
  if(!reportTarget||reportReason.trim().length<4)return alert('Explain why you are reporting this.');
  try{const category=modal==='report-art'?'drawing':modal==='report-message'?'message':modal==='report-comment'?'comment':'profile';await reportContent(user.id,reportTarget,category,reportReason);setModal('');setReportReason('');alert('Report submitted.')}
  catch(e){handleError(e)}
 };
 const block=async userId=>{
  if(!window.confirm('Block this person? You will no longer see their messages.'))return;
  try{await blockUser(user.id,userId);setBlocked(old=>[...old,userId]);await refreshGroup(true);setModal('');alert('Person blocked.')}
  catch(e){handleError(e)}
 };
 const exitCircle=async()=>{
  if(!window.confirm(group?.owner_id===user.id?'Delete this chat and its artwork for everyone?':'Leave this chat? Your permission to share its artwork will be withdrawn.'))return;
  try{await leaveCircle(group.id,group.owner_id===user.id);setModal('');setScreen('home');await loadChats();alert(group.owner_id===user.id?'Chat deleted.':'You left the chat.')}
  catch(e){handleError(e)}
 };
 if(!splashDone)return <AppLoad/>;
 if(!backendConfigured)return <SetupRequired/>;
 if(user===undefined)return <Waiting message="Opening your studio…"/>;
 if(!user)return <GuestUnavailable error={guestError} onRetry={bootGuest}/>;
 if(replaying&&profile)return <NotebookTutorial preview key={'replay-'+user.id} profile={profile} user={user} onFinish={()=>{setReplaying(false);if(tutorialPreviewRequested){const url=new URL(window.location.href);url.searchParams.delete('tutorial');window.history.replaceState(null,'',url.pathname+url.search+url.hash);setScreen('menu')}else setScreen('settings')}} onSave={async()=>{}} onAdded={()=>{}} onNotify={async()=>{}}/>;
 if(!tutorialDone){if(!profile)return <Waiting message="Preparing your notebook…"/>;return <NotebookTutorial key={user.id} profile={profile} user={user} onFinish={finishTutorial} onSave={async(name,index)=>{await updateProfile(user.id,{display_name:name});try{localStorage.setItem('doodl-avatar-'+name,String(index))}catch{}await saveCharacter(user.id,index);await refreshProfile()}} onAdded={loadFriends} onNotify={()=>enablePush(user.id,group?.timezone)}/>;}
 if(screen==='prompt'&&group&&roomReady&&mine&&!mySubmission&&board?.phase==='drawing')return <main className="live-app"><EditorialPrompt theme={theme} prompt={prompt} onBack={()=>switchTab('room')} onStart={()=>switchTab('draw')}/></main>;
 if(screen==='draw'&&group&&roomReady&&mine&&!mySubmission&&board?.phase==='drawing')return <><Canvas key={board.round.id+user.id} roundId={board.round.id} userId={user.id} prompt={prompt} theme={theme} existing={mySubmission} session={board.session} onStartSession={startSession} onPauseSession={()=>pauseDrawingSession(board.round.id)} onResumeSession={()=>resumeDrawingSession(board.round.id)} onClose={()=>{switchTab('room');refreshGroup(true)}} onSubmit={onSubmit} onMessage={alert}/>{toast&&<div className="global-notice">{toast}</div>}</>;
 return <div className="live-app">
  
  <main ref={scrollRegion} className="live-scroll" data-screen={screen}>
   {screen==='menu'&&<IllustratedMenu onNavigate={navigateMenu} profile={profile} chats={chats} loaded={chatsLoaded}/>}
   {['home'].includes(screen)&&<div className="menu-back-wrap"><button className="back-btn" aria-label="Back to main menu" onClick={()=>switchTab('menu')}><ArrowLeft size={22}/></button></div>}
   {error&&<div className="inline-error" role="alert"><span>{error}</span><button onClick={()=>setError('')} aria-label="Dismiss error"><X size={17}/></button></div>}
   {screen==='newchat'&&<NewChat key={chatWith} friends={friends} startWith={chatWith} onBack={()=>switchTab(newChatReturn)} onAddFriend={()=>{setFriendReturn('newchat');switchTab('addfriend')}} busy={busy} onStart={startChat}/>}
   {screen==='friendjoined'&&friendNotices[0]&&<FriendJoined friend={friendNotices[0]} onBack={dismissFriendNotice} onChat={f=>openNewChat(f.id)}/>}
   {screen==='addfriend'&&<AddFriend onBack={()=>switchTab(friendReturn)} onAdded={loadFriends} onChat={f=>openNewChat(f.id)} onNotice={alert}/>}
   {screen==='home'&&(!chatsLoaded?<Waiting message="Opening your chats…"/>:(!chats.length&&!invites.length)?<div className="screen home-screen"><NewPlayerHome onActivity={()=>switchTab('activity')} onRanks={()=>switchTab('friendsrank')} onNewChat={()=>openNewChat('')} onJoin={()=>{setFriendReturn('home');switchTab('addfriend')}} onNotice={alert}/></div>:<div className="screen home-screen"><ChatsHome onActivity={()=>switchTab('activity')} onRanks={()=>{loadFriends();switchTab('friendsrank')}} me={user.id} points={myPts} pointsByFriend={friendPts} chats={chats} invites={invites} respondBusy={respondBusy} onOpen={c=>{setGroupId(c.circle_id);setScreen('room')}} onNewChat={()=>openNewChat('')} onNotice={alert} onRespond={respondInvite}/></div>)}
  {screen==='room'&&group&&(()=>{
   const other=members.find(m=>m.user_id!==user.id),title=group.kind==='duo'?(other?.profile?.display_name||group.name):group.name;
   const stateOf=id=>status.find(s=>s.user_id===id)?.state||'not_started';
   const label={done:'Done',drawing:'Drawing',not_started:'Not started'};
   const waitingFriends=members.length<2;
   return <div className="screen room-screen">
   <div className="room-head"><button type="button" className="back-btn" aria-label="Back to chats" onClick={()=>switchTab('home')}><ArrowLeft size={24}/></button>{group.kind==='duo'&&other&&<Avatar profile={other.profile} size={40}/>}<h1>{title}</h1>{group.kind==='duo'&&other&&friendPts[other.user_id]!=null&&<em className="pts-outline">{friendPts[other.user_id]} pts</em>}<button type="button" className="ring-btn room-more" aria-label="Chat options" onClick={()=>setModal('members')}><Ellipsis size={20}/></button></div>
   <div className="room-pills"><button type="button" onClick={()=>{if(group.kind==='duo'){setDuoRows([]);duoLeaderboard(group.id).then(setDuoRows).catch(handleError);setScreen('duoboard')}else switchTab('grouprank')}}><Trophy size={16}/>Leaderboard</button><button type="button" onClick={()=>{setGalleryFromMenu(false);switchTab('gallery')}}><Images size={16}/>Gallery</button>{group.kind==='group'&&<button type="button" onClick={()=>setModal('members')}><UsersRound size={16}/>Members</button>}</div>
   {waitingFriends?<div className="room-card"><h2>Waiting for friends</h2><p>{group.kind==='duo'?'Your friend has not accepted yet.':'Your friends have not accepted yet.'} Today’s doodle starts as soon as someone joins.</p></div>:
   loading&&!board?<Waiting message="Loading today’s doodle…"/>:!board?<div className="room-card"><h2>Couldn’t load today’s doodle</h2><Btn secondary icon={RotateCw} onClick={()=>refreshGroup()}>Retry</Btn></div>:<>
   <div className="room-card">
    <p className="room-theme">Today’s theme: <strong>{titleCase(theme.name)}</strong></p>
    <small>Your part to draw</small><h2>{prompt.label}</h2>
    <div className="room-chips">{phase==='drawing'?<><span>10 min · pause any time</span><span>{board.round.quick_started_at?'Quick round':'Open until 7 PM'}</span></>:phase==='voting'?<><span>All doodles submitted</span><span>Voting until 7 AM</span></>:phase==='revealed'?(group.kind==='duo'?<><span>All doodles submitted</span><span>+10 pts each</span></>:<span>Results are in</span>):<span>Opens at 7 AM</span>}</div>
    <small className="room-space">Everyone’s drawing space · tap to view</small>
    <div className="room-tiles">{members.map(m=>{const sub=board.submissions.find(s=>s.user_id===m.user_id),st=sub?'done':stateOf(m.user_id);return <div key={m.user_id}>
     <button type="button" className={'room-tile'+(st==='not_started'?' empty':'')} disabled={!sub} onClick={()=>sub&&viewDoodle(m.user_id)} aria-label={(m.user_id===user.id?'Your':m.profile.display_name+'’s')+' drawing space'}>{sub?.url?<img src={sub.url} alt=""/>:st==='done'?<LockKeyhole size={20}/>:st==='drawing'?<Pencil size={20}/>:null}</button>
     <strong>{m.user_id===user.id?'You':m.profile.display_name}</strong><small>{label[st]}</small></div>})}</div>
    {phase==='drawing'?(drawingExpired&&!mySubmission?<p className="room-note">Drawing time ended. Your next prompt opens with the next round.</p>:<Btn className="room-action" onClick={()=>switchTab(board.session?'draw':'prompt')} disabled={!roomReady||!mine||Boolean(mySubmission)}>{mySubmission?'Doodle submitted':board.session?'Continue doodling':'Start doodling'}</Btn>):
     phase==='voting'||phase==='revealed'?<Btn className="room-action" onClick={()=>{setGalleryFromMenu(false);switchTab('gallery')}}>{phase==='voting'?'Vote now':group.kind==='duo'?'See the doodles':'See the reveal'}</Btn>:null}
   </div>
   
   </>}
   <section className="room-chat">
    <header><strong>Chat</strong><span>{title}</span></header>
    <div className="messages-scroll" ref={chatScroll}>{chat.length===0?<p className="room-note">No messages yet. Say hi!</p>:chat.map(m=>m.kind==='system'?<div className="message system" key={m.id}><p><b>Doodl Connect</b>{m.body}</p></div>:<div className={'message '+(m.user_id===user.id?'mine':'')} key={m.id}>{m.user_id!==user.id&&<Avatar profile={people[m.user_id]} size={28}/>}<div><p>{m.body}</p><div className="message-meta"><time>{new Date(m.created_at).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'})}</time>{m.user_id!==user.id&&<button type="button" aria-label="Report message" onClick={()=>{setReportTarget(m.id);setReportReason('');setModal('report-message')}}><Flag size={14}/></button>}</div></div></div>)}<div ref={chatEnd}/></div>
    <form className="message-compose" onSubmit={send}><input value={message} onChange={e=>setMessage(e.target.value)} maxLength={800} placeholder={'Message '+title+'…'} aria-label="Message"/><button type="submit" disabled={!message.trim()||sending}>Send</button></form>
   </section>
  </div>})()}
  {screen==='activity'&&<ActivityScreen chats={chats} invites={invites} busy={respondBusy} onBack={()=>switchTab('home')} onOpen={c=>{setGroupId(c.circle_id);switchTab('room')}} onRespond={respondInvite} onMark={async()=>{try{await Promise.all(chats.filter(c=>c.unread_count>0).map(c=>markChatRead(c.circle_id)));await loadChats()}catch(e){handleError(e)}}}/>}
  {screen==='friendsrank'&&<FriendsLeaderboard friends={friends} me={user.id} profile={profile} points={myPts} onBack={()=>switchTab('home')}/>}
  {screen==='grouprank'&&group&&<FriendsLeaderboard title="Leaderboard" description={group.name+' · Points earned in this chat'} friends={members.filter(m=>m.user_id!==user.id).map(m=>({friend_id:m.user_id,display_name:m.profile?.display_name||'Artist',points:scores.find(s=>s.user_id===m.user_id)?.points||0}))} me={user.id} profile={profile} points={scores.find(s=>s.user_id===user.id)?.points||0} onBack={()=>switchTab('room')}/>}
  {screen==='duoboard'&&group&&(()=>{
   const other=members.find(m=>m.user_id!==user.id),rows=[...duoRows].sort((a,b)=>Number(b.chat_points)-Number(a.chat_points));
   const nameOf=id=>id===user.id?'You':people[id]?.display_name||'Friend';
   return <div className="screen duo-board">
    <div className="doodle-head"><button type="button" className="back-btn" aria-label="Back to chat" onClick={()=>switchTab('room')}><ArrowLeft size={24}/></button><div className="doodle-title"><h1>Leaderboard</h1></div></div>
    <h2>You &amp; {other?.profile?.display_name||'Friend'}</h2>
    <p className="room-note">Points earned in this chat from every doodle.</p>
    {rows.length===0?<Waiting message="Loading leaderboard…"/>:rows.map((r,i)=><div className={'duo-row'+(i===0?' leader':'')} key={r.user_id}>
     <b className="rank">{i+1}</b><Avatar profile={people[r.user_id]} size={40}/>
     <div className="duo-name"><strong>{nameOf(r.user_id)}</strong><em className={'total-pill'+(r.user_id===user.id?' you':'')}>{Number(r.total_points)} total</em></div>
     <b>{Number(r.chat_points)} pts</b></div>)}
   </div>})()}
  {screen==='doodle'&&group&&(()=>{
   const sub=selectedDrawing&&board?.submissions.find(s=>s.id===selectedDrawing.id)||selectedDrawing;
   if(!sub||!board)return <div className="screen"><Btn secondary onClick={()=>switchTab('room')}>Back to chat</Btn></div>;
   const owner=members.find(m=>m.user_id===sub.user_id),mineDoodle=sub.user_id===user.id,social=true;
   const ownerName=mineDoodle?'Your':(owner?.profile?.display_name||'Artist')+'’s';
   const pts=mineDoodle?myPts:friendPts[sub.user_id];
   const part=theme.prompt[board.parts.find(x=>x.user_id===sub.user_id)?.prompt_index||0];
   const ordered=[...members].sort((a,b)=>(a.user_id===user.id?-1:b.user_id===user.id?1:0));
   const quick=reacts.filter(r=>r.count>0).map(r=>r.emoji);
   const countOf=e=>reacts.find(r=>r.emoji===e)?.count||0,isMine=e=>reacts.some(r=>r.emoji===e&&r.mine);
   const visibleComments=comments.filter(c=>!blocked.includes(c.user_id));
   return <div className="screen doodle-screen">
    <div className="doodle-head"><button type="button" className="back-btn" aria-label="Back to chat" onClick={()=>switchTab('room')}><ArrowLeft size={24}/></button>
     <div className="doodle-title"><h1>{ownerName} doodle{pts!=null&&<em className="pts-outline">{pts} pts</em>}</h1><small>Part: {part} · Done</small></div>
     </div>
    <div className="doodle-strip">{ordered.map(m=>{const s=board.submissions.find(x=>x.user_id===m.user_id);return <button type="button" key={m.user_id} className={'doodle-thumb'+(m.user_id===sub.user_id?' selected':'')} disabled={!s} onClick={()=>s&&viewDoodle(m.user_id)} aria-label={(m.user_id===user.id?'Your':m.profile.display_name+'’s')+' doodle'}>
     <span>{s?.url?<img src={s.url} alt=""/>:null}</span><small>{m.user_id===user.id?'You':m.profile.display_name}</small></button>})}</div>
    <div className="doodle-art">{sub.url?<img src={sub.url} alt={ownerName+' doodle'}/>:<ImageIcon size={38}/>}</div>
    {!social?<p className="room-note">Reactions and comments open once everyone has finished.</p>:<>
    <div className="reaction-row">{quick.map(e=><button type="button" key={e} className={'reaction-pill'+(isMine(e)?' mine':'')} disabled={mineDoodle} onClick={()=>react(e)} aria-pressed={isMine(e)}>{e} {countOf(e)}</button>)}
     {!mineDoodle&&<button type="button" className="reaction-add" aria-label="More reactions" onClick={()=>setMorePicker(v=>!v)}><Plus size={18}/></button>}
     {!mineDoodle&&<button type="button" className="reaction-flag" aria-label="Report doodle" onClick={()=>{setReportTarget(sub.id);setReportReason('');setModal('report-art')}}><Flag size={16}/></button>}</div>
    {morePicker&&<div className="reaction-picker">{REACTIONS.map(e=><button type="button" key={e} className={isMine(e)?'mine':''} onClick={()=>react(e)}>{e}</button>)}</div>}
    {mode==='trio'&&phase==='voting'&&!mineDoodle&&<Btn icon={Heart} secondary onClick={()=>vote(sub)}>{board.myVote===sub.id?'Change vote':'Vote for this doodle'}</Btn>}
    <div className="doodle-comments">{visibleComments.length===0?<p className="room-note">No comments yet.</p>:visibleComments.map(c=><div className="doodle-comment" key={c.id}><span className="chat-avatar" aria-hidden="true"><IllustratedAvatar name={people[c.user_id]?.display_name}/></span><div><strong>{c.user_id===user.id?'You':people[c.user_id]?.display_name||'Artist'}</strong><p>{c.body}</p></div>{c.user_id!==user.id&&<button type="button" aria-label="Report comment" onClick={()=>{setReportTarget(c.id);setReportReason('');setModal('report-comment')}}><Flag size={14}/></button>}</div>)}</div>
    <form className="message-compose doodle-compose" onSubmit={sendComment}><input value={comment} onChange={e=>setComment(e.target.value)} maxLength={350} placeholder="Add a comment on this doodle…" aria-label="Comment"/><button type="submit" disabled={!comment.trim()}>Send</button></form></>}
   </div>})()}
  {screen==='gallery'&&<div className="screen gallery-screen">
  <div className="room-head"><button type="button" className="back-btn" aria-label="Back" onClick={()=>switchTab(galleryFromMenu?galleryReturn:'room')}><ArrowLeft size={24}/></button><h1>Gallery</h1></div>
 {!group?<EmptyGallery hasChat={chats.length>0} onCreate={()=>{setFriendReturn('home');switchTab(chats.length?'home':'addfriend')}}/>:loading?<Waiting message="Loading your gallery…"/>:!board?<div className="load-retry"><strong>Couldn't load the gallery.</strong><p>Try refreshing your room.</p><Btn secondary icon={RotateCw} onClick={()=>refreshGroup()}>Retry</Btn></div>:<>
  <div className="gallery-period"><ThemeCover index={board.round.theme_index} className="gallery-cover"/><div><span className="phase-tag"><span/>{phase==='drawing'?'Drawing':phase==='voting'?'Voting':phase==='revealed'?'Revealed':'Upcoming'}</span><h3>{titleCase(theme.name)}</h3><p>{phase==='drawing'?'Your friends’ artwork stays hidden for now.':board.submissions.length+' drawing'+(board.submissions.length===1?'':'s')}</p></div></div>
  {phase==='drawing'&&<p className="helper-note"><LockKeyhole size={16}/> Only your drawing is visible until the reveal.</p>}
  {board.submissions.length===0?<EmptyGallery hasChat ready={phase==='drawing'&&roomReady&&!!mine&&!drawingExpired} waiting={phase==='drawing'&&(!roomReady||!mine||drawingExpired)} past={phase==='revealed'} onCreate={()=>switchTab(phase==='drawing'&&roomReady&&mine&&!drawingExpired?'prompt':'home')}/>:
   <div className={'drawing-grid '+(phase==='revealed'?'revealed-grid':'')}>{board.submissions.map(s=><article className="drawing-card" key={s.id}>
    <button className="drawing-image" onClick={()=>openDrawing(s)}>{s.url?<img src={s.url} alt={'Drawing by '+(people[s.user_id]?.display_name||'Artist')}/>:<ImageIcon size={30}/>}</button>
    <div className="drawing-person"><Avatar profile={people[s.user_id]} size={31}/><span>{s.user_id===user.id?'You':people[s.user_id]?.display_name||'Artist'}</span>{phase!=='drawing'&&<button aria-label="View comments" onClick={()=>openDrawing(s)}><MessageCircle size={19}/></button>}</div>
    {mode==='trio'&&phase==='voting'&&s.user_id!==user.id&&<button className={'vote-action '+(board.myVote===s.id?'voted':'')} onClick={()=>vote(s)}><Heart size={17} fill={board.myVote===s.id?'currentColor':'none'}/>{board.myVote===s.id?'Voted':'Vote'}</button>}
   </article>)}</div>}
  {mode==='trio'&&phase==='revealed'&&<section className="gallery-results"><h2>Round results</h2><p>{roundVotes.length} {roundVotes.length===1?'vote':'votes'} cast in this round.</p><div className="round-results">{board.submissions.map(s=><div key={s.id}><Avatar profile={people[s.user_id]} size={30}/><span>{s.user_id===user.id?'You':people[s.user_id]?.display_name||'Artist'}</span><strong>{roundVotes.filter(v=>v.submission_id===s.id).length} votes</strong></div>)}</div><h3>Room scores</h3><p>10 points per vote across completed rounds.</p>{scores.length?<div className="leader-list">{scores.map((rank,i)=><div className="leader-row" key={rank.user_id}><span className="leader-position">{i+1}</span><Avatar profile={people[rank.user_id]} size={38}/><span className="leader-name">{people[rank.user_id]?.display_name||'Artist'}{rank.user_id===user.id?' (you)':''}</span><strong>{rank.points} pts</strong></div>)}</div>:<p className="helper-note">Scores will appear after voting closes.</p>}</section>}
  {phase==='revealed'&&board.submissions.length>0&&<section className="gallery-export"><Btn secondary icon={Images} onClick={()=>previewCombined({...board.round,submissions:board.submissions})}>View combined artwork</Btn>
   <h3>{mode==='solo'?'Save your drawing':'Share your artwork'}</h3>
   <p>{mode==='solo'?'Export what you made.':'Everyone who drew must agree before sharing. Permission can be withdrawn for future exports.'}</p>
   {mode!=='solo'&&<div className="consent-status"><Shield size={16}/>{board.submissions.filter(s=>board.consents?.some(c=>c.user_id===s.user_id&&c.approved)).length} / {board.submissions.length} artists approved</div>}
   {mode!=='solo'&&contributed(board,user.id)&&<button className="consent-toggle" onClick={()=>setSharing({...board.round,consents:board.consents})}>{board.consents?.some(c=>c.user_id===user.id&&c.approved)?<CheckCircle2 size={18}/>:<Shield size={18}/>} {board.consents?.some(c=>c.user_id===user.id&&c.approved)?'Withdraw permission':'Approve sharing'}</button>}
   <Btn icon={Download} onClick={()=>exportArt({...board.round,submissions:board.submissions,consents:board.consents})} disabled={busy||(mode!=='solo'&&!canShareRound(board))}>Save or share</Btn>
  </section>}
  {history.length>0&&<section className="past-round"><h2>Past rounds</h2><div className="history-list">{history.map(r=><button key={r.id} className="history-row" onClick={()=>openHistory(r)} disabled={historyBusy}><ThemeCover index={r.theme_index}/><span><strong>{titleCase(THEMES[r.theme_index]?.name||'Earlier artwork')}</strong><small>{new Date(r.day+'T12:00:00').toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})}</small></span><ChevronRight size={18}/></button>)}</div>{historyMore&&<Btn secondary onClick={moreHistory} disabled={historyBusy}>{historyBusy?'Loading…':'Load older rounds'}</Btn>}</section>}
 </>}
 </div>}
 {screen==='profile'&&<ProfileStudio profile={profile} friends={friends} points={myPts} chats={chats} code={profileCode} onBack={()=>switchTab('menu')} onAdd={()=>{setFriendReturn('profile');switchTab('addfriend')}} onChat={openNewChat} onBlock={async id=>{if(!window.confirm('Block this person?'))return;try{await blockUser(user.id,id);await loadFriends();await loadChats();await refreshBlocked();alert('Person blocked.')}catch(e){handleError(e)}}} onReport={id=>{setReportTarget(id);setReportReason('');setModal('report')}} onGallery={()=>{setGalleryReturn('profile');setGalleryFromMenu(true);switchTab('gallery')}} onSave={async(name,index)=>{await saveCharacter(user.id,index);await updateProfile(user.id,{display_name:name});try{localStorage.setItem('doodl-avatar-'+name,String(index))}catch{}await refreshProfile()}}/>}
 {screen==='settings'&&<SettingsStudio prefs={prefs} pushState={pushState} onPush={setReminder} onBack={()=>switchTab('menu')} onReplay={()=>setReplaying(true)} onBlocked={()=>switchTab('blocked')} blockedCount={blockedRows.length}/>}
 {screen==='blocked'&&<BlockedStudio rows={blockedRows} onBack={()=>switchTab('settings')} onUnblock={async id=>{await unblockUser(user.id,id);await refreshBlocked();await loadFriends();await loadChats()}}/>}
  </main>
{modal==='create'&&<Modal title="Create a room" subtitle="How do you want to play?" onClose={()=>setModal('')}><div className="field-label">Game mode</div><div className="player-choice" role="group" aria-label="Number of players">{[1,2,3].map(n=><button key={n} type="button" aria-pressed={playerCount===n} className={playerCount===n?'active':''} onClick={()=>setPlayerCount(n)}><strong>{n===1?'Solo':n===2?'Duo':'Trio'}</strong><span>{n===1?'Draw on your own':n===2?'Draw with a friend':'Draw together and vote'}</span>{playerCount===n&&<Check size={17}/>}</button>)}</div><label className="field-label" htmlFor="circle">Room name</label><input id="circle" className="field-input" maxLength={48} value={newCircle} onChange={e=>setNewCircle(e.target.value)} placeholder={playerCount===1?'My studio':playerCount===2?'Drawing duo':'Drawing trio'}/><p className="sheet-help">{playerCount===1?'A private space just for you.':'You count as one player. Invite '+(playerCount-1)+' '+(playerCount===2?'friend':'friends')+' with your code.'}</p><Btn icon={ArrowRight} disabled={busy||(newCircle.trim().length===1)} onClick={create}>{busy?'Creating…':'Create room'}</Btn></Modal>}
  {modal==='created'&&group&&<Modal title="Invite your friends" subtitle="Share a link or room code." onClose={()=>setModal('')}><h3>{group.name}</h3><RoomSlots members={members} count={group.player_count}/><div className="field-label">PRIVATE INVITE CODE</div><div className="created-code" role="status">{formatInvite(group.invite_code)}</div><button className="copy-invite" onClick={copyCode}><Copy size={16}/> Copy code</button><p className="sheet-help">{group.player_count===1?'Start your drawing whenever the round opens.':'Send the code or link to friends. They can join without signing in.'}</p>{group.player_count>1&&<Btn icon={Share2} onClick={shareCode}>Share invite code</Btn>}<Btn secondary onClick={()=>{setModal('');setScreen('home')}}>Open room <ArrowRight size={16}/></Btn></Modal>}
   {modal==='join'&&<Modal title="Join a room" subtitle="Enter the invitation code from your friend." onClose={()=>setModal('')}><label className="field-label" htmlFor="invite">INVITATION CODE</label><input className="field-input invite-code-input" id="invite" value={joinCode} onChange={e=>setJoinCode(normalizeInvite(e.target.value))} maxLength={23} placeholder="ENTER CODE" autoCapitalize="characters"/><Btn icon={ArrowRight} disabled={busy||joinCode.trim().length!==16} onClick={join}>Join room</Btn></Modal>}
  {modal==='switch'&&<Modal title="Your rooms" subtitle="Choose where to draw." onClose={()=>setModal('')}><div className="circle-list">{groups.map(g=><button key={g.id} className={'circle-row '+(g.id===group?.id?'selected':'')} onClick={()=>{setGroupId(g.id);setModal('');setScreen('home')}}><span className="circle-icon"><UsersRound size={22}/></span><span><strong>{g.name}</strong><small>{g.player_count} players</small></span>{g.id===group?.id?<CheckCircle2 size={18}/>:<ChevronRight size={18}/>}</button>)}</div><div className="room-menu-actions"><Btn icon={Plus} onClick={()=>setModal('create')}>Create room</Btn><Btn secondary onClick={()=>setModal('join')}>Join with code</Btn>{group&&<button className="sheet-link" onClick={()=>setModal('members')}>Room details <ChevronRight size={15}/></button>}</div></Modal>}
 {modal==='members'&&group&&<Modal title={group.kind==='duo'?'Chat options':group.name} subtitle={members.length+' of '+group.player_count+' people'} onClose={()=>setModal('')}><div className="list-section-label">PLAYERS</div><MemberPicker circle={group} members={members} me={user.id} onReport={id=>{setReportTarget(id);setModal('report')}}/><button className="danger-link" onClick={exitCircle}><Trash2 size={16}/>{group.owner_id===user.id?'Delete chat':'Leave chat'}</button></Modal>}
 {modal==='drawing'&&selectedDrawing&&<Modal title={people[selectedDrawing.user_id]?.display_name||'Doodle'} subtitle="Submitted artwork" onClose={()=>setModal('')}>
    <div className="detail-art">{selectedDrawing.url?<img src={selectedDrawing.url} alt="Selected friend's drawing"/>:<ImageIcon size={38}/>}</div>
    <div className="detail-caption"><Avatar profile={people[selectedDrawing.user_id]} size={35}/><strong>{people[selectedDrawing.user_id]?.display_name||'Artist'}</strong>
     {selectedDrawing.user_id!==user.id&&<button className="flag-icon" onClick={()=>{setReportTarget(selectedDrawing.id);setModal('report-art')}} aria-label="Report drawing"><Flag size={17}/></button>}
    </div>
    {phase!=='drawing'&&<><h3 className="detail-section">Comments</h3>
    <div className="comments-list">{comments.filter(c=>!blocked.includes(c.user_id)).length?comments.filter(c=>!blocked.includes(c.user_id)).map(c=><div className="comment-item" key={c.id}><Avatar profile={people[c.user_id]} size={31}/><div><strong>{people[c.user_id]?.display_name||'Artist'}</strong><p>{c.body}</p>{c.user_id!==user.id&&<button className="comment-report" type="button" aria-label="Report comment" onClick={()=>{setReportTarget(c.id);setReportReason('');setModal('report-comment')}}><Flag size={14}/></button>}</div></div>):<p className="sheet-help">No comments yet.</p>}</div>
    <form className="comment-compose" onSubmit={sendComment}><input value={comment} onChange={e=>setComment(e.target.value)} maxLength={350} placeholder="Leave a comment..." aria-label="Comment"/><button type="submit" disabled={!comment.trim()}><Send size={19}/></button></form>
    {mode==='trio'&&phase==='voting'&&selectedDrawing.user_id!==user.id&&<Btn icon={Heart} onClick={()=>vote(selectedDrawing)}>{board.myVote===selectedDrawing.id?'Change vote':'Vote for this drawing'}</Btn>}</>}
   </Modal>}
  {modal==='combined'&&combinedArt&&<Modal title="Made together" subtitle="Your combined doodles" onClose={()=>{setModal('');setCombinedArt('')}}><img className="combined-art-preview" src={combinedArt} alt="Combined group artwork"/></Modal>}
 {composing&&<StirLoader label="Combining your doodles"/>}
 {modal==='previous'&&previous&&<Modal title={THEMES[previous.theme_index]?.name||'Previous round'} subtitle="Earlier artwork" onClose={()=>setModal('')}><div className="previous-gallery">{previous.submissions.map(s=><div key={s.id} className="previous-art">{s.url?<img src={s.url} alt="Earlier drawing"/>:<ImageIcon size={24}/>}</div>)}</div><Btn secondary icon={Images} onClick={()=>previewCombined(previous)}>View combined artwork</Btn><p className="sheet-help">Only contributing artists can approve sharing.</p>{mode!=='solo'&&contributed(previous,user.id)&&<button className="consent-toggle" onClick={()=>setSharing(previous)}>{previous.consents?.some(c=>c.user_id===user.id&&c.approved)?'Withdraw permission':'Approve sharing'}</button>}<Btn secondary icon={Share2} onClick={()=>exportArt(previous)} disabled={busy||(mode!=='solo'&&!canShareRound(previous))}>Save or share</Btn></Modal>}
 {modal==='name'&&<Modal title="What should we call you?" subtitle="Your friends will see this name." onClose={()=>{sessionStorage.setItem('doodl-name-prompt-'+user.id,'1');setModal('')}}><label className="field-label" htmlFor="first-name">YOUR NAME</label><input id="first-name" className="field-input" maxLength={32} value={displayName} onChange={e=>setDisplayName(e.target.value)} placeholder="Your name"/><Btn icon={ArrowRight} disabled={busy||displayName.trim().length<2} onClick={saveProfile}>Continue</Btn><button className="sheet-link" onClick={()=>{sessionStorage.setItem('doodl-name-prompt-'+user.id,'1');setModal('')}}>Not now</button></Modal>}
 {(['report','report-art','report-message','report-comment'].includes(modal))&&<Modal title="Report content" subtitle="Tell us what happened." onClose={()=>setModal('')}><label className="field-label" htmlFor="reason">WHAT HAPPENED?</label><textarea id="reason" className="field-input" rows={4} maxLength={500} value={reportReason} onChange={e=>setReportReason(e.target.value)} placeholder="Tell us what is wrong…"/><Btn icon={Flag} onClick={submitReport}>Submit report</Btn>{modal==='report'&&<button className="sheet-link" onClick={()=>block(reportTarget)}><Ban size={17}/> Block this person</button>}</Modal>}
  {toast&&<div className="global-notice" role="status">{toast}</div>}
 </div>;
}
function DemoStudio(){
 const names=['Maya','Jordan','Sam','Riley'],friends=names.map((display_name,i)=>({friend_id:'demo-'+i,display_name,points:[485,260,175,120][i]}));
 const chats=[{circle_id:'a',kind:'group',name:'Art Squad',last_body:'Sky is so hard!',last_sender_name:'Maya',unread_count:3,member_count:4,player_count:4,phase:'voting',has_part:true,has_drawn:true,has_voted:false,last_at:new Date().toISOString()},{circle_id:'b',kind:'duo',other_name:'Maya',other_user_id:'demo-0',last_body:'Race you!',last_sender_name:'Maya',member_count:2,phase:'drawing',has_part:true,unread_count:1},{circle_id:'c',kind:'group',name:'Weekend Crew',last_body:'Results are in!',last_kind:'system',member_count:4,phase:'revealed',unread_count:0}];
 const scenes=['Splash','Onboarding','Home menu','Empty chats','Chats','Activity','Add friend','Friend added','Code not found','Friend joined','New chat','Group chat','One-on-one chat','Daily prompt','Drawing loader','Drawing canvas','Friend doodle','Voting','Results','Combining loader','Artwork reveal','Gallery','Empty gallery','All friends leaderboard','Group leaderboard','One-on-one leaderboard','Members','Chat options','Report','Remove friend','Profile','Settings','Blocked accounts','Notifications'];
 const demoPrefs=useDoodlPreferences(true),[demoPush,setDemoPush]=useState('off');
 const [demoBlocked,setDemoBlocked]=useState([{id:'demo-blocked',name:'Taylor'}]);
 const [scene,setScene]=useState(()=>new URLSearchParams(window.location.search).get('tutorial')==='1'?'Onboarding':'Chats'),[message,setMessage]=useState(''),[progress,setProgress]=useState(0),[art,setArt]=useState(''),[voteChoice,setVoteChoice]=useState(null),[notice,setNotice]=useState(''),[demoMessages,setDemoMessages]=useState([]),[code,setCode]=useState(''),[display,setDisplay]=useState('Alex');
 const go=s=>{setScene(s);setNotice('')};const back=()=>go('Chats');
 useEffect(()=>{if(!scene.includes('loader'))return;setProgress(0);const t=performance.now();const id=setInterval(()=>{const p=Math.min(100,Math.round((performance.now()-t)/32));setProgress(p);if(p===100){clearInterval(id);setScene(scene==='Drawing loader'?'Drawing canvas':'Artwork reveal')}},35);return()=>clearInterval(id)},[scene]);
 const demoArt=(i=0)=> <svg viewBox="0 0 240 180" className="demo-art" role="img" aria-label="Sample doodle"><rect width="240" height="180" rx="8" fill="#fffcf6"/><g stroke="#2843AA" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round"><path d="M12 150H228" fill="none"/><path d="M25 150V85L78 75V150Z" fill="#e7b58e"/><path d="M85 150V54L144 40V150Z" fill="#c8d0d6"/><path d="M152 150V100L210 88V150Z" fill="#f1d9aa"/>{[42,62,102,125,170,192].map((x,j)=><rect key={x} x={x} y={j===2||j===3?72:113} width="10" height="14" fill="#a9d0e3"/>)}<path d="M19 48Q13 35 30 33Q40 17 53 30Q75 25 77 40Q75 51 19 48Z" fill="#dbeaf3"/><circle cx={185-i*6} cy="28" r="13" fill="#ffe18a" stroke="#f4bd38"/></g></svg>;
 const head=title=><div className="room-head"><button className="back-btn" onClick={back} aria-label="Back"><ChevronRight className="nav-back-chevron" size={24}/></button><h1>{title}</h1></div>;
 const rank=(title,subset=friends)=><FriendsLeaderboard title={title} friends={subset} me="demo-me" profile={{display_name:display}} points={310} onBack={back}/>;
 const generic=(title,body)=><div className="screen supplemental-screen">{head(title)}{body}</div>;
 const group=scene==='Group chat'||scene==='One-on-one chat';
 let view;
 if(scene==='Splash')view=<AppLoad/>;
 else if(scene==='Home menu')view=<IllustratedMenu onNavigate={n=>go(n==='Chats'?'Chats':n)} profile={{display_name:display}} chats={chats}/>;
 else if(scene==='Empty chats')view=<NewPlayerHome onNewChat={()=>go('New chat')} onJoin={()=>go('Add friend')} onActivity={()=>go('Activity')} onRanks={()=>go('All friends leaderboard')} onNotice={setNotice}/>;
 else if(scene==='Chats')view=<ChatsHome me="demo-me" points={310} pointsByFriend={{'demo-0':485}} chats={chats} invites={[]} onOpen={c=>go(c.kind==='duo'?'One-on-one chat':'Group chat')} onNewChat={()=>go('New chat')} onActivity={()=>go('Activity')} onRanks={()=>go('All friends leaderboard')} onNotice={setNotice}/>;
 else if(scene==='Activity')view=<ActivityScreen chats={chats} invites={[{circle_id:'invite',inviter_name:'Riley',name:'Sketch Club'}]} onBack={back} onOpen={()=>go('Group chat')} onRespond={()=>go('Group chat')} onMark={()=>setNotice('Demo chats marked read')}/>;
 else if(scene==='New chat')view=<NewChat friends={friends} startWith="demo-0" onBack={back} onAddFriend={()=>go('Add friend')} onStart={({kind})=>go(kind==='one'?'One-on-one chat':'Group chat')}/>;
 else if(scene==='Friend added'||scene==='Friend joined')view=<FriendResult toast="Maya is now your friend" title="Add a friend" heading="Friend added!" friend={{name:'Maya',points:485}} text="Start a chat to draw together." primary="Start a chat with Maya" onPrimary={()=>go('New chat')} secondary="Back to chats" onSecondary={back} onBack={back}/>;
 else if(scene==='Add friend'||scene==='Code not found')view=generic('Add a friend',<><p>Share your code or enter a friend's code.</p><div className="my-code"><small>Your invite code</small><strong>DOOD-4294</strong><div className="my-code-actions"><Btn secondary icon={Copy} onClick={()=>setNotice('Demo code copied')}>Copy</Btn><Btn secondary icon={Share2} onClick={()=>setNotice('Demo share')}>Share</Btn></div></div><input className="field-input" placeholder="Friend’s four-digit code" value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,'').slice(0,4))}/>{scene==='Code not found'&&<p>No friend found with that code.</p>}<Btn disabled={code.length!==4} onClick={()=>go(code==='1234'?'Friend added':'Code not found')}>Add friend</Btn></>);
 else if(group)view=generic(scene==='Group chat'?'Art Squad':'Maya',<><div className="room-pills"><button onClick={()=>go('Group leaderboard')}>Leaderboard</button><button onClick={()=>go('Gallery')}>Gallery</button><button onClick={()=>go('Members')}>Members</button></div><div className="room-card"><p>Today’s theme: A City on Mars</p><h2>The sky</h2><div className="room-tiles">{friends.slice(0,3).map((f,i)=><button key={f.friend_id} onClick={()=>go('Friend doodle')}>{demoArt(i)}{f.display_name}</button>)}</div><Btn onClick={()=>go('Daily prompt')}>Start doodling</Btn></div><h3>Chat</h3>{['Drawing mine now','Sky is the hard part, good luck!',...demoMessages].map((m,i)=><div className="activity-row" key={i}>{m}</div>)}<form className="message-compose" onSubmit={e=>{e.preventDefault();if(message.trim())setDemoMessages(x=>[...x,message]);setMessage('')}}><input value={message} onChange={e=>setMessage(e.target.value)} placeholder="Message Art Squad…"/><button>Send</button></form></>);
 else if(scene==='Daily prompt')view=<EditorialPrompt theme={{name:'A city on Mars'}} prompt={{label:'The sky'}} onBack={()=>go('Group chat')} onStart={()=>go('Drawing loader')}/>;
 else if(scene.includes('loader'))view=<StirLoader progress={progress} label={scene}/>;
 else if(scene==='Drawing canvas')view=<Canvas practice roundId="demo" userId="demo" theme={{name:'A city on Mars'}} prompt={{label:'The sky'}} onClose={()=>go('Group chat')} onMessage={setNotice} onSubmit={async b=>{setArt(URL.createObjectURL(b));go('Combining loader')}}/>;
 else if(scene==='Empty gallery')view=generic('Gallery',<EmptyGallery onCreate={()=>go('Add friend')}/>);
 else if(scene==='Gallery')view=generic('Art Squad gallery',<div className="history-list">{['A City on Mars','Under the Sea','Space Zoo','Rainy Day Cafe'].map((t,i)=><button className="history-row" key={t} onClick={()=>go('Combining loader')}>{demoArt(i)}<strong>{t}</strong><small>Dec {9-i}</small></button>)}</div>);
 else if(scene==='Artwork reveal')view=generic('Made together',<>{art?<img className="combined-art-preview" src={art} alt="Sample combined art"/>:demoArt()}<Btn onClick={()=>go('Gallery')}>Back to gallery</Btn></>);
 else if(scene==='Friend doodle')view=generic("Maya’s doodle",<>{demoArt()}<div className="room-pills"><button onClick={()=>setNotice('Reaction added')}>♡ 3</button><button onClick={()=>setNotice('Reaction added')}>☺ 2</button></div><p>Jordan: Love the colors!</p><Btn secondary onClick={()=>go('Report')}>Report</Btn></>);
 else if(scene==='Voting')view=generic('Vote for a doodle',<>{friends.slice(0,3).map((f,i)=><button className="activity-row" key={f.friend_id} onClick={()=>setVoteChoice(i)}>{demoArt(i)}<strong>{f.display_name}{voteChoice===i?' ✓':''}</strong></button>)}<Btn disabled={voteChoice===null} onClick={()=>go('Results')}>Submit vote</Btn></>);
 else if(scene==='Results')view=generic('Yesterday’s results',<><div className="rank-summary"><h2>Maya won!</h2><p>You earned 20 pts</p></div><Btn onClick={()=>go('Combining loader')}>Reveal artwork</Btn></>);
 else if(scene.includes('leaderboard'))view=rank('Leaderboard',scene==='One-on-one leaderboard'?friends.slice(0,1):scene==='Group leaderboard'?friends.slice(0,3):friends);
 else if(scene==='Members'||scene==='Chat options')view=generic(scene,<><MemberPicker circle={{owner_id:'demo-me'}} members={friends.map(f=>({user_id:f.friend_id,profile:{display_name:f.display_name}}))} me="demo-me" onReport={()=>go('Report')}/><Btn secondary onClick={()=>go('Remove friend')}>Remove friend</Btn></>);
 else if(scene==='Report'||scene==='Remove friend')view=generic(scene,<><p>{scene==='Report'?'Tell us what happened.':'Are you sure you want to remove this friend?'}</p>{scene==='Report'&&<textarea className="field-input" placeholder="Describe what happened"/>}<Btn onClick={()=>setNotice('Demo only — no report or removal sent')}>Confirm</Btn><Btn secondary onClick={back}>Cancel</Btn></>);
 else if(scene==='Profile')view=<ProfileStudio profile={{display_name:display}} friends={friends} points={310} chats={chats} code="DOOD-4294" onSave={async n=>setDisplay(n)} onAdd={()=>go('Add friend')} onChat={()=>go('New chat')} onBlock={()=>setNotice('Demo only')} onReport={()=>go('Report')} onGallery={()=>go('Gallery')} onBack={()=>go('Home menu')}/>;
 else if(scene==='Settings')view=<SettingsStudio prefs={demoPrefs} pushState={demoPush} onPush={async on=>setDemoPush(on?'on':'off')} onReplay={()=>go('Onboarding')} onBlocked={()=>go('Blocked accounts')} blockedCount={demoBlocked.length} onBack={()=>go('Home menu')}/>;
 else if(scene==='Blocked accounts')view=<BlockedStudio rows={demoBlocked} onBack={()=>go('Settings')} onUnblock={async id=>setDemoBlocked(rows=>rows.filter(r=>r.id!==id))}/>;
 else if(scene==='Onboarding')view=<NotebookTutorial preview profile={{display_name:display}} user={{id:'demo'}} onSave={async n=>setDisplay(n)} onFinish={()=>go('Home menu')} onAdded={()=>{}} onNotify={async()=>{}}/>;
 else if(scene==='Notifications')view=<NotificationPrompt onAllow={()=>go('Home menu')} onSkip={()=>go('Home menu')}/>;
 else view=generic('Your doodl notebook',<><img src={emptyChatArt} alt="" style={{width:'100%'}}/><h2>Make it yours.</h2><Btn onClick={()=>go('Daily prompt')}>Try a doodle</Btn><Btn secondary onClick={()=>go('Home menu')}>Finish tutorial</Btn></>);
 return <div className="demo-studio"><header className="demo-toolbar"><strong>TEST MODE</strong><select aria-label="Choose screen" value={scene} onChange={e=>go(e.target.value)}>{scenes.map(s=><option key={s}>{s}</option>)}</select><a href="/">Exit</a></header><div className="live-app demo-phone" key={scene}>{view}{notice&&<div className="global-notice">{notice}</div>}</div></div>
}

export default function App(){return new URLSearchParams(window.location.search).get('demo')==='1'?<DemoStudio/>:<Doodl/>}
