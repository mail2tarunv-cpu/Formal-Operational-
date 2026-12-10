import {PLAYTEST_DEVICE,appStorage,appSessionStorage} from './lib/playtest.js';
import {UNDERWATER_INDEX,composeUnderwater} from './lib/underwater.js';
import {challengeTitle,challengeStatus} from './lib/challengeCard.js';
import {canOpenDrawing} from './lib/drawingAccess.js';
import {createRefreshQueue,roomNeedsRefresh} from './lib/refreshQueue.js';
import {eligibleDrawings,resultRows,revealKey,votingProgress,rankRows,topDoodles} from './lib/roundExperience.js';
import {GALLERY_COLUMNS,galleryNeighbor,gridOffset,activityTab} from './lib/galleryNavigation.js';
import { useActivity, notificationLabel } from './lib/activity.js';
import { initSampleData, isSampleId } from './lib/qaData.js';
import StirLoader,{minimumLoaderTime} from './components/StirLoader.jsx';
import React, {useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {CHARACTER_INDICES,validCharacter,characterIndex,characterAsset} from './lib/characters.js';
import { ArrowLeft, ArrowRight, Bell, Check, CheckCircle2, ChevronDown, ChevronRight, CircleHelp,
 Copy, Download, Ellipsis, Eye, Heart, Home, Image as ImageIcon, Images, Info, LockKeyhole,
 LogOut, MessageCircle, Pencil, Plus, Send, Settings, Share2, Shield, SlidersHorizontal,
 Sparkles, Trash2, Trophy, UploadCloud, UserRound, UserRoundPlus, UsersRound, X, Flag, Ban,
 Clock3, CalendarDays, UserMinus, RotateCw, Play, Palette, CheckCheck, Rocket, Waves, Gamepad2, Store, Globe2, BookOpen, FerrisWheel, Flower2, TrainFront, Coffee, Cloud, Landmark
} from 'lucide-react';
import Canvas from './components/Canvas.jsx';
import {themeImage,titleCase,formatInvite,normalizeInvite} from './lib/themeArt.js';
import {canShareRound,contributed,gameMode,isGuestName} from './lib/game.js';
import {enablePush,disablePush,preparePush,pushStatus,pushPresence,getPushPreferences,setPushPreferences,DEFAULT_PUSH_PREFS} from './lib/push.js';
import {supabase,backendConfigured,groupDate,THEMES,explainError,check,signedAvatarUrl} from './lib/client.js';
import {
 readProfile,updateProfile,allProfiles,uploadAvatar,readCircles,createCircle,joinCircle,leaveCircle,
 getMembers,loadRound,getPreviousRound,submitDrawing,castVote,approveSharing,leaderboard,listMessages,sendMessage,
 listComments,postComment,reportContent,blockUser,watchCircle,startDrawingSession,startQuickRound,canExportRound,listRoundHistory,listRoundMonth,getRoundDetails,listRoundVotes,listBlocks,unblockUser,
 myFriendCode,addFriendByCode,listFriends,pendingFriendNotices,markFriendNoticeSeen,watchFriendships,
 listChats,listChatInvites,createChat,respondChatInvite,markChatRead,chatRoundStatus,watchChatInvites,myPoints,pauseDrawingSession,resumeDrawingSession,toggleReaction,listReactions,duoLeaderboard,toggleCommentLike,listCommentLikes,postVotesIn,removeMember
} from './lib/data.js';

const ThemeCover=({index,className='',alt=''})=><img className={'theme-cover '+className} src={themeImage(index)} alt={alt} decoding="async"/>;
const RoomSlots=({members,count})=><div className="room-slots">{Array.from({length:count},(_,i)=>{const m=members[i];return <div key={m?.user_id||i}><span className={m?'slot-avatar':'slot-avatar slot-open'}>{m?<Avatar profile={m.profile} size={56}/>:<Plus size={22}/>}</span><strong>{m?.profile?.display_name||'Open spot'}</strong><small>{m?'Joined':'Waiting'}</small></div>})}</div>;
const IconBtn=({icon:Icon,label,onClick,active=false})=><button type="button" className={'icon-btn '+(active?'active':'')} aria-label={label} title={label} onClick={onClick}><Icon size={21}/></button>;
import brandLogo from '../logo.png';
import avatarSheet from '../avatars.png';
import drawingArtist from '../artist.png';
import emptyChatArt from '../Cobalt Blue Kids Drawing Together.png';
import emptyGalleryArt from '../Young Artist in an Empty Gallery.png';
const avatarIndex=characterIndex;
const characterStyle=(index)=>{const src=characterAsset(index);return src?{backgroundImage:'url('+src+')',backgroundSize:'100% 100%',backgroundPosition:'center',backgroundColor:'#f1ece4'}:{backgroundImage:'url('+avatarSheet+')',backgroundPosition:(index%2?'100%':'0%')+' '+(index>=2?'100%':'0%')}};
const CharacterArt=({index,url})=><span aria-hidden="true" className="illustrated-avatar" style={url?{backgroundImage:'url('+url+')',backgroundSize:'cover',backgroundPosition:'center',backgroundColor:'#f1ece4'}:characterStyle(index)}/>;
const IllustratedAvatar=({name='Artist',url})=>{let i=avatarIndex(name);try{const v=appStorage.getItem('doodl-avatar-'+name);if(validCharacter(v))i=Number(v)}catch{}return <CharacterArt index={i} url={url}/>};
const Avatar=({profile,size=42})=><span className="real-avatar" style={{width:size,height:size}} title={profile?.display_name||'Artist'}>{profile?.avatar_url?<img src={profile.avatar_url} alt={profile.display_name+' character'}/>:<IllustratedAvatar name={profile?.display_name}/>}</span>;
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
function CharacterPicker({value,currentUrl,onChange}){
 const [open,setOpen]=useState(false),[draft,setDraft]=useState(value);
 const show=()=>{setDraft(value);setOpen(true)};
 const target=typeof document!=='undefined'?document.querySelector('.live-app'):null;
 return <><button type="button" className="character-picker-trigger" onClick={show} aria-haspopup="dialog"><span className="character-current"><CharacterArt index={value} url={currentUrl}/></span><span className="character-trigger-copy"><strong>Choose your character</strong></span><ChevronRight size={20}/></button>{open&&target&&createPortal(<Modal title="Choose your character" subtitle="Pick the doodl that feels like you." onClose={()=>setOpen(false)}><div className="character-picker-grid" role="group" aria-label="Characters">{CHARACTER_INDICES.map(i=><button type="button" key={i} className="character-option" aria-label={'Character '+(i+1)} aria-pressed={draft===i} onClick={()=>setDraft(i)}><CharacterArt index={i}/>{draft===i&&<span className="character-selected" aria-hidden="true"><Check size={14} strokeWidth={3}/></span>}</button>)}</div><div className="character-picker-footer"><Btn onClick={()=>{onChange(draft);setOpen(false)}}>Use this character</Btn><small>Additional illustrations by <a href="https://github.com/MUZEEBURRAHAMAN/ui-faces-avatars" target="_blank" rel="noreferrer">Avatarly</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a></small></div></Modal>,target)}</>;
}
function PinnedChallenge({index,summary,children}){
 const [expanded,setExpanded]=useState(false),panelId=React.useId();
 const toggle=e=>{if(!expanded){const scroller=e.currentTarget.closest('.room-conversation-scroll');if(scroller)scroller.scrollTop=0}setExpanded(v=>!v)};
 return <section className={'pinned-challenge '+(expanded?'is-expanded':'')} aria-label="Today's doodle">
  <button type="button" className="pinned-challenge-toggle" aria-expanded={expanded} aria-controls={panelId} onClick={toggle}>
   <span className="pinned-challenge-picture" aria-hidden="true"><ThemeCover index={index} alt=""/></span>
   <span className="pinned-challenge-copy"><span className="pinned-challenge-kicker">TODAY’S DOODLE</span><strong>{challengeTitle(index)}</strong><small>{summary}</small></span>
   <span className="pinned-challenge-chevron" aria-hidden="true"><ChevronDown size={20}/></span>
  </button>
  <div id={panelId} className="pinned-challenge-body" aria-hidden={!expanded} inert={!expanded?true:undefined}><div className="pinned-challenge-clip"><div className="pinned-challenge-detail">{children}</div></div></div>
 </section>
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
 {title:'Add friends with a code',body:'Find your code in Chats or Profile. Share it, or enter a friend’s code to add them.',note:'01 / Friends',caption:'Only people with your code can add you.'},
 {title:'Draw your part',body:'Each day, your chat gets a theme and everyone gets a different part. Finish by evening.',note:'02 / Draw',caption:'Theme: A City on Mars.\nYour part: The sky.'},
 {title:'Vote for your favorite',body:'Voting happens in the evening. By morning, every doodle is stitched into one picture.',note:'03 / Vote',caption:'The more votes your doodle gets, the more points you earn on the leaderboard.'},
 {title:'Make it yours',body:'Enter your name and choose your avatar.',note:'04 / Your profile'}
];
function NotebookTutorial({onFinish,profile,onSave}){
 const [page,setPage]=useState(0),[turn,setTurn]=useState(null);
 const [name,setName]=useState(isGuestName(profile?.display_name)?'':profile?.display_name||''),[avatar,setAvatar]=useState(()=>{try{const v=appStorage.getItem('doodl-avatar-'+profile?.display_name);if(validCharacter(v))return Number(v)}catch{}return avatarIndex(profile?.display_name)}),[avatarTouched,setAvatarTouched]=useState(false),[busy,setBusy]=useState(false),[problem,setProblem]=useState(''),[opening,setOpening]=useState(()=>!reducedMotion()),[closing,setClosing]=useState(false);
 const lock=useRef(false),saveLock=useRef(false),timer=useRef(null),target=useRef(0);
 const finishRef=useRef(onFinish),finishedRef=useRef(false);finishRef.current=onFinish;
 const finishOpening=()=>setOpening(false);
 const finishClosing=()=>{if(finishedRef.current)return;finishedRef.current=true;finishRef.current()};
 useEffect(()=>{if(!opening)return;const t=setTimeout(finishOpening,1250);return()=>clearTimeout(t)},[opening]);
 useEffect(()=>{if(!closing)return;const t=setTimeout(finishClosing,reducedMotion()?0:1480);return()=>clearTimeout(t)},[closing]);
 useEffect(()=>()=>clearTimeout(timer.current),[]);
 const finishTurn=()=>{if(!lock.current)return;clearTimeout(timer.current);setTurn(null);setPage(target.current);lock.current=false};
 const move=delta=>{
  const to=page+delta;if(opening||closing||lock.current||to<0||to>=tutorialPages.length)return;
  if(reducedMotion()){setPage(to);return}
  lock.current=true;target.current=to;setTurn({from:page,to,delta});timer.current=setTimeout(finishTurn,960);
 };
 const save=async()=>{if(opening||closing||busy||lock.current||saveLock.current||name.trim().length<2)return;saveLock.current=true;setBusy(true);setProblem('');if(document.activeElement?.id==='onboard-name')document.activeElement.blur();try{await onSave(name.trim(),avatar,avatarTouched);setClosing(true)}catch(e){setProblem(explainError(e))}finally{saveLock.current=false;setBusy(false)}};
 const next=()=>{if(page===3)save();else move(1)};
 const reading=(turn?turn.to:page)!==3;
 const sheet=(index,side,extra='')=>{
  const item=tutorialPages[index];
  return <section className={'notebook-page notebook-'+side+' '+(side==='left'?'notebook-text ':'notebook-support ')+extra}>{side==='left'?<><small>{item.note}</small><h2>{item.title}</h2><p>{item.body}</p></>:<><span className="notebook-page-number">{String(index+1).padStart(2,'0')}</span><div className="notebook-art-space">{index===1&&<img src={emptyChatArt} alt="Two friends drawing together"/>}{item.caption&&<p className="notebook-vote-note">{item.caption}</p>}</div></>}</section>
 };
 const forward=turn?.delta===1;
 return <main className={"live-app tutorial-book onboarding-book"+(opening?" book-opening":"")+(closing?" book-closing":"")+(reading?" notebook-reading":"")+(turn?" notebook-turning":"")} aria-label="Doodl Connect tutorial">
  <header className="tutorial-heading"><svg viewBox="0 0 451 244" className="tutorial-wordmark" role="img" aria-label="Doodl Connect"><defs><filter id="notebook-white-ink" colorInterpolationFilters="sRGB"><feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  -1.19 0 0 0 1.19"/><feComposite in2="SourceGraphic" operator="in"/></filter></defs><image href={brandLogo} width="451" height="244" filter="url(#notebook-white-ink)"/></svg><h1>Your doodl notebook</h1><p aria-live="polite">{page+1} of 4 chapters</p></header>
  <div className="notebook-stage" onAnimationEnd={e=>{if(e.target!==e.currentTarget)return;if(opening&&e.animationName==='notebook-enter-frame')finishOpening();if(closing&&e.animationName==='notebook-exit-frame')finishClosing()}}>
   <div className="notebook-back" aria-hidden="true"/>
   <div className="notebook-spread notebook-fixed">
    {sheet(turn&&!forward?turn.to:page,'left')}
    {sheet(turn&&forward?turn.to:page,'right')}
    <div className="notebook-spine" aria-hidden="true"/>
    {(opening||closing)&&<div className={'notebook-closing-cover'+(opening?' notebook-opening-cover':'')} aria-hidden="true"><div className="notebook-close-inside">{sheet(page,'left')}</div><div className="notebook-close-outside"><span className="notebook-cover-binding"/><svg viewBox="0 0 451 244" className="notebook-cover-logo"><image href={brandLogo} width="451" height="244" filter="url(#notebook-white-ink)"/></svg><span className="notebook-cover-rule"/></div></div>}
    {turn&&<><div className={'notebook-cast-shadow '+(forward?'forward':'backward')} aria-hidden="true"/><div className={'notebook-leaf '+(forward?'forward':'backward')} onAnimationEnd={e=>{if(e.target===e.currentTarget)finishTurn()}} aria-hidden="true">
     <div className="notebook-face front">{sheet(turn.from,forward?'right':'left')}</div>
     <div className="notebook-face reverse">{sheet(turn.to,forward?'left':'right')}</div>
    </div></>}
   </div>
  </div>
  <div className="onboarding-actions" aria-label="Chapter actions" inert={opening||reading||closing||undefined}>
 {page===3&&<><label htmlFor="onboard-name">What should we call you?</label><input id="onboard-name" enterKeyHint="next" onKeyDown={e=>{if(e.key==='Enter'&&!opening&&!busy&&!turn){e.preventDefault();save()}}} className="field-input" maxLength={32} value={name} onChange={e=>setName(e.target.value)} placeholder="Your name"/><CharacterPicker value={avatar} currentUrl={!avatarTouched?profile?.avatar_url:undefined} onChange={i=>{setAvatar(i);setAvatarTouched(true)}}/></>}

 {problem&&<p role="alert">{problem}</p>}
 </div><footer className="tutorial-controls"><button className="tutorial-arrow" onClick={()=>move(-1)} disabled={page===0||opening||!!turn||busy||closing} aria-label="Previous page"><ArrowLeft size={22}/></button><div className="tutorial-dots" aria-label={'Page '+(page+1)+' of 4'}>{tutorialPages.map((_,i)=><span key={i} className={i===page?'active':''}/>)}</div><button className="tutorial-arrow" disabled={opening||!!turn||busy||closing||(page===3&&name.trim().length<2)} onClick={next} aria-label={page===3?'Finish tutorial':'Next page'}>{page===3?<Check size={23}/>:<ArrowRight size={22}/>}</button></footer>
 </main>
}
function IllustratedMenu({points=0,onNavigate,profile,chats=[],loaded=true,invites=[],activityCount,onActivity,onLeaderboard}){
 const now=new Date(),date=now.toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'});
 const first=profile?.display_name&&!isGuestName(profile.display_name)?profile.display_name.trim().split(/\s+/)[0]:'Artist';
 const draws=chats.filter(needsDrawing).length,votes=chats.filter(needsVote).length;
 const unread=chats.filter(c=>Number(c.unread_count)>0).length;
 const count=activityCount??(invites.length+chats.filter(c=>Number(c.unread_count)>0||needsDrawing(c)||needsVote(c)).length);
 const activityParts=[unread?unread+' unread chat'+(unread===1?'':'s'):'',draws?draws+' doodle'+(draws===1?'':'s')+' to draw':'',votes?votes+' vote'+(votes===1?'':'s')+' to cast':'',invites.length?invites.length+' invitation'+(invites.length===1?'':'s'):''].filter(Boolean);
 const summary=!loaded?'Checking for updates…':activityParts.length?activityParts.join(' · '):count?count+' new update'+(count===1?'':'s'):chats.length?'You’re all caught up.':'No activity yet.';
 return <div className="editorial-menu personal-home">
 <header className="personal-home-header"><svg viewBox="0 0 451 244" className="personal-wordmark" role="img" aria-label="Doodl Connect"><defs><filter id="home-white-ink" colorInterpolationFilters="sRGB"><feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  -1.19 0 0 0 1.19"/><feComposite in2="SourceGraphic" operator="in"/></filter></defs><image href={brandLogo} width="451" height="244" filter="url(#home-white-ink)"/></svg><div className="home-header-actions"><button type="button" className="home-activity-button" onClick={onLeaderboard} aria-label="Leaderboard"><Trophy size={22} strokeWidth={1.8}/></button><button type="button" className="home-activity-button" onClick={onActivity} aria-label={count?'Activity, '+count+' updates':'Activity'}><Bell size={23} strokeWidth={1.8}/>{count>0&&<span className="home-activity-count" aria-hidden="true">{count>9?'9+':count}</span>}</button></div></header>
 <section className="personal-greeting"><time>{date}</time><h1>Hey, <span className="greeting-avatar" aria-hidden="true"><IllustratedAvatar name={profile?.display_name}/></span><span className="greeting-name">{first}</span><em className="pts-outline">{Number(points)||0} pts</em></h1><p>Everything starts with a doodle.</p></section>
 <nav aria-label="Main navigation">{['Chats','Gallery','Profile','Settings'].map(name=><button key={name} onClick={()=>onNavigate(name)}>{name}<ChevronRight size={20} aria-hidden="true"/></button>)}</nav><img src={drawingArtist} alt="" className="menu-artist"/>
 </div>
}
function EditorialPrompt({theme,prompt,onBack,onStart}){return <section className="editorial-prompt"><button className="back-btn" aria-label="Back to chat" onClick={onBack}><ChevronRight className="nav-back-chevron" size={24}/></button><span className="prompt-creature" aria-hidden="true"><Sparkles size={42} strokeWidth={1.2}/></span><small>PROMPT</small><div className="prompt-details"><p className="prompt-line">Today’s theme: <strong>{(theme?.label||'today’s world')}</strong></p><p className="prompt-line">Your part to draw: <strong>{prompt.label||'your drawing'}</strong></p><p className="prompt-description">{prompt.description||'What would it look like in your own imagination?'}</p></div><img src={drawingArtist} alt="" className="prompt-artist"/><Btn onClick={onStart}>Start doodle</Btn></section>}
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
const monthStart=(year,month)=>new Date(Date.UTC(year,month,1)).toISOString().slice(0,10);
const monthLabel=date=>date.toLocaleDateString(undefined,{month:'long',year:'numeric',timeZone:'UTC'});
function OceanArtwork({submissions,interactive=false}){
 const [url,setUrl]=useState(''),[error,setError]=useState(false),[retry,setRetry]=useState(0);
 const key=submissions.map(s=>s.id+':'+s.prompt_index+':'+!!s.url).join('|');
 useEffect(()=>{let alive=true,objectUrl='';setUrl('');setError(false);if(submissions.length)composeUnderwater(submissions).then(blob=>{if(alive){objectUrl=URL.createObjectURL(blob);setUrl(objectUrl)}}).catch(()=>{if(alive)setError(true)});return()=>{alive=false;if(objectUrl)URL.revokeObjectURL(objectUrl)}},[key,retry]);
 return url?<img src={url} alt="Combined underwater artwork" style={{display:'block',width:'100%',height:'auto',aspectRatio:'4 / 3',objectFit:'contain',borderRadius:12}}/>:error?(interactive?<button type="button" onClick={()=>setRetry(v=>v+1)}>Retry combined artwork</button>:<span>Artwork unavailable</span>):<div role="status" style={{aspectRatio:'4 / 3',display:'grid',placeItems:'center',background:'#e7f6fb',color:'#235d80'}}>Combining doodles…</div>;
}
function MonthArtwork({round,large=false}){
 const items=round.submissions;
 if(round.theme_index===UNDERWATER_INDEX)return <OceanArtwork submissions={items}/>;
 return <div className={'month-artwork '+(large?'month-artwork-large ':'')+'month-artwork-count-'+Math.min(items.length,5)} aria-label={'Combined artwork by '+items.length+' artists'}>{items.map(s=><img key={s.id} src={s.url} alt={large?'Contributing drawing':''} loading={large?'eager':'lazy'}/>)}</div>
}
function ChatMonth({group,today,onBack,blocked=[]}){
 const [month,setMonth]=useState(()=>new Date(Date.UTC(Number(today.slice(0,4)),Number(today.slice(5,7))-1,1)));
 const [result,setResult]=useState({key:'',rounds:[],failed:false}),[selected,setSelected]=useState(null),[retry,setRetry]=useState(0);
 const start=monthStart(month.getUTCFullYear(),month.getUTCMonth()),end=monthStart(month.getUTCFullYear(),month.getUTCMonth()+1);
 const max=today.slice(0,7)+'-01',key=group.id+':'+start+':'+today+':'+blocked.join(',');
 useEffect(()=>{let cancelled=false;setSelected(null);setResult({key:'',rounds:[],failed:false});
 (async()=>{try{const rows=await listRoundMonth(group.id,start,end);const completed=[];let failed=false;
 // Fetch in small batches; the existing detail API enforces the revealed-round gate.
 for(let i=0;i<rows.length&&!cancelled;i+=4){await Promise.all(rows.slice(i,i+4).filter(r=>r.day<=today).map(async r=>{try{const detail=await getRoundDetails(r.id);const visible=detail.submissions.filter(s=>!blocked.includes(s.user_id));if(visible.length&&visible.every(s=>s.url))completed.push({...detail,submissions:visible});else if(visible.length)failed=true}catch(e){if(!String(e.message).includes('has not been revealed'))failed=true}}))}
 if(!cancelled)setResult({key,rounds:completed.sort((a,b)=>a.day.localeCompare(b.day)),failed});
 }catch{if(!cancelled)setResult({key,rounds:[],failed:true})}})();return()=>{cancelled=true};
 },[key,retry]);
 const loading=result.key!==key,rounds=loading?[]:result.rounds,byDay=new Map(rounds.map(r=>[r.day,r]));
 const total=new Date(Date.UTC(month.getUTCFullYear(),month.getUTCMonth()+1,0)).getUTCDate();
 const first=(month.getUTCDay()+6)%7;
 const step=delta=>{setSelected(null);setMonth(new Date(Date.UTC(month.getUTCFullYear(),month.getUTCMonth()+delta,1)))};
 const active=selected&&rounds.find(r=>r.id===selected);
 return <section className="screen chat-month-screen">
 <header className="month-screen-nav"><button type="button" className="back-btn" aria-label={active?'Back to month':'Back to chat'} onClick={()=>active?setSelected(null):onBack()}><ChevronRight className="nav-back-chevron" size={24}/></button><h1>{active?'Made together':'Monthly doodles'}</h1><span/></header>
 {active?<div className="month-full-art"><p>{new Date(active.day+'T12:00:00Z').toLocaleDateString(undefined,{month:'long',day:'numeric',year:'numeric',timeZone:'UTC'})}</p><h2>{(THEMES[active.theme_index]?.label||'Your shared doodle')}</h2><MonthArtwork round={active} large/><small>Made by {active.submissions.length} {active.submissions.length===1?'artist':'artists'} in this chat.</small></div>:<>
 <div className="month-selector"><button type="button" aria-label="Previous month" onClick={()=>step(-1)}><ChevronRight className="nav-back-chevron" size={22}/></button><h2>{monthLabel(month)}</h2><button type="button" aria-label="Next month" disabled={start>=max} onClick={()=>step(1)}><ChevronRight size={22}/></button></div>
 <div className="month-calendar"><div className="month-weekdays">{['M','T','W','T','F','S','S'].map((d,i)=><span key={i}>{d}</span>)}</div><div className="month-grid">{Array.from({length:first},(_,i)=><span key={'blank'+i} className="month-blank" aria-hidden="true"/>)}{Array.from({length:total},(_,i)=>{const day=i+1,date=start.slice(0,8)+String(day).padStart(2,'0'),round=byDay.get(date);return round?<button type="button" className="month-day has-art" key={date} aria-label={'View artwork for '+date} onClick={()=>setSelected(round.id)}><MonthArtwork round={round}/><span className="month-day-number">{day}</span></button>:<div key={date} className={'month-day no-art '+(date===today?'today':'')} aria-label={date+': '+(loading?'Loading artwork':'No revealed artwork')}><span className="month-dot"/><span className="month-day-number">{day}</span></div>})}</div></div>
 <div className="month-footer" aria-live="polite">{loading?'Loading your month…':result.failed?<><p>Some artwork could not load.</p><button className="text-button" onClick={()=>setRetry(n=>n+1)}>Try again</button></>:rounds.length?<p>{rounds.length} {rounds.length===1?'day':'days'} of doodling together</p>:<p>Your finished doodles will fill these days.</p>}</div>
 </>}
 </section>
}

// Paper sheets share one layout at thumbnail and reader sizes.
function GalleryPaper({round,detail,dateLabel}){
 return <div className="gallery-paper-content"><div className="gallery-paper-meta"><span>{dateLabel(round.day)}</span><strong>{(THEMES[round.theme_index]?.label||'Shared doodle')}</strong></div><div className="gallery-paper-art"><MonthArtwork round={detail}/></div><span className="gallery-paper-chat">{chatTitle(round.chat)}{sampleTag(round.chat)}</span></div>
}
function PaperGalleryViewer({items,details,selected,onSelect,onClose,onChat,dateLabel,origin,findTile}){
 const frame=useRef(null),sheet=useRef(null),drag=useRef(null),transition=useRef(null),closeRef=useRef(false),timer=useRef(null),focusRef=useRef(null),latest=useRef(null),wheelTime=useRef(0);
 const [shift,setShift]=useState(0),[vertical,setVertical]=useState(0),[dragging,setDragging]=useState(false),[closing,setClosing]=useState(false);
 const index=items.findIndex(r=>r.id===selected.id),active=items[index]||selected;
 const travelX=()=>(frame.current?.clientWidth||360)+24,travelY=()=>(frame.current?.clientHeight||480)+24;
 const neighbor=direction=>galleryNeighbor(index,direction,items.length);
 const cancel=()=>{clearTimeout(timer.current);transition.current?.cancel();transition.current=null};
 const boxTransform=(from,to)=>'translate('+((from.left+from.width/2)-(to.left+to.width/2))+'px,'+((from.top+from.height/2)-(to.top+to.height/2))+'px) scale('+Math.min(from.width/to.width,from.height/to.height)+')';
 const openAnimation=()=>{const el=sheet.current;if(!el||!origin||reducedMotion()||!el.animate)return;const rect=el.getBoundingClientRect();transition.current=el.animate([{transform:boxTransform(origin,rect)+' rotate(0deg)',opacity:.95},{transform:'translate(0,0) scale(1) rotate(-1.5deg)',opacity:1}],{duration:480,easing:'cubic-bezier(.16,1,.3,1)'});};
 useLayoutEffect(()=>{openAnimation();focusRef.current?.focus({preventScroll:true});return cancel},[]);
 const close=()=>{if(closeRef.current)return;closeRef.current=true;setClosing(true);cancel();const el=sheet.current,target=findTile(active.id)?.getBoundingClientRect();if(!el||reducedMotion()||!el.animate){onClose();return}const rect=el.getBoundingClientRect();const end=target&&target.bottom>0&&target.top<window.innerHeight?boxTransform(target,rect):'translate(0,50px) scale(.25)';const anim=el.animate([{transform:'translate(0,0) scale(1) rotate(-1.5deg)',opacity:1},{transform:end,opacity:.35}],{duration:360,easing:'cubic-bezier(.2,.8,.2,1)',fill:'forwards'});transition.current=anim;let closed=false;const finish=()=>{if(!closed){closed=true;onClose()}};anim.finished.then(finish).catch(()=>{});timer.current=setTimeout(finish,400)};
 const move=direction=>{if(closing||closeRef.current||drag.current?.settling)return;const next=neighbor(direction);if(next===null){setShift(0);setVertical(0);return}cancel();if(reducedMotion()){onSelect(items[next]);setShift(0);setVertical(0);setDragging(false);return}const offset=gridOffset(index,next);drag.current={settling:true};setDragging(false);setShift(-offset.x*travelX());setVertical(-offset.y*travelY());timer.current=setTimeout(()=>{onSelect(items[next]);setDragging(true);setShift(0);setVertical(0);drag.current=null;requestAnimationFrame(()=>requestAnimationFrame(()=>setDragging(false)))},350)};
 latest.current={close,move};
 useEffect(()=>{const onKey=e=>{if(e.key==='Escape'){e.preventDefault();latest.current.close()}else if(['ArrowRight','ArrowLeft','ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();latest.current.move(e.key.slice(5).toLowerCase())}};window.addEventListener('keydown',onKey);return()=>window.removeEventListener('keydown',onKey)},[]);
 useEffect(()=>{const el=frame.current;if(!el)return;const onWheel=e=>{e.preventDefault();const delta=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY;if(Math.abs(delta)<12||performance.now()-wheelTime.current<500)return;wheelTime.current=performance.now();latest.current.move(Math.abs(e.deltaX)>Math.abs(e.deltaY)?(delta>0?'right':'left'):(delta>0?'down':'up'))};el.addEventListener('wheel',onWheel,{passive:false});return()=>el.removeEventListener('wheel',onWheel)},[]);
 const down=e=>{if(closing||drag.current||e.button!==0)return;cancel();drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,lastT:performance.now(),velocity:0,axis:null,dx:0,dy:0};e.currentTarget.setPointerCapture(e.pointerId)};
 const motion=e=>{const d=drag.current;if(!d||d.id!==e.pointerId)return;const dx=e.clientX-d.x,dy=e.clientY-d.y;if(!d.axis&&Math.max(Math.abs(dx),Math.abs(dy))<6)return;if(!d.axis){d.axis=Math.abs(dx)>Math.abs(dy)?'x':'y';setDragging(true)}const now=performance.now();d.velocity=.7*d.velocity+.3*(d.axis==='x'?e.clientX-d.lastX:e.clientY-d.lastY)/Math.max(8,now-d.lastT);d.lastX=e.clientX;d.lastY=e.clientY;d.lastT=now;d.dx=dx;d.dy=dy;const direction=d.axis==='x'?(dx<0?'right':'left'):(dy<0?'down':'up');const resistance=neighbor(direction)===null?.23:1;if(d.axis==='x')setShift(dx*resistance);else setVertical(dy*resistance)};
 const up=e=>{const d=drag.current;if(!d||d.id!==e.pointerId)return;drag.current=null;setDragging(false);if(e.type==='pointercancel'){setShift(0);setVertical(0);return}if(d.axis){const v=performance.now()-d.lastT<100?d.velocity:0,projected=(d.axis==='x'?d.dx:d.dy)+v*130;const distance=d.axis==='x'?travelX():travelY();if(Math.abs(projected)>Math.min(90,distance*.22)){move(d.axis==='x'?(projected<0?'right':'left'):(projected<0?'down':'up'));return}}setShift(0);setVertical(0)};
 const [sharing,setSharing]=useState(null);
 const shareStitched=async(r,d)=>{
  if(sharing)return;setSharing(r.id);
  try{
   if(!(await canExportRound(r.id))){alert('Sharing permission changed. Refresh your gallery.');return}
   const blob=await composeArtwork(THEMES[r.theme_index],[],d.submissions);
   const file=new File([blob],'our-doodl-connect.png',{type:'image/png'});
   if(navigator.canShare&&navigator.canShare({files:[file]}))await navigator.share({files:[file],title:'Our Doodl Connect'});
   else{const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download=file.name;link.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
  }catch(e){if(e.name!=='AbortError')alert(e.message||'Could not save the artwork.')}
  finally{setSharing(null)}
 };
 const nearby=items.map((r,i)=>({r,offset:gridOffset(index,i)})).filter(({offset})=>Math.abs(offset.x)<=1&&Math.abs(offset.y)<=1);
 return <div className={'paper-viewer '+(closing?'paper-viewer-closing':'')} role="dialog" aria-modal="true" aria-label="View gallery artwork. Swipe or use arrow keys to browse.">
  <header className="paper-viewer-nav"><button ref={focusRef} className="paper-control" aria-label="Back to gallery" onClick={close}><ArrowLeft size={22}/></button><span>{index+1} / {items.length}</span><button className="paper-control" aria-label="Return to paper grid" onClick={close}><Images size={22}/></button></header>
  <div ref={frame} className={'paper-viewer-stage '+(dragging?'paper-dragging':'')} onPointerDown={down} onPointerMove={motion} onPointerUp={up} onPointerCancel={up}>
    {nearby.map(({r,offset})=><div className="paper-viewer-slot" key={r.id} style={{'--paper-x':(offset.x*travelX()+shift)+'px','--paper-y':(offset.y*travelY()+vertical)+'px','--paper-shrink':1}}><div ref={offset.x===0&&offset.y===0?sheet:null} className="gallery-paper paper-enlarged"><GalleryPaper round={r} detail={details[r.id]} dateLabel={dateLabel}/></div></div>)}
  </div>
  <footer className="paper-viewer-footer">{details[active.id]?.submissions&&<div className="gallery-share">{details[active.id].everyoneAgreed?<button type="button" className="gallery-share-btn" disabled={sharing===active.id} onClick={()=>shareStitched(active,details[active.id])}>{sharing===active.id?'Preparing…':'Save or share'}</button>:<p className="gallery-share-note">This doodle cannot be saved or shared because all creators of this doodle did not give share permissions.</p>}</div>}<button type="button" className="paper-open-chat" onClick={()=>onChat(active.chat)}>Open chat</button></footer>
 </div>
}
function GalleryMasonry({chats,groups,blocked=[],me,onBack,onChat,hasChat,onCreate}){
 const [rows,setRows]=useState([]),[loaded,setLoaded]=useState(false),[failed,setFailed]=useState(false),[limit,setLimit]=useState(12),[search,setSearch]=useState(''),[searchOpen,setSearchOpen]=useState(false),[sort,setSort]=useState('new'),[filterOpen,setFilterOpen]=useState(false),[selected,setSelected]=useState(null),[details,setDetails]=useState({}),[retry,setRetry]=useState(0),[offset,setOffset]=useState(0),[more,setMore]=useState(false),[loadingOlder,setLoadingOlder]=useState(false);
 const tileRefs=useRef(new Map()),originRef=useRef(null),returnFocus=useRef(null),sentinelRef=useRef(null);
 const [viewerItems,setViewerItems]=useState([]);
 const openPaper=r=>{const el=tileRefs.current.get(r.id);originRef.current=el?.getBoundingClientRect()||null;returnFocus.current=el;setViewerItems(visible.slice());setSelected(r)};
 const closePaper=()=>{const el=tileRefs.current.get(selected?.id)||returnFocus.current;setSelected(null);setViewerItems([]);requestAnimationFrame(()=>{el?.scrollIntoView({block:'nearest',behavior:'instant'});el?.focus({preventScroll:true})})};
 const key=chats.map(c=>c.circle_id+':'+c.phase).join('|'),blockKey=blocked.join(',');
 useEffect(()=>{let canceled=false;setLoaded(false);setFailed(false);setDetails({});setSelected(null);setLimit(12);setOffset(0);setRows([]);setMore(false);
 (async()=>{const all=[];let error=false,hasMore=false;for(let i=0;i<chats.length&&!canceled;i+=4){await Promise.all(chats.slice(i,i+4).map(async c=>{try{const zone=groups.find(g=>g.id===c.circle_id)?.timezone||c.timezone;const d=groupDate(zone,new Date()),today=d.year+'-'+d.month+'-'+d.day;const start=today.slice(0,7)+'-01',end=new Date(Date.UTC(+today.slice(0,4),+today.slice(5,7),1)).toISOString().slice(0,10);const [past,month]=await Promise.all([listRoundHistory(c.circle_id,today),listRoundMonth(c.circle_id,start,end)]);hasMore=hasMore||past.length===24;for(const round of [...past,...month.filter(r=>r.day===today&&c.phase==='revealed')])all.push({...round,chat:c});}catch{error=true}}))}if(!canceled){setRows(all);setFailed(error);setMore(hasMore);setLoaded(true)}})();return()=>{canceled=true}},[key,blockKey,retry]);
 const filtered=rows.filter(r=>((THEMES[r.theme_index]?.label||'')+' '+chatTitle(r.chat)).toLowerCase().includes(search.toLowerCase())).sort((a,b)=>sort==='new'?b.day.localeCompare(a.day):a.day.localeCompare(b.day));
 const page=filtered.slice(0,limit),previewKey=page.map(r=>r.id).join('|');
 useEffect(()=>{let canceled=false;const work=page.filter(r=>!(r.id in details));let index=0;const worker=async()=>{while(index<work.length&&!canceled){const r=work[index++];try{const data=await getRoundDetails(r.id);const hidden=await listBlocks(me);const ids=new Set([...blocked,...hidden.map(b=>b.blocked_id)]);const everyoneAgreed=canShareRound(data);const submissions=data.submissions.filter(s=>s.url&&!ids.has(s.user_id));if(!canceled)setDetails(prev=>({...prev,[r.id]:submissions.length?{...data,submissions,everyoneAgreed}:null}))}catch(e){if(!canceled)setDetails(prev=>({...prev,[r.id]:String(e.message).includes('has not been revealed')?null:{error:true}}))}}};for(let i=0;i<Math.min(4,work.length);i++)worker();return()=>{canceled=true}},[previewKey,blockKey,retry]);
 const visible=page.filter(r=>details[r.id]?.submissions?.length),pending=page.some(r=>!(r.id in details)),errors=page.some(r=>details[r.id]?.error);
 const loadOlder=async()=>{if(loadingOlder)return;setLoadingOlder(true);try{const next=offset+24;setFailed(false);const all=[];let hasMore=false;for(let i=0;i<chats.length;i+=4){await Promise.all(chats.slice(i,i+4).map(async c=>{try{const d=groupDate(groups.find(g=>g.id===c.circle_id)?.timezone||c.timezone,new Date()),today=d.year+'-'+d.month+'-'+d.day;const list=await listRoundHistory(c.circle_id,today,next);hasMore=hasMore||list.length===24;all.push(...list.map(r=>({...r,chat:c})))}catch{setFailed(true)}}))}setRows(old=>[...old,...all.filter(r=>!old.some(o=>o.id===r.id))]);setOffset(next);setMore(hasMore);setLimit(n=>n+12)}finally{setLoadingOlder(false)}};
 const dateLabel=day=>new Date(day+'T12:00:00Z').toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
 const viewing=Boolean(selected&&viewerItems.some(r=>r.id===selected.id)&&details[selected.id]?.submissions?.length);
 const canLoadMore=filtered.length>limit||more;
 useEffect(()=>{const el=sentinelRef.current;if(!el||!loaded||viewing||pending||loadingOlder||!canLoadMore)return;let fired=false;const advance=()=>{if(fired)return;fired=true;if(filtered.length>limit)setLimit(n=>n+12);else loadOlder()};if(typeof IntersectionObserver==='undefined'){advance();return}const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting))advance()},{root:el.closest('.live-scroll'),rootMargin:'280px 0px',threshold:0});observer.observe(el);return()=>observer.disconnect()},[loaded,viewing,pending,loadingOlder,canLoadMore,filtered.length,limit,offset,key,blockKey]);
 return <section className="screen gallery-paper-screen">
 <div className="paper-grid-view" inert={viewing?true:undefined} aria-hidden={viewing?true:undefined}>
 <header className="paper-gallery-nav"><button className="paper-control" aria-label="Back" onClick={onBack}><ArrowLeft size={22}/></button><h1>Gallery</h1><div className="paper-nav-actions"><button className="paper-control" aria-label="Search gallery" onClick={()=>{setSearchOpen(v=>!v);if(searchOpen)setSearch('')}}><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg></button><button className="paper-control" aria-label="Sort gallery" aria-expanded={filterOpen} onClick={()=>setFilterOpen(v=>!v)}><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="M3 6h18M6 12h12M9 18h6"/></svg></button></div></header>
 {filterOpen&&<div className="masonry-sort"><button aria-pressed={sort==='new'} onClick={()=>{setSort('new');setFilterOpen(false)}}>Newest first</button><button aria-pressed={sort==='old'} onClick={()=>{setSort('old');setFilterOpen(false)}}>Oldest first</button></div>}
 {searchOpen&&<div className="masonry-search"><input autoFocus aria-label="Search gallery" value={search} onChange={e=>{setSearch(e.target.value);setLimit(12)}} placeholder="Search drawings or chats"/><button className="paper-control" aria-label="Close search" onClick={()=>{setSearchOpen(false);setSearch('')}}><X size={20}/></button></div>}
 {!loaded?<Waiting message="Loading your drawings…"/>:visible.length?<div className="paper-gallery-grid">{visible.map((r,i)=><button type="button" key={r.id} ref={el=>{if(el)tileRefs.current.set(r.id,el);else tileRefs.current.delete(r.id)}} className="gallery-paper paper-thumbnail" style={{'--paper-tilt':([-.7,3.8,-1.8,0,-3.3,1.8][i%6])+'deg','--paper-arrival':Math.min(i%12,8)*24+'ms'}} onClick={()=>openPaper(r)} aria-label={'View '+(THEMES[r.theme_index]?.label||'drawing')+' from '+chatTitle(r.chat)+', '+dateLabel(r.day)}><GalleryPaper round={r} detail={details[r.id]} dateLabel={dateLabel}/></button>)}</div>:!pending&&!failed&&!errors&&!search&&!canLoadMore&&<EmptyGallery hasChat={hasChat} onCreate={onCreate}/>}
 {(pending||loadingOlder)&&<p className="masonry-status" role="status">Loading drawings…</p>}{search&&!visible.length&&!pending&&!canLoadMore&&<p className="masonry-status">No matching drawings.</p>}{(failed||errors)&&<div className="masonry-status">Some drawings couldn’t load. <button onClick={()=>setRetry(n=>n+1)}>Try again</button></div>}
 {loaded&&canLoadMore&&<div ref={sentinelRef} className="paper-gallery-sentinel" aria-hidden="true"/>}
 </div>
 {viewing&&<PaperGalleryViewer items={viewerItems} details={details} selected={selected} onSelect={setSelected} onClose={closePaper} onChat={onChat} dateLabel={dateLabel} origin={originRef.current} findTile={id=>tileRefs.current.get(id)}/>}
 </section>
}

function EmptyGallery({onCreate,hasChat=false,ready=false,waiting=false,past=false}){
 const title=waiting?'Good things take a little time.':past?'Nothing on this page yet.':'Every masterpiece starts with a doodle.';
 const message=waiting?'Your shared artwork will appear here when the round is revealed.':past?'There are no drawings in this round. Find your next doodle in Chats.':hasChat?'Make something with your friends. Your finished drawings will find a home here.':'Start a chat with a friend and make something together. Your finished doodles will appear here.';
 return <section className="gallery-empty-state"><div className="gallery-empty-art"><img src={emptyGalleryArt} alt="An artist hanging their first drawing in an empty gallery"/></div><h2>{title}</h2><p>{message}</p><Btn onClick={onCreate} icon={ArrowRight}>{ready?'Start doodling':hasChat?'Go to chats':'Find a friend'}</Btn></section>
}
function NewPlayerHome({onNewChat,onJoin,onNotice,onActivity,onRanks,activityCount=0}){
 const steps=['Add friends with an invite code','Start a 1-on-1 or group chat (up to 4)','Draw each day\u2019s prompt together'];
 return <div className="chats-empty">
  <div className="chats-head">
   <div className="chats-title"><h1>Chats</h1><span className="points-pill">0 pts</span></div>
   <div className="chats-actions">
    <button type="button" className="ring-btn bell-btn" aria-label="Activity" onClick={onActivity}><Bell size={18} fill="currentColor"/>{activityCount>0&&<span className="bell-count">{activityCount>9?"9+":activityCount}</span>}</button>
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
const chatTitle=c=>(c.kind==='duo'?(c.other_name||c.name):c.name);
const sampleTag=c=>c?.sample?<span className="sample-tag">Sample</span>:null;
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
 return who+': '+c.last_body.replace(/\n/g,' ');
}
const REACTIONS=['\u2764\uFE0F','\u{1F602}','\u{1F62E}','\u{1F44F}','\u{1F525}','\u{1F60D}','\u{1F3A8}','\u{1F44D}'];
function ChatDeck({chats,groups,me,displayName,pointsByFriend,onOpen}){
 const [position,setPosition]=useState(0),[details,setDetails]=useState({}),[moving,setMoving]=useState(false);
 const posRef=useRef(0),deckRef=useRef(null),drag=useRef(null),snapTimer=useRef(null),ignoreClick=useRef(false),animation=useRef(0),springTarget=useRef(0);
 const max=Math.max(0,chats.length-1),active=Math.max(0,Math.min(max,Math.round(position))),chat=chats[active];
 const setPos=useCallback(v=>{const n=Math.max(0,Math.min(max,v));posRef.current=n;setPosition(n)},[max]);
 const stop=useCallback(()=>{cancelAnimationFrame(animation.current);clearTimeout(snapTimer.current)},[]);
 const snap=useCallback((target=Math.round(posRef.current),speed=0)=>{stop();const goal=Math.max(0,Math.min(max,target));springTarget.current=goal;if(reducedMotion()){setPos(goal);setMoving(false);return}let x=posRef.current,v=speed,last=performance.now();setMoving(true);const tick=now=>{const dt=Math.min(.025,Math.max(.001,(now-last)/1000));last=now;v+=(260*(goal-x)-32*v)*dt;x+=v*dt;if(Math.abs(goal-x)<.002&&Math.abs(v)<.025){setPos(goal);setMoving(false);return}setPos(x);animation.current=requestAnimationFrame(tick)};animation.current=requestAnimationFrame(tick)},[max,setPos,stop]);
 useEffect(()=>{setPos(posRef.current)},[setPos]);
 useEffect(()=>()=>stop(),[stop]);
 useEffect(()=>{const el=deckRef.current;if(!el)return;const wheel=e=>{if(max===0)return;e.preventDefault();stop();setMoving(true);const delta=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY;setPos(posRef.current+delta*(e.deltaMode===1?16:e.deltaMode===2?180:1)/180);snapTimer.current=setTimeout(()=>snap(),120)};el.addEventListener('wheel',wheel,{passive:false});return()=>{el.removeEventListener('wheel',wheel);stop()}},[max,setPos,snap,stop]);
 const requests=chats.map(c=>{const zone=groups.find(g=>g.id===c.circle_id)?.timezone||c.timezone||'America/New_York';const d=groupDate(zone,new Date());return {cid:c.circle_id,today:d.year+'-'+d.month+'-'+d.day}});
 const requestKey=requests.map(r=>r.cid+':'+r.today).join('|');
 useEffect(()=>{let canceled=false;setDetails({});let cursor=0;const worker=async()=>{while(!canceled&&cursor<requests.length){const {cid,today}=requests[cursor++];const start=today.slice(0,7)+'-01',end=new Date(Date.UTC(+today.slice(0,4),+today.slice(5,7),1)).toISOString().slice(0,10);try{const rows=await listRoundMonth(cid,start,end);if(!canceled)setDetails(prev=>({...prev,[cid]:rows.find(r=>r.day===today)||null}))}catch{if(!canceled)setDetails(prev=>({...prev,[cid]:null}))}}};for(let i=0;i<Math.min(4,requests.length);i++)worker();return()=>{canceled=true}},[requestKey]);
 const cid=chat?.circle_id,title=chat?(chat.kind==='duo'?(chat.other_name||chat.name):chat.name):'',round=details[cid],theme=round?THEMES[round.theme_index]:null;
 const firstName=displayName?.trim().split(/\s+/)[0]||'there';
 const summary=chat?.member_count<2?{lead:'you’re waiting for friends to join',em:'your new chat',end:'.'}:needsDrawing(chat||{})?{lead:'it’s your turn to draw',em:theme?(theme.label):'today’s doodle',end:'.'}:needsVote(chat||{})?{lead:'it’s time to vote on',em:theme?(theme.label):'today’s drawings',end:'.'}:chat?.phase==='revealed'?{lead:'your stitched image of',em:theme?(theme.label):'the daily theme',end:' is ready to see.'}:chat?.has_drawn?{lead:'you’ve finished your part of',em:theme?(theme.label):'today’s doodle',end:'.'}:{lead:'there’s a new round to check in on',em:theme?(theme.label):'your chat',end:'.'};
 const finishDrag=e=>{const d=drag.current;if(!d||d.id!==e.pointerId)return;drag.current=null;if(!d.moved){snap();return}if(d.moved){ignoreClick.current=true;if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);const velocity=performance.now()-d.lastTime<90?d.velocity:0;snap(Math.round(posRef.current+Math.max(-.8,Math.min(.8,velocity*.13))),velocity);setTimeout(()=>{ignoreClick.current=false},0)}};
 const startDrag=e=>{if(max===0||e.button!==0)return;stop();setMoving(false);drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,start:posRef.current,moved:false,last:posRef.current,lastTime:performance.now(),velocity:0,axis:null}};
 const moveDrag=e=>{const d=drag.current;if(!d||d.id!==e.pointerId)return;const dx=d.x-e.clientX,dy=d.y-e.clientY;if(!d.moved&&Math.max(Math.abs(dx),Math.abs(dy))<7)return;if(!d.moved){d.axis=Math.abs(dx)>Math.abs(dy)?'x':'y';d.moved=true;e.currentTarget.setPointerCapture(e.pointerId);setMoving(true)}const value=d.start+(d.axis==='x'?dx:dy)/150;const now=performance.now(),elapsed=Math.max(8,now-d.lastTime);d.velocity=.65*d.velocity+.35*(value-d.last)*1000/elapsed;d.last=value;d.lastTime=now;setPos(value)};
 const keyNav=e=>{if(['ArrowLeft','ArrowUp','ArrowRight','ArrowDown','Home','End'].includes(e.key)){e.preventDefault();snap(e.key==='Home'?0:e.key==='End'?max:Math.round(posRef.current)+(['ArrowLeft','ArrowUp'].includes(e.key)?-1:1))}};
 return <section className="chat-deck" aria-label="Browse chats">
  <div className="deck-prompt" aria-live="polite"><p className="deck-narrative" key={cid}>Hey {firstName}, {chat?.kind==='duo'?'in your chat with':'in'} <span className="deck-inline-avatar"><IllustratedAvatar name={title}/></span> <strong>{title}</strong>, {summary.lead} <strong>{summary.em}</strong>{summary.end}</p></div>
  <div ref={deckRef} className={'deck-stage '+(moving?'is-moving':'')} onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={finishDrag} onPointerCancel={finishDrag} onKeyDown={keyNav} aria-label="Swipe to browse chat cards">
   {chats.map((c,i)=>{const d=i-position,back=Math.max(0,d),past=Math.max(0,-d),name=chatTitle(c),badge=chatBadge(c);const visible=d<4.2&&d>-1.2;const rt=details[c.circle_id],th=rt?THEMES[rt.theme_index]:null;return <button key={c.circle_id} type="button" className={'deck-card deck-tone-'+(i%4)} style={{'--deck-y':(past*300-Math.min(back,4)*38)+'px','--deck-scale':1-Math.min(back,4)*.085,'--deck-opacity':visible?Math.max(0,1-past*.9):0,zIndex:1000-i,pointerEvents:visible?'auto':'none'}} tabIndex={i===active?0:-1} aria-hidden={!visible} onClick={()=>{if(!ignoreClick.current)onOpen(c)}} aria-label={'Open '+name}>
    <span className="deck-card-head"><IllustratedAvatar name={name}/><span className="deck-card-identity"><span className="deck-name-row"><strong>{c.kind==='duo'?(c.other_name||c.name):c.name}</strong>{c.kind==='duo'&&pointsByFriend?.[c.other_user_id]!=null&&<em className="pts-outline">{pointsByFriend[c.other_user_id]} pts</em>}{c.sample&&<span className="sample-tag">Sample</span>}</span><small>{th?(th.label):c.kind==='duo'?'1-on-1 chat':c.member_count+' members'}</small></span><ChevronRight size={20}/></span>
    <span className="deck-card-message">{c.last_body||chatPreview(c,me)}</span><span className="deck-card-foot"><span>{clock(c.last_at||c.created_at)}</span>{badge&&<span className="deck-card-badge">{badge.label}{badge.label==='New'?' · '+badge.n:''}</span>}</span>
   </button>})}
  </div>
  {chats.length>1&&<div className="deck-scroll-control"><div className="deck-wheel"><span className="deck-wheel-ticks" style={{'--wheel-shift':(-position*27)+'px'}} aria-hidden="true"/><input type="range" min="0" max={max} step="0.01" value={position} aria-label="Select chat" aria-valuetext={(active+1)+' of '+chats.length+', '+title} onPointerDown={()=>{stop();setMoving(true)}} onChange={e=>{stop();setMoving(true);setPos(Number(e.target.value));snapTimer.current=setTimeout(()=>snap(),220)}} onPointerUp={()=>snap()} onPointerCancel={()=>snap()} onBlur={()=>snap()} onKeyDown={keyNav}/></div><p>{active+1} of {chats.length}</p></div>}
 </section>
}
function ChatsHome({me,displayName,points,pointsByFriend,chats,groups=[],invites,activityCount=0,onOpen,onNewChat,onActivity,onRanks,onBack}){
 return <div className="chats-home chats-deck-home">
  <div className="chats-head deck-topbar">
   <button type="button" className="deck-back" aria-label="Back to main menu" onClick={onBack}><ChevronRight className="nav-back-chevron" size={23}/></button><svg className="deck-logo" viewBox="0 0 451 244" role="img" aria-label="Doodl Connect"><defs><filter id="deck-blue-ink" colorInterpolationFilters="sRGB"><feColorMatrix type="matrix" values="0 0 0 0 .157 0 0 0 0 .263 0 0 0 0 .667 -1.19 0 0 0 1.19"/><feComposite in2="SourceGraphic" operator="in"/></filter></defs><image href={brandLogo} width="451" height="244" filter="url(#deck-blue-ink)"/></svg>
   <div className="chats-actions">
    <button type="button" className="deck-icon bell-btn" aria-label="Activity" onClick={onActivity}><Bell size={20}/>{activityCount>0&&<span className="bell-count">{activityCount>9?"9+":activityCount}</span>}</button>
    <button type="button" className="deck-icon" aria-label={'Leaderboard, '+points+' points'} onClick={onRanks}><Trophy size={20}/></button><button type="button" className="deck-new-pill" onClick={onNewChat}><Plus size={18} strokeWidth={2.2}/>New Chat</button>
   </div>
  </div>
  {chats.length===0?<p className="chats-none">No chats yet. Tap + to start one with a friend.</p>:<ChatDeck chats={chats} groups={groups} me={me} displayName={displayName} pointsByFriend={pointsByFriend} onOpen={onOpen}/>}
 </div>;
}
function FriendsLeaderboard({friends,me,profile,points,onBack,title='Leaderboard',description='Everyone you’ve added, with points from every chat.'}){
 const rows=[{id:me,name:profile?.display_name||'You',points:Number(points)||0,profile},...friends.filter(f=>f.friend_id!==me).map(f=>({id:f.friend_id,name:f.display_name,points:Number(f.points)||0,profile:{display_name:f.display_name}}))].sort((a,b)=>b.points-a.points||a.name.localeCompare(b.name));
 const rank=1+rows.filter(r=>r.points>(Number(points)||0)).length;
 return <div className="screen supplemental-screen"><div className="room-head"><button className="back-btn" aria-label="Back" onClick={onBack}><ChevronRight className="nav-back-chevron" size={24}/></button><h1>{title}</h1></div><p className="screen-subtitle">{description}</p><div className="rank-summary"><small>YOUR RANK</small><h2>You’re #{rank}</h2><p>{Number(points)||0} pts total</p></div><div className="rank-rows">{rows.map(r=><div key={r.id} className={'rank-row '+(r.id===me?'rank-self':'')}><b>{1+rows.filter(x=>x.points>r.points).length}</b><Avatar profile={r.profile} size={40}/><strong>{r.id===me?'You':r.name}</strong><span>{r.points} pts</span></div>)}</div></div>
}
function ActivityScreen({chats,invites,busy,onBack,onOpen,onRespond,onMark,onChats,loaded=true,events=[],friends=[],friendNotices=[],onEvent,onFriend,activityError,onRetry}){
 const unread=chats.filter(c=>Number(c.unread_count)>0);
 const ready=chats.filter(c=>needsDrawing(c)||needsVote(c));
 const timeline=events.filter(n=>!(n.kind==='invite'&&invites.some(i=>i.circle_id===n.circle_id))&&!((n.kind==='message'&&!n.read_at)&&unread.some(c=>c.circle_id===n.circle_id)));
 const legacyFriends=friendNotices.filter(f=>!events.some(n=>n.kind==='friend'&&n.actor_id===f.friend_id));
 const categories={chats:unread.length+timeline.filter(n=>activityTab(n.kind)==='chats'&&!n.read_at).length,doodles:ready.length+timeline.filter(n=>activityTab(n.kind)==='doodles'&&!n.read_at&&!(['prompt','vote'].includes(n.kind)&&ready.some(c=>c.circle_id===n.circle_id))).length,updates:invites.length+legacyFriends.length+timeline.filter(n=>activityTab(n.kind)==='updates'&&!n.read_at).length};
 const tabs=[['chats','Chats'],['doodles','Doodles'],['updates','Updates']];
 const [tab,setTab]=useState(()=>invites.length?'updates':categories.doodles?'doodles':categories.chats?'chats':'updates');
 const selectedEvents=timeline.filter(n=>activityTab(n.kind)===tab&&!(tab==='doodles'&&['prompt','vote'].includes(n.kind)&&ready.some(c=>c.circle_id===n.circle_id)));
 const count=(tab==='chats'?unread.length:tab==='doodles'?ready.length:invites.length+legacyFriends.length)+selectedEvents.length;
 const emptyCopy={chats:['No unread chats','New messages will show up here.'],doodles:['No doodles waiting','Check back for new prompts and votes.'],updates:['No updates yet','Invites, new friends and comments show up here.']};
 return <div className="screen supplemental-screen activity-screen"><div className="room-head"><button className="back-btn" aria-label="Back" onClick={onBack}><ChevronRight className="nav-back-chevron" size={24}/></button><h1>Activity</h1>{(unread.length>0||events.some(n=>!n.read_at)||legacyFriends.length>0)&&<button className="activity-mark" onClick={onMark}>Mark all read</button>}</div>
 <div className="activity-tabs" role="group" aria-label="Activity categories">{tabs.map(([id,label])=><button type="button" key={id} aria-pressed={tab===id} onClick={()=>setTab(id)}>{label}{categories[id]>0&&<span>{categories[id]>99?'99+':categories[id]}</span>}</button>)}</div>
 {tab==='updates'&&invites.length>0&&<><small className="activity-label">INVITES</small>{invites.map(i=><div className="activity-row unread" key={i.circle_id}><Avatar profile={{display_name:i.inviter_name}}/><div><strong>{i.inviter_name} invited you</strong><p>{i.name}{i.sample?' · Sample':''}</p><div className="invite-actions"><button disabled={busy} className="decline" onClick={()=>onRespond(i,false)}>Decline</button><button disabled={busy} className="accept" onClick={()=>onRespond(i,true)}>Accept</button></div></div></div>)}</>}
 {tab==='chats'&&unread.length>0&&<><small className="activity-label">UNREAD CHATS</small>{unread.map(c=><button className="activity-row unread" key={c.circle_id} onClick={()=>onOpen(c)}><Avatar profile={{display_name:chatTitle(c)}}/><div><strong>{chatTitle(c)}{sampleTag(c)}</strong><p>{c.last_body||'New activity'} · {clock(c.last_at)}</p></div><i/></button>)}</>}
 {tab==='doodles'&&ready.length>0&&<><small className="activity-label">YOUR TURNS</small>{ready.map(c=><button className="activity-row" key={c.circle_id} onClick={()=>onOpen(c)}><span className="activity-symbol">{needsVote(c)?<Heart size={20}/>:<Pencil size={20}/>}</span><div><strong>{needsVote(c)?'Time to vote':'Time to draw'}</strong><p>{chatTitle(c)}{sampleTag(c)}</p></div><ChevronRight size={17}/></button>)}</>}
 {tab==='updates'&&legacyFriends.length>0&&<><small className="activity-label">NEW FRIENDS</small>{legacyFriends.map(f=><button type="button" className="activity-row unread" key={f.friend_id} onClick={()=>onFriend(f)}><Avatar profile={{display_name:f.display_name}}/><div><strong>{f.display_name} added you</strong><p>Start a chat</p></div><i/></button>)}</>}
 {selectedEvents.length>0&&<>{selectedEvents.map(n=>{const label=notificationLabel(n,chats,friends,invites);const Icon=n.kind==='friend'?UserRoundPlus:n.kind==='message'||n.kind==='comment'?MessageCircle:n.kind==='reveal'?Images:n.kind==='reaction'||n.kind==='vote'?Heart:Pencil;return <button type="button" key={n.id} className={'activity-row '+(!n.read_at?'unread':'')} onClick={()=>onEvent(n)}><span className="activity-symbol"><Icon size={20}/></span><div><strong>{label.title}</strong><p>{label.subtitle} · {clock(n.created_at)}</p></div>{!n.read_at&&<i/>}</button>})}</>}
 {activityError&&<button className="sheet-link" onClick={onRetry}>Could not sync activity. Try again.</button>}
 {!count&&!activityError&&(loaded?<section className="activity-empty"><div className="activity-empty-illustration" aria-hidden="true"><svg viewBox="0 0 180 150" fill="none" stroke="#2843AA" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"><path d="M37 99q-9-15 1-27l9-10V47q0-24 23-30q26-7 39 15q5 8 5 17v13l10 12q8 11 1 25z" fill="#EEF1FA"/><path d="M70 101q1 14 12 14t13-14M79 15v-5M60 42q4-12 15-15"/><path d="M129 24l3 9 10 3-10 3-3 10-3-10-10-3 10-3z" fill="#FFD9CA"/><path d="M24 37v15m-7-7h14M139 82v12m-6-6h12M21 112l9 5M145 116l8-6"/><path d="M55 132q30 6 59 0" strokeDasharray="1 7"/></svg></div><h2>{emptyCopy[tab][0]}</h2><p>{emptyCopy[tab][1]}</p><Btn secondary onClick={onChats}>Go to chats</Btn></section>:<Waiting message="Checking for updates…"/>)}</div>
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
 if(theme?.scene==='underwater')return composeUnderwater(submissions);
 return new Promise(async(resolve,reject)=>{
  try{
   const available=submissions;
   if(!available.length||available.some(x=>!x.url))throw new Error('One or more drawings could not load. Refresh and try again.');
   const canvas=document.createElement('canvas');const c=canvas.getContext('2d');
   canvas.width=1080;canvas.height=1350;c.fillStyle='#f4f0ea';c.fillRect(0,0,1080,1350);
   c.fillStyle='#1d1e20';c.font='bold 24px Arial';c.fillText('DOODL CONNECT / MADE TOGETHER',62,78);
   c.font='bold 50px Arial';c.fillText(theme.label,62,151);c.fillStyle='#d96f5e';c.fillRect(62,180,956,4);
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
function RoundExperience({board,group,theme,me,members,people,blocked,scores,votes,busy,onVote,onBack,onShare,onExport,onRefresh,onReport,initialTab='round'}){
 const round=board.round,phase=board.phase,title=challengeTitle(round.theme_index),key=revealKey(me,round.id);
 const [chosen,setChosen]=useState(''),[sending,setSending]=useState(false),[sent,setSent]=useState(false),[zoom,setZoom]=useState(null);
 const lock=useRef(false);
 const seen=()=>{try{return appStorage.getItem(key)==='1'}catch{return false}};
 const [requested,setRequested]=useState(false),[minDone,setMinDone]=useState(false),[art,setArt]=useState(''),[failed,setFailed]=useState(false),[retry,setRetry]=useState(0),[results,setResults]=useState(true),[resultsTab,setResultsTab]=useState(initialTab),[topPreview,setTopPreview]=useState(null);
 const submissions=board.submissions.filter(s=>!blocked.includes(s.user_id));
 const eligible=eligibleDrawings(board.submissions,me,blocked);
 const artistName=s=>people[s.user_id]?.display_name||'Artist';
 const artists=submissions.map(s=>({id:s.user_id,profile:people[s.user_id]}));
 const artistNames=artists.map(p=>p.id===me?'you':p.profile?.display_name||'Artist');
 const nameList=artistNames.length>1?artistNames.slice(0,-1).join(', ')+' & '+artistNames.at(-1):artistNames[0]||'';
 const total=group.player_count,progress=votingProgress(board.voteCount,total);
 const compositionKey=submissions.map(s=>s.id+':'+s.prompt_index+':'+Boolean(s.url)).join('|');
 useEffect(()=>{if(phase==='revealed')setZoom(null)},[phase]);
 useEffect(()=>{if(!requested||phase!=='revealed')return;let alive=true,url='';setArt('');setFailed(false);
  composeArtwork(theme,members,submissions).then(blob=>{if(alive){url=URL.createObjectURL(blob);setArt(url)}}).catch(()=>{if(alive)setFailed(true)});
  return()=>{alive=false;if(url)URL.revokeObjectURL(url)};
 },[requested,phase,compositionKey,retry]);
 useEffect(()=>{if(!requested||minDone)return;const timer=setTimeout(()=>setMinDone(true),1400);return()=>clearTimeout(timer)},[requested,minDone]);
 useEffect(()=>{if(phase==='revealed'&&art&&minDone){try{appStorage.setItem(key,'1')}catch{}}},[phase,art,minDone,key]);
 const confirm=async()=>{const item=eligible.find(s=>s.id===chosen);if(!item||!item.url||lock.current||board.myVote||sent)return;lock.current=true;setSending(true);try{if(await onVote(item))setSent(true)}finally{setSending(false);lock.current=false}};
 const avatarRow=(size=38)=> <div className="round-avatars" aria-label="Contributors">{artists.map(p=><Avatar key={p.id} profile={p.profile} size={size}/>)}</div>;
 const nav=(label,back=onBack,backLabel='Back to chat')=> <header className="round-flow-nav"><button type="button" className="back-btn" aria-label={backLabel} onClick={back}><ArrowLeft size={23}/></button><h1>{label}</h1></header>;
 if(phase==='voting'){
  if(board.myVote||sent)return <section className="screen round-flow round-blue vote-waiting">{nav(group.name)}<div className="round-wait-body"><span className="round-vote-check"><Check size={51} strokeWidth={2.8}/></span><h2>Vote sent!</h2>{avatarRow(46)}{progress!==null?<><div className="round-progress" role="progressbar" aria-valuenow={progress} aria-valuemax={total} aria-label="Votes received"><span style={{width:(progress/total*100)+'%'}}/></div><p>{progress} of {total} votes in</p></>:<p>Waiting for votes</p>}<p className="round-wait-note">{round.theme_index===UNDERWATER_INDEX?'The reveal starts when everyone has voted.':'The reveal starts when voting closes.'}</p></div><footer className="round-flow-footer"><Btn secondary onClick={onBack}>Back to chat</Btn></footer></section>;
  return <section className="screen round-flow vote-compare">{nav(title)}<div className="vote-intro"><h2>Vote for a doodle</h2><p>You get one vote. Your own doodle isn’t shown.</p></div>
   {eligible.length?<div className="vote-choices" role="group" aria-label="Choose a doodle">{eligible.map((s,i)=><div key={s.id} className={'vote-choice '+(chosen===s.id?'is-selected':'')}><button type="button" className="vote-choice-select" disabled={sending||!s.url} aria-pressed={chosen===s.id} aria-label={artistName(s)+'’s doodle'} onClick={()=>setChosen(s.id)}><div className="vote-choice-art">{s.url?<img src={s.url} alt={artistName(s)+'’s doodle'}/>:<ImageIcon size={28}/>}</div><div className="vote-choice-label"><strong>{artistName(s)}</strong><span className="vote-choice-dot">{chosen===s.id&&<Check size={17} strokeWidth={3}/>}</span></div><small>{theme.prompt?.[s.prompt_index]||'Drawing'}</small></button>{s.url&&<button type="button" className="vote-zoom" aria-label={'Enlarge '+artistName(s)+'’s doodle'} onClick={()=>setZoom(s)}><Eye size={16}/></button>}</div>)}</div>:<p className="helper-note">No drawings to vote for yet.</p>}
   <aside className="vote-next"><strong>Up next: the reveal</strong><p>{round.theme_index===UNDERWATER_INDEX?'See the finished doodle when everyone has voted.':'See the finished doodle when voting closes.'}</p></aside>
   <footer className="round-flow-footer"><Btn disabled={sending||!eligible.some(s=>s.id===chosen&&s.url)} onClick={confirm}>{sending?'Sending…':'Confirm vote'}</Btn></footer>
   {zoom&&<Modal title={artistName(zoom)+'’s doodle'} onClose={()=>setZoom(null)}><div className="detail-art"><img src={zoom.url} alt="Drawing preview"/></div><Btn onClick={()=>{setChosen(zoom.id);setZoom(null)}}>Select doodle</Btn><button type="button" className="sheet-link" onClick={()=>{setZoom(null);onReport(zoom.id)}}><Flag size={16}/> Report drawing</button></Modal>}
  </section>;
 }
 if(phase!=='revealed')return null;
 if(results){
  const rows=resultRows(board.submissions,scores,votes,blocked);
  const ranked=rankRows(rows,resultsTab==='round'?'votes':'points');
  const tops=topDoodles(board.submissions,votes,blocked);
  const approved=board.submissions.filter(s=>board.consents?.some(c=>c.user_id===s.user_id&&c.approved)).length,ownConsent=board.consents?.some(c=>c.user_id===me&&c.approved);
  const displayName=id=>id===me?'You':people[id]?.display_name||'Artist';
  const promptName=s=>theme.prompt?.[s.prompt_index??board.parts.find(p=>p.user_id===s.user_id)?.prompt_index]||'Doodle';
  const openReveal=()=>{setResults(false);setRequested(true);if(seen()||reducedMotion())setMinDone(true)};
  return <section className="screen round-flow round-results-screen round-scoreboard">{nav('Results')}
   <div className="results-tabs" role="group" aria-label="Results view"><button type="button" aria-pressed={resultsTab==='round'} onClick={()=>setResultsTab('round')}>This round</button><button type="button" aria-pressed={resultsTab==='leaderboard'} onClick={()=>setResultsTab('leaderboard')}>Leaderboard</button></div>
   {resultsTab==='round'?<>
    {tops.length>0?<section className="top-doodle-card"><h2>{tops.length===1?'Top doodle':'Joint top doodles'}</h2><div className={'top-doodles '+(tops.length>1?'multiple':'')}>{tops.map(s=><button type="button" className="top-doodle-item" key={s.id} onClick={()=>setTopPreview(s)} disabled={!s.url}><span className="top-doodle-image">{s.url?<img src={s.url} alt={displayName(s.user_id)+' — '+promptName(s)}/>:<ImageIcon size={28}/>}</span><strong>{displayName(s.user_id)} · {promptName(s)}</strong>{tops.length>1&&<small>{s.voteCount} {s.voteCount===1?'vote':'votes'}</small>}</button>)}</div></section>:<p className="round-no-top">No top doodle this round.</p>}
    <Btn secondary className="results-stitched-btn" onClick={openReveal}>View stitched image</Btn>
    <h2 className="score-list-heading">Points earned this round</h2>
    <p className="scoreboard-note round-points-note">10 points per vote.</p>
   </>:<><h2 className="score-list-heading">Total points</h2><p className="scoreboard-note">Points from completed rounds in this chat.</p></>}
   <div className="score-list" aria-label={resultsTab==='round'?'Round points':'Room leaderboard'}>{ranked.map(r=><div className={'score-player-row '+(r.rank===1?'first ':'')+(r.userId===me?'self':'')} key={r.userId}><span className="score-rank">{r.rank??'—'}</span><Avatar profile={people[r.userId]} size={42}/><div className="score-player-info"><div className="score-player-name"><strong>{displayName(r.userId)}</strong>{resultsTab==='round'&&<span className="score-total-pill">{r.points==null?'— total':r.points+' total'}</span>}</div>{resultsTab==='round'&&<small>{r.votes} {r.votes===1?'vote':'votes'}</small>}</div><strong className="score-earned">{resultsTab==='round'?'+'+r.earned:r.points==null?'—':r.points+' pts'}</strong></div>)}</div>
   {resultsTab!=='round'&&<footer className="round-flow-footer scoreboard-footer"><Btn secondary onClick={openReveal}>View stitched image</Btn></footer>}
   {topPreview&&<Modal title={displayName(topPreview.user_id)+' · '+promptName(topPreview)} onClose={()=>setTopPreview(null)}><div className="detail-art"><img src={topPreview.url} alt="Top doodle"/></div>{topPreview.user_id!==me&&<button type="button" className="sheet-link" onClick={()=>{setTopPreview(null);onReport(topPreview.id)}}><Flag size={16}/> Report drawing</button>}</Modal>}
  </section>;
 }
 if(!art||!minDone)return <section className="screen round-flow round-blue reveal-mixing">{nav(group.name,()=>setResults(true),'Back to results')}<div className="reveal-heading"><h2>Putting it<br/>together…</h2></div>{failed?<div className="round-mix-error" role="alert"><p>Couldn’t load the doodle.</p><Btn secondary onClick={()=>{onRefresh();setRetry(v=>v+1)}}>Try again</Btn></div>:<div className="reveal-coffee"><StirLoader label="Putting it together"/></div>}{avatarRow()}</section>;
 const approved=board.submissions.filter(s=>board.consents?.some(c=>c.user_id===s.user_id&&c.approved)).length,ownConsent=board.consents?.some(c=>c.user_id===me&&c.approved);
 return <section className="screen round-flow round-blue reveal-complete">{nav(group.name,()=>setResults(true),'Back to results')}<div className="reveal-heading"><h2>Look what<br/>we made!</h2></div><figure className="reveal-artwork"><img src={art} alt={'Combined '+title+' artwork'}/><figcaption>{title}</figcaption></figure>{avatarRow()}<p className="reveal-byline">By {nameList}</p><footer className="round-flow-footer"><section className="reveal-sharing"><h3>Share your doodle</h3><p>Everyone who drew must agree before sharing.</p><p>{approved} of {board.submissions.length} agreed</p>{contributed(board,me)&&<Btn disabled={busy||ownConsent} icon={ownConsent?Check:undefined} onClick={onShare}>{ownConsent?'Permission given':'Agree to share'}</Btn>}<Btn secondary disabled={busy||!canShareRound(board)} onClick={onExport}>Save or share</Btn></section><Btn secondary onClick={()=>setResults(true)}>Back to results</Btn><button type="button" className="round-text-button" onClick={onBack}>Back to chat</button></footer></section>;
}
function MemberPicker({circle,members,me,onReport,onBlock,onRemove}){
 const isGroup=circle.kind!=='duo',meAdmin=isGroup&&circle.owner_id===me;
 const ordered=[...members].sort((a,b)=>(b.user_id===circle.owner_id)-(a.user_id===circle.owner_id));
 return <div className="member-list">{ordered.map(member=><div className="member-row" key={member.user_id}>
  <Avatar profile={member.profile} size={42}/><div className="member-identity"><strong>{member.profile.display_name}{member.user_id===me?' (you)':''}{isGroup&&member.user_id===circle.owner_id&&<span className="admin-tag">Admin</span>}</strong><small>{member.user_id===circle.owner_id?(isGroup?'Created this chat':'Host'):'Member'}</small></div>
  {meAdmin&&member.user_id!==me&&<button type="button" className="member-remove" onClick={()=>onRemove(member)} aria-label={'Remove '+member.profile.display_name}><UserMinus size={16}/></button>}
  {member.user_id!==me&&<button className="member-report" onClick={()=>onReport(member.user_id)} aria-label={'Report '+member.profile.display_name}><Flag size={16}/></button>}
 </div>)}</div>;
}
const readPreference=(key,fallback=false)=>{try{return appStorage.getItem('doodl-pref-'+key)===null?fallback:appStorage.getItem('doodl-pref-'+key)==='true'}catch{return fallback}};
const reducedMotion=()=>readPreference('motion')||window.matchMedia('(prefers-reduced-motion: reduce)').matches;
function useDoodlPreferences(demo=false){
 const [motion,setMotion]=useState(()=>demo?false:readPreference('motion')),[large,setLarge]=useState(()=>demo?false:readPreference('large'));
 useEffect(()=>{document.documentElement.classList.toggle('doodl-reduced-motion',motion);document.documentElement.classList.toggle('doodl-large-text',large);if(!demo)try{appStorage.setItem('doodl-pref-motion',String(motion));appStorage.setItem('doodl-pref-large',String(large))}catch{}return()=>{document.documentElement.classList.remove('doodl-reduced-motion','doodl-large-text')}},[motion,large]);
 return {motion,large,setMotion,setLarge};
}
function ProfileStudio({profile,friends=[],points=0,chats=[],code,onSave,onAdd,onChat,onBlock,onReport,onBack}){
 const initial=()=>{try{const v=appStorage.getItem('doodl-avatar-'+profile?.display_name);if(validCharacter(v))return Number(v)}catch{}return avatarIndex(profile?.display_name)};
 const [editing,setEditing]=useState(false),[name,setName]=useState(profile?.display_name||''),[avatar,setAvatar]=useState(initial),[avatarTouched,setAvatarTouched]=useState(false),[saving,setSaving]=useState(false),[manage,setManage]=useState(false),[feedback,setFeedback]=useState('');
 const save=async()=>{if(saving||name.trim().length<2)return;setSaving(true);setFeedback('');try{await onSave(name.trim(),avatar,avatarTouched);setEditing(false)}catch(e){setFeedback(explainError(e))}finally{setSaving(false)}};
 const share=async()=>{try{if(navigator.share)await navigator.share({text:'Add me on Doodl Connect: '+code});else{await navigator.clipboard.writeText(code);setFeedback('Invite code copied.')}}catch(e){if(e.name!=='AbortError')setFeedback('Could not share. Try copying your code.')}};
 const copy=async()=>{try{await navigator.clipboard.writeText(code);setFeedback('Invite code copied.')}catch{setFeedback('Select and copy the code above.')}};
 return <div className="profile-studio"><header className="profile-topline"><button className="back-btn" aria-label="Back" onClick={onBack}><ChevronRight className="nav-back-chevron" size={24}/></button><h1>Profile</h1><span aria-hidden="true"/></header><div className="profile-body"><section className="profile-hero profile-reference-card"><div className="profile-cover"><div className="profile-cover-clouds" aria-hidden="true"/><button type="button" className="profile-edit profile-cover-edit" aria-expanded={editing} onClick={()=>{setName(profile?.display_name||'');setAvatar(initial());setAvatarTouched(false);setEditing(!editing);setFeedback('')}}>{editing?<X size={16}/>:<Pencil size={15}/>} {editing?'Cancel':'Edit'}</button></div><div className="profile-hero-avatar"><Avatar profile={profile} size={106}/></div><div className="profile-identity"><h2>{profile?.display_name||'Artist'}</h2><p>Drawing with friends on Doodl.</p></div>
 <div className="profile-stats">{[[points,'Points'],[friends.length,'Friends'],[chats.length,'Chats']].map(([n,label])=><div key={label}><strong>{n}</strong><small>{label}</small></div>)}</div></section>
 {editing&&<section className="profile-edit-panel"><label className="field-label" htmlFor="edit-name">YOUR DISPLAY NAME OR NICKNAME</label><input id="edit-name" className="field-input" maxLength={32} value={name} onChange={e=>setName(e.target.value)}/><CharacterPicker value={avatar} currentUrl={!avatarTouched?profile?.avatar_url:undefined} onChange={i=>{setAvatar(i);setAvatarTouched(true)}}/><Btn disabled={saving||name.trim().length<2} onClick={save}>{saving?'Saving…':'Save changes'}</Btn></section>}
 
 <section className="profile-invite"><div className="profile-invite-heading"><h2>Invite a friend</h2><LockKeyhole size={16}/></div><div className="profile-invite-code"><div><small>YOUR PRIVATE CODE</small><strong>{code||'Unavailable'}</strong></div><button disabled={!code} onClick={copy} aria-label="Copy invite code"><Copy size={20}/></button><button disabled={!code} onClick={share} aria-label="Share invite code"><Share2 size={20}/></button></div><p>Only share this with people you know.</p></section>
 {feedback&&<p className="profile-feedback" role="status">{feedback}</p>}
 <section className="profile-friends"><div className="profile-section-heading"><h2>My friends</h2><button onClick={onAdd}><Plus size={17}/> Add</button></div>{friends.length?<><div className="profile-friends-list">{friends.map(f=><div key={f.friend_id}><Avatar profile={{display_name:f.display_name}} size={50}/><span>{f.display_name}{f.sample&&<small className="sample-friend-tag">Sample</small>}</span></div>)}</div><Btn secondary onClick={()=>setManage(!manage)}>{manage?'Done':'Manage friends'}</Btn>{manage&&<div className="profile-manage">{friends.map(f=><div key={f.friend_id}><Avatar profile={{display_name:f.display_name}} size={38}/><strong>{f.display_name}{f.sample?' · Sample':''}</strong><button aria-label={'Chat with '+f.display_name} onClick={()=>onChat(f.friend_id)}><MessageCircle size={19}/></button><button aria-label={'Report '+f.display_name} onClick={()=>onReport(f.friend_id)}><Flag size={19}/></button><button aria-label={'Block '+f.display_name} onClick={()=>onBlock(f.friend_id)}><Ban size={19}/></button></div>)}</div>}</>:<div className="profile-friends-empty"><span className="profile-empty-icon"><UsersRound size={25} strokeWidth={1.7}/></span><div><strong>No friends yet</strong><p>Add a friend to start drawing together.</p></div><button type="button" aria-label="Add a friend" onClick={onAdd}><ChevronRight size={20}/></button></div>}</section>
 </div></div>
}
function SettingsStudio({prefs,onBack,pushState,onPush,pushPrefs=DEFAULT_PUSH_PREFS,onPushPref,onReplay,onBlocked,blockedCount=0}){
 const [detail,setDetail]=useState(''),[working,setWorking]=useState(false),[feedback,setFeedback]=useState('');
 const entries={safety:['Privacy & safety','Only share your invite code with people you know. Your profile is not publicly searchable. Don’t share personal details or post hurtful content. Report inappropriate messages or drawings, or block someone in their profile or chat. Everyone who draws must agree before artwork can be shared outside the app. If you feel unsafe, tell a trusted adult.']};
 const item=(Icon,label,action,sub)=> <button className="settings-row" onClick={action}><Icon size={20}/><span><strong>{label}</strong>{sub&&<small>{sub}</small>}</span><ChevronRight size={17}/></button>;
 const toggle=(label,desc,value,change)=><button className="settings-row" role="switch" aria-checked={value} onClick={()=>change(!value)}><span><strong>{label}</strong><small>{desc}</small></span><span className={'settings-switch '+(value?'on':'')} aria-hidden="true"><i/></span></button>;
 if(detail)return <div className="screen settings-studio"><div className="room-head"><button className="back-btn" aria-label="Back to settings" onClick={()=>setDetail('')}><ArrowLeft size={22}/></button><h1>{entries[detail][0]}</h1></div><p className="settings-detail-copy">{entries[detail][1]}</p></div>;
 return <div className="screen settings-studio"><div className="room-head"><button className="back-btn" aria-label="Back" onClick={onBack}><ChevronRight className="nav-back-chevron" size={24}/></button><h1>Settings</h1></div>
 <section><h2>Notifications</h2><div className="settings-group"><button className="settings-row" disabled={working||pushState==='unavailable'||pushState==='blocked'||pushState==='notconfigured'} onClick={async()=>{setWorking(true);setFeedback('');try{await onPush(pushState!=='on')}catch(e){setFeedback(explainError(e))}finally{setWorking(false)}}}><Bell size={20}/><span><strong>Phone notifications</strong><small>{pushState==='notconfigured'?'Phone alerts are not set up yet':pushState==='blocked'?'Blocked in browser settings':pushState==='unavailable'?'On iPhone, open Doodl from your Home Screen':pushState==='on'?'On for this device':'Off for this device'}</small></span><span className={'settings-switch '+(pushState==='on'?'on':'')}><i/></span></button>{pushState==='on'&&[['messages','Messages & invitations','New messages, friends and invitations'],['reminders','Drawing reminders','When your daily prompt is ready'],['drawing_updates','Drawing updates','Voting, artwork and comments'],['quiet_hours','Quiet hours','No phone alerts from 9 PM to 8 AM']].map(([key,title,desc])=><button type="button" className="settings-row" key={key} role="switch" aria-checked={pushPrefs[key]} disabled={working} onClick={async()=>{setWorking(true);setFeedback('');try{await onPushPref(key,!pushPrefs[key])}catch(e){setFeedback(explainError(e))}finally{setWorking(false)}}}><span><strong>{title}</strong><small>{desc}</small></span><span className={'settings-switch '+(pushPrefs[key]?'on':'')}><i/></span></button>)}</div><p className="settings-account-note">Activity in Doodl works even when phone alerts are off.</p>{feedback&&<p role="status">{feedback}</p>}</section>
 <section><h2>Privacy &amp; safety</h2><div className="settings-group">{item(Ban,'Blocked accounts',onBlocked,blockedCount?blockedCount+' blocked':undefined)}{item(Shield,'Privacy & safety',()=>setDetail('safety'))}</div></section>
 <section><h2>Accessibility</h2><div className="settings-group">{toggle('Reduce motion','Less movement during transitions',prefs.motion,prefs.setMotion)}{toggle('Larger text','Make reading more comfortable',prefs.large,prefs.setLarge)}</div></section>
 <section><h2>Help</h2><div className="settings-group">{item(BookOpen,'How to play',onReplay)}</div></section><p className="settings-account-note">Your account is saved on this browser. Clearing browser data may remove your access. Account recovery is not available yet.</p>
 </div>
}
function BlockedStudio({rows,onBack,onUnblock}){const [busy,setBusy]=useState(''),[feedback,setFeedback]=useState('');return <div className="screen settings-studio"><div className="room-head"><button className="back-btn" aria-label="Back to settings" onClick={onBack}><ChevronRight className="nav-back-chevron" size={24}/></button><h1>Blocked accounts</h1></div><p className="screen-subtitle">Blocking helps you control who you interact with.</p>{rows.length?rows.map((r,i)=><div className="blocked-row" key={r.id}><Ban size={20}/><strong>{r.name||'Blocked account '+(i+1)}</strong><button disabled={!!busy} onClick={async()=>{if(!window.confirm('Unblock this account?'))return;setBusy(r.id);setFeedback('');try{await onUnblock(r.id)}catch(e){setFeedback(explainError(e))}finally{setBusy('')}}}>Unblock</button></div>):<div className="empty-small"><Shield size={32}/><h3>No blocked accounts</h3></div>}{feedback&&<p role="alert">{feedback}</p>}</div>}
async function saveCharacter(userId,index){
 if(!validCharacter(index))throw new Error('Choose a valid character.');
 const asset=characterAsset(index),img=new Image();img.src=asset||avatarSheet;await img.decode();
 const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
 const ctx=canvas.getContext('2d');
 if(asset){ctx.fillStyle='#f1ece4';ctx.fillRect(0,0,256,256);ctx.drawImage(img,0,0,256,256)}else{const sw=img.naturalWidth/2.1875,sh=img.naturalHeight/2.302;ctx.drawImage(img,index%2?img.naturalWidth-sw:0,index>=2?img.naturalHeight-sh:0,sw,sh,0,0,256,256)}
 const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('Could not prepare character')),'image/png'));
 await uploadAvatar(userId,new File([blob],'character.png',{type:'image/png'}));
}

function Doodl() {
 const[user,setUser]=useState(undefined),[profile,setProfile]=useState(null);
 const prefs=useDoodlPreferences(),[profileCode,setProfileCode]=useState(''),[pushState,setPushState]=useState('off'),[blockedRows,setBlockedRows]=useState([]),[replaying,setReplaying]=useState(false);
 const [pushPrefs,setPushPrefs]=useState(DEFAULT_PUSH_PREFS);
 const checkPush=async()=>{try{setPushState(await pushStatus(user?.id));setPushPrefs(await getPushPreferences(user?.id))}catch{setPushState('off')}};
 useEffect(()=>{if(!user?.id)return;preparePush();const update=()=>pushPresence(user.id,!document.hidden),hide=()=>pushPresence(user.id,false);update();const t=setInterval(update,20000);document.addEventListener('visibilitychange',update);window.addEventListener('pagehide',hide);return()=>{clearInterval(t);document.removeEventListener('visibilitychange',update);window.removeEventListener('pagehide',hide)}},[user?.id]);
 const changePushPref=async(key,value)=>{const next={...pushPrefs,[key]:value};await setPushPreferences(user.id,next);setPushPrefs(next)};

 const refreshBlocked=async()=>{if(!user?.id)return;const blocks=await listBlocks(user.id);const ids=blocks.map(b=>b.blocked_id);let people=[];try{people=await allProfiles(ids)}catch{}setBlockedRows(ids.map(id=>({id,name:people.find(p=>p.id===id)?.display_name||''})));setBlocked(ids)};
 const setReminder=async(on)=>{try{if(on)await enablePush(user.id,group?.timezone);else await disablePush(user.id)}finally{await checkPush()}};

 const[guestError,setGuestError]=useState('');
 const[splashDone,setSplashDone]=useState(false);
 const[tutorialDone,setTutorialDone]=useState(false);
 useEffect(()=>{if(!PLAYTEST_DEVICE||!user?.id||window.parent===window)return;window.parent.postMessage({type:'DOODL_PLAYTEST_READY',slot:PLAYTEST_DEVICE,userId:user.id,name:profile?.display_name||''},window.location.origin)},[user?.id,profile?.display_name]);
 const finishTutorial=()=>{setTutorialDone(true);setNotifyDone(true);setReplaying(false);setScreen('menu')};
 useEffect(()=>{const url=new URL(window.location.href);if(url.searchParams.has('demo')||url.searchParams.has('tutorial')){url.searchParams.delete('demo');url.searchParams.delete('tutorial');window.history.replaceState(window.history.state,'',url.pathname+url.search+url.hash)}},[]);
 const[notifyDone,setNotifyDone]=useState(tutorialDone),[notifyBusy,setNotifyBusy]=useState(false);
 useEffect(()=>{const t=setTimeout(()=>setSplashDone(true),2000);return()=>clearTimeout(t)},[]);
 const[groups,setGroups]=useState([]),[groupId,setGroupId]=useState('');
 const[screen,setScreen]=useState('menu'),[modal,setModal]=useState('');
 const scrollRegion=useRef(null),[leaderboardReturn,setLeaderboardReturn]=useState('home'),[friendReturn,setFriendReturn]=useState('home'),[newChatReturn,setNewChatReturn]=useState('home'),[galleryReturn,setGalleryReturn]=useState('menu'),[activityReturn,setActivityReturn]=useState('home');
 useLayoutEffect(()=>{if(scrollRegion.current)scrollRegion.current.scrollTop=0},[screen]);
 useEffect(()=>{if(!user?.id)return;if(screen==='profile'){myFriendCode().then(setProfileCode).catch(()=>setProfileCode(''));loadFriends();}if(screen==='settings'||screen==='blocked'){checkPush();refreshBlocked().catch(handleError)}if(screen==='gallery'){refreshBlocked().catch(handleError)}},[screen,user?.id]);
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
 const refreshQueues=useRef(null);if(!refreshQueues.current)refreshQueues.current=createRefreshQueue();
 const activeAccount=useRef(user?.id);activeAccount.current=user?.id;
 const namePrompted=useRef(false);
 const[friendNotices,setFriendNotices]=useState([]),[friends,setFriends]=useState([]),[chatWith,setChatWith]=useState('');
 const loadFriends=useCallback(()=>listFriends().then(setFriends).catch(()=>{}),[]);
 const loadFriendNotices=useCallback(()=>pendingFriendNotices().then(setFriendNotices).catch(()=>{}),[]);
 useEffect(()=>{if(!user?.id)return;loadFriendNotices();loadFriends();return watchFriendships(user.id,()=>{loadFriendNotices();loadFriends()})},[user?.id,loadFriendNotices,loadFriends]);
 // A friend used my code: show the "New friend" screen once onboarding is done, but never interrupt drawing.

 const openNewChat=id=>{if(isSampleId(id)){const sample=chats.find(c=>c.sample&&c.kind==='duo'&&c.other_user_id===id);if(sample){setGroupId(sample.circle_id);setScreen('room')}else alert('This is a sample friend. Add a real friend to create a group.');return}setNewChatReturn(screen==='profile'?'profile':screen==='addfriend'?(friendReturn==='newchat'?newChatReturn:friendReturn):'home');if(friendNotices.some(n=>n.friend_id===id))markFriendNoticeSeen(id).catch(()=>{});setChatWith(id||'');setFriendNotices(l=>l.filter(n=>n.friend_id!==id));setScreen('newchat')};
 const dismissFriendNotice=async()=>{const n=friendNotices[0];if(n){try{await markFriendNoticeSeen(n.friend_id)}catch{}}setFriendNotices(l=>l.slice(1));setScreen('home')};
 const[duoRows,setDuoRows]=useState([]),[removeTarget,setRemoveTarget]=useState(null),[commentLikes,setCommentLikes]=useState({}),[reacts,setReacts]=useState([]),[morePicker,setMorePicker]=useState(false),[myPts,setMyPts]=useState(0),[chats,setChats]=useState([]),[invites,setInvites]=useState([]),[chatsLoaded,setChatsLoaded]=useState(false),[respondBusy,setRespondBusy]=useState(false),[status,setStatus]=useState([]);
  const activeDrawingRef=useRef(null);
 const group=groups.find(g=>g.id===groupId)||null;
 const board=loadedBoard?.round?.circle_id===groupId?loadedBoard:null;
 activeGroupRef.current=group?.id||'';
 const mode=gameMode(group?.player_count);
 const isUnderwater=board?.round?.theme_index===UNDERWATER_INDEX;
 const roomReady=Boolean(group&&board&&members.length>=(isUnderwater?group.player_count:Math.min(2,group.player_count)));
 const canQuickStart=Boolean(!isUnderwater&&group&&board&&group.owner_id===user?.id&&roomReady&&members.length===group.player_count&&!board.round.quick_started_at&&!board.submissions.length);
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
  try{const guest=await startGuestSession();initSampleData(guest.id);setUser(guest)}
  catch(e){setGuestError(explainError(e));setUser(null)}
 },[]);
 useEffect(()=>{
  if(!supabase)return;
  const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>{
   if(session?.user){initSampleData(session.user.id);setUser(session.user);setGuestError('')}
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
 const refreshCircles=useCallback(async(fresh=true)=>{
  if(!user)return;
  return refreshQueues.current.run('circles:'+user.id,async()=>{
   const data=await readCircles(user.id);
   if(activeAccount.current!==user.id)return data;
   setGroups(data);setGroupId(previousId=>data.some(g=>g.id===previousId)?previousId:(data[0]?.id||''));
   return data;
  },fresh);
 },[user?.id]);
 const loadChats=useCallback(async(fresh=true)=>{
   if(!user?.id)return;
   return refreshQueues.current.run('chats:'+user.id,async()=>{
    try{const [c,i,pts]=await Promise.all([listChats(),listChatInvites(),myPoints().catch(()=>0)]);
     if(activeAccount.current!==user.id)return;setChats(c);setInvites(i);setMyPts(pts);setChatsLoaded(true);await refreshCircles(false)}
    catch(e){if(activeAccount.current===user.id){setChatsLoaded(true);handleError(e)}}
   },fresh===true);
  },[user?.id,refreshCircles]);
  useEffect(()=>{
   if(!user?.id)return;
   loadChats(false);
   let timer;const stop=watchChatInvites(user.id,()=>{clearTimeout(timer);timer=setTimeout(()=>loadChats(false),250)});
   return()=>{clearTimeout(timer);stop()};
  },[user?.id,loadChats]);
  useEffect(()=>{if(screen==='home'&&user?.id)loadChats(false)},[screen,user?.id,loadChats]);
  const activity=useActivity({userId:user?.id,screen,groupId,ready:tutorialDone&&!replaying,modal,refresh:async()=>{await Promise.all([loadChats(false),loadFriends(),loadFriendNotices()])}});
  const unreadEvents=activity.events.filter(n=>!n.read_at);
  const unreadChats=chats.filter(c=>Number(c.unread_count)>0);
  const activeUnread=unreadEvents.filter(n=>n.kind!=='invite'&&!(n.kind==='message'&&unreadChats.some(c=>c.circle_id===n.circle_id))&&!(n.kind==='friend'&&friendNotices.some(f=>f.friend_id===n.actor_id)));
  const activityCount=invites.length+unreadChats.length+friendNotices.length+activeUnread.length;
  const receiptRef=useRef(new Map());
  const readChatEvents=useCallback(async()=>{if(!group||!board||screen!=='room'||document.hidden||loading)return;
   const last=chat.filter(m=>m.circle_id===group.id).at(-1);if(!last?.id)return;
   const key=user.id+':'+group.id;if(receiptRef.current.get(key)===last.id)return;
   receiptRef.current.set(key,last.id);
   try{if(group.sample)await markChatRead(group.id);else check(await supabase.rpc('mark_doodl_chat_seen',{p_circle_id:group.id,p_message_id:last.id}));
    await Promise.all([loadChats(),activity.reload()]);
   }catch{if(receiptRef.current.get(key)===last.id)receiptRef.current.delete(key)}
  },[user?.id,group?.id,board?.round?.id,screen,loading,chat,loadChats,activity.reload]);
  useEffect(()=>{if(screen==='room'&&board&&chat.length&&!document.hidden)readChatEvents();const resume=()=>{if(!document.hidden&&screen==='room'&&board&&chat.length)readChatEvents()};document.addEventListener('visibilitychange',resume);return()=>document.removeEventListener('visibilitychange',resume)},[readChatEvents]);
  const openActivityEvent=async n=>{activity.dismiss();await activity.mark([n.id]);if(n.kind==='friend'&&n.actor_id){await markFriendNoticeSeen(n.actor_id).catch(()=>{});await loadFriendNotices();openNewChat(n.actor_id);return}if(n.kind==='invite'){setActivityReturn(screen==='menu'?'menu':'home');switchTab('activity');return}if(n.circle_id&&chats.some(c=>c.circle_id===n.circle_id)){setGroupId(n.circle_id);switchTab('room');return}setActivityReturn(screen==='menu'?'menu':'home');switchTab('activity')};
  const [pendingActivityLink,setPendingActivityLink]=useState(()=>new URLSearchParams(location.search).get('activity')||'');
  useEffect(()=>{if(PLAYTEST_DEVICE||!('serviceWorker' in navigator))return;const receive=e=>{if(e.data?.type==='DOODL_ACTIVITY'&&typeof e.data.id==='string'){setPendingActivityLink(e.data.id);activity.reload()}};navigator.serviceWorker.addEventListener('message',receive);return()=>navigator.serviceWorker.removeEventListener('message',receive)},[activity.reload]);
  useEffect(()=>{if(!pendingActivityLink||!user?.id||!profile||!chatsLoaded||!activity.loaded)return;const match=activity.events.find(n=>n.id===pendingActivityLink);if(!match)return;
   setPendingActivityLink('');const url=new URL(location.href);url.searchParams.delete('activity');window.history.replaceState(window.history.state,'',url.pathname+url.search+url.hash);setTutorialDone(true);setNotifyDone(true);setReplaying(false);openActivityEvent(match);
  },[pendingActivityLink,user?.id,profile,chatsLoaded,activity.loaded,activity.events]);
  const markAllActivity=async()=>{try{await Promise.all([activity.mark(unreadEvents.filter(n=>n.kind!=='invite').map(n=>n.id)),...unreadChats.map(c=>markChatRead(c.circle_id)),...friendNotices.map(n=>markFriendNoticeSeen(n.friend_id))]);await Promise.all([loadChats(),loadFriendNotices()])}catch(e){handleError(e)}};
  const refreshProfile=useCallback(async()=>{
  if(!user)return;
  setProfileLoading(true);
  try{const p=await readProfile(user.id);let avatar_url='';
   if(p.avatar_path)avatar_url=await signedAvatarUrl(p.avatar_path).catch(()=>'')
   setProfile({...p,avatar_url});setDisplayName(isGuestName(p.display_name)?'':p.display_name)
  }finally{setProfileLoading(false)}
 },[user?.id]);

 useEffect(()=>{if(!user){setGroups([]);setProfile(null);setBoard(null);return}
  Promise.all([refreshProfile(),refreshCircles(false)]).catch(handleError);
 },[user?.id,refreshProfile,refreshCircles]);
 const refreshGroup=useCallback(async(silent=false,fresh=true)=>{
  if(!group||!user)return;
  const requested=group.id;
  return refreshQueues.current.run('room:'+user.id+':'+requested,async()=>{
  if(activeGroupRef.current!==requested||activeAccount.current!==user.id)return;
  if(!silent)setLoading(true);
  try{
   const [m,b,msg,rank,blocks]=await Promise.all([getMembers(requested),loadRound(requested,user.id),listMessages(requested),group.player_count>=3?leaderboard(requested):Promise.resolve([]),listBlocks(user.id)]);
   let msg2=msg;if(b.phase==='revealed'&&group.player_count>=3&&!msg.some(x=>x.kind==='system'&&x.round_id===b.round.id)){try{await postVotesIn(requested);msg2=await listMessages(requested)}catch{}}
   const [past,votes,stat]=await Promise.all([listRoundHistory(requested,b.round.day),b.phase==='revealed'&&group.player_count>=3?listRoundVotes(b.round.id):Promise.resolve([]),chatRoundStatus(b.round.id).catch(()=>[])]);
   if(activeGroupRef.current!==requested||activeAccount.current!==user.id)return;
   setMembers(m);setBoard(b);setChat(msg2);setScores(rank);setBlocked(blocks.map(x=>x.blocked_id));setRoundVotes(votes);setStatus(stat);setHistory(old=>old.length>24&&old[0]?.id===past[0]?.id?old:past);setHistoryMore(old=>past.length===24&&(history.length<=24||old));
  }catch(e){if(activeGroupRef.current===requested)handleError(e)}
  finally{if(activeGroupRef.current===requested&&activeAccount.current===user.id)setLoading(false)}
  },fresh);
 },[group?.id,group?.player_count,user?.id,history.length>24]);
 useEffect(()=>{setBoard(null);setMembers([]);setChat([]);setScores([]);setPrevious(null);setHistory([]);setHistoryMore(false);setRoundVotes([]);activeDrawingRef.current=null;setSelectedDrawing(null);setComments([]);setMessage('');setComment('')},[groupId]);
 useEffect(()=>{const el=chatScroll.current;if(screen==='room'&&el&&!el.querySelector('.pinned-challenge.is-expanded'))el.scrollTop=el.scrollHeight;},[chat.length,screen,group?.id,board?.round?.id]);
 const needsRoom=roomNeedsRefresh(screen);
 useEffect(()=>{if(group&&needsRoom)refreshGroup(false,false)},[group?.id,refreshGroup,needsRoom]);
 useEffect(()=>{
  if(!group||!needsRoom)return;
  let timer;const update=()=>{clearTimeout(timer);if(!document.hidden)timer=setTimeout(()=>refreshGroup(true,false),250)};
  const stop=watchCircle(group.id,update,board?.round?.id);
  const interval=setInterval(update,20000);
  document.addEventListener('visibilitychange',update);
  return()=>{stop();clearInterval(interval);clearTimeout(timer);document.removeEventListener('visibilitychange',update)};
 },[group?.id,refreshGroup,board?.round?.id,needsRoom]);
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
   try{const joined=await respondChatInvite(invite.circle_id,accept);await loadChats();if(joined){setGroupId(invite.sample?joined:invite.circle_id);setScreen('room')}else alert(accept?'That invite is no longer available.':'Invite declined.')}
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
  if(mode!=='trio'||phase!=='voting'||board.myVote||!item||item.user_id===user.id||blocked.includes(item.user_id))return false;
  try{await castVote(board.round.id,item.id);await refreshGroup(true);return true}
  catch(e){handleError(e);return false}
 };
 const send=async e=>{
  e.preventDefault();if(!message.trim()||sending||!group)return;
  const body=message.trim(),id=group.id;setSending(true);
  try{await sendMessage(id,user.id,body);if(activeGroupRef.current===id){setMessage('');const fresh=await listMessages(id);if(activeGroupRef.current===id)setChat(fresh);}}
  catch(e){handleError(e)}finally{setSending(false)}
 };
 const canViewDrawing=item=>canOpenDrawing(item,{me:user?.id,phase,underwater:isUnderwater,blocked});
 const currentDrawing=board?.submissions.find(s=>s.id===selectedDrawing?.id);
 const accessibleDrawing=canViewDrawing(currentDrawing)?currentDrawing:null;
 const loadSocial=async(item)=>{
   if(!canViewDrawing(item))return;
   const id=group?.id;
   try{const [rows,rx,likes]=await Promise.all([listComments(item.id),listReactions(item.id).catch(()=>[]),listCommentLikes(item.id).catch(()=>[])]);
    if(activeGroupRef.current===id&&activeDrawingRef.current===item.id){setComments(rows);setReacts(rx);setCommentLikes(Object.fromEntries(likes.map(l=>[l.comment_id,{count:Number(l.count),mine:!!l.mine}])))}}catch(e){handleError(e)}
  };
  const viewDoodle=userId=>{
   const item=board?.submissions.find(s=>s.user_id===userId);if(!canViewDrawing(item))return;
   activeDrawingRef.current=item.id;setSelectedDrawing(item);setComments([]);setReacts([]);setCommentLikes({});setComment('');setMorePicker(false);setScreen('doodle');
   loadSocial(item);
  };
  const openDrawing=item=>viewDoodle(item.user_id);
  const likeComment=async cid=>{if(!accessibleDrawing)return;try{await toggleCommentLike(cid);await loadSocial(accessibleDrawing)}catch(e){handleError(e)}};
 const react=async emoji=>{
   if(!accessibleDrawing)return;
   try{await toggleReaction(accessibleDrawing.id,emoji);setMorePicker(false);await loadSocial(accessibleDrawing)}
   catch(e){handleError(e)}
  };
  useEffect(()=>{
   if(screen!=='doodle'||!accessibleDrawing)return;
   const t=setInterval(()=>loadSocial(accessibleDrawing),8000);return()=>clearInterval(t);
  },[screen,accessibleDrawing?.id,phase,group?.id]);
 useEffect(()=>{if(screen==='doodle'&&board&&!accessibleDrawing){activeDrawingRef.current=null;setSelectedDrawing(null);setComments([]);setReacts([]);setCommentLikes({});setComment('');setMorePicker(false);setScreen('room')}},[screen,board,accessibleDrawing?.id]);
 const sendComment=async e=>{
  e.preventDefault();if(!comment.trim()||!accessibleDrawing)return;
  try{const id=accessibleDrawing.id;await postComment(id,user.id,comment.trim());if(activeDrawingRef.current===id){setComment('');const rows=await listComments(id);if(activeDrawingRef.current===id)setComments(rows)}}
  catch(e){handleError(e)}
 };
 const shareCode=async()=>{
  if(!group)return;
  const invite=new URL(window.location.href);
  invite.pathname='/';invite.hash='';invite.searchParams.delete('device');invite.searchParams.delete('playtest');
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
 const previewCombined=async(round)=>{if(composing||!round?.submissions?.length)return;setComposing(true);try{const [blob]=await Promise.all([composeArtwork(THEMES[round.theme_index],members,round.submissions.filter(s=>!blocked.includes(s.user_id))),minimumLoaderTime(1200)]);setCombinedArt(URL.createObjectURL(blob));setModal('combined')}catch(e){handleError(e)}finally{setComposing(false)}};
 const setSharing=async(round)=>{
  const accepted=round.consents?.some(c=>c.user_id===user.id&&c.approved);
  if(accepted)return;
  try{await approveSharing(round.id,user.id,true);if(previous?.id===round.id)setPrevious(await getRoundDetails(round.id));await refreshGroup(true);alert('You approved group sharing.')}
  catch(e){handleError(e)}
 };
 const saveProfile=async()=>{if(displayName.trim().length<2)return alert('Please enter at least two characters.');
  try{setBusy(true);await updateProfile(user.id,{display_name:displayName.trim()});appSessionStorage.setItem('doodl-name-prompt-'+user.id,'1');await refreshProfile();setModal(m=>m==='name'?'':m);}
  catch(e){handleError(e)}finally{setBusy(false)}
 };
 const changeAvatar=async e=>{const file=e.target.files?.[0];if(!file)return;setAvatarBusy(true);
  try{await uploadAvatar(user.id,file);await refreshProfile();alert('Profile photo updated.')}
  catch(e){handleError(e)}finally{setAvatarBusy(false)}
 };
 const submitReport=async()=>{
  if(!reportTarget||reportReason.trim().length<4)return alert('Explain why you are reporting this.');
  try{const category=modal==='report-art'?'drawing':modal==='report-message'?'message':modal==='report-comment'?'comment':'profile';await reportContent(user.id,reportTarget,category,reportReason);setModal('');setReportReason('');alert(isSampleId(reportTarget)?'Sample report completed locally.':'Report submitted.')}
  catch(e){handleError(e)}
 };
 const block=async userId=>{
  if(!window.confirm('Block this person? You will no longer see their messages.'))return;
  try{await blockUser(user.id,userId);setBlocked(old=>[...old,userId]);await refreshGroup(true);setModal('');alert('Person blocked.')}
  catch(e){handleError(e)}
 };
 const confirmRemove=async()=>{const t=removeTarget;if(!t||!group)return;setBusy(true);try{await removeMember(group.id,t.user_id);setRemoveTarget(null);await refreshGroup(true)}catch(e){handleError(e)}finally{setBusy(false)}};
 const exitCircle=async()=>{
  if(!window.confirm(group?.owner_id===user.id?'Delete this chat and its artwork for everyone?':'Leave this chat? Your permission to share its artwork will be withdrawn.'))return;
  try{await leaveCircle(group.id,group.owner_id===user.id);setModal('');setScreen('home');await loadChats();alert(group.owner_id===user.id?'Chat deleted.':'You left the chat.')}
  catch(e){handleError(e)}
 };
 if(!splashDone)return <AppLoad/>;
 if(!backendConfigured)return <SetupRequired/>;
 if(user===undefined)return <Waiting message="Opening your studio…"/>;
 if(!user)return <GuestUnavailable error={guestError} onRetry={bootGuest}/>;
 if(!tutorialDone||replaying){if(!profile)return <Waiting message="Preparing your notebook…"/>;return <NotebookTutorial key={user.id} profile={profile} onFinish={finishTutorial} onSave={async(name,index,changed)=>{const rename=name!==profile.display_name;if(rename)await updateProfile(user.id,{display_name:name});if(changed||!profile.avatar_path){await saveCharacter(user.id,index);try{appStorage.setItem('doodl-avatar-'+name,String(index))}catch{}}else if(rename){try{const previous=appStorage.getItem('doodl-avatar-'+profile.display_name);if(previous!==null)appStorage.setItem('doodl-avatar-'+name,previous)}catch{}}if(rename||changed||!profile.avatar_path)await refreshProfile()}}/>;}
 if(screen==='prompt'&&group&&roomReady&&mine&&!mySubmission&&board?.phase==='drawing')return <main className="live-app"><EditorialPrompt theme={theme} prompt={prompt} onBack={()=>switchTab('room')} onStart={()=>switchTab('draw')}/></main>;
 if(screen==='draw'&&group&&roomReady&&mine&&!mySubmission&&board?.phase==='drawing')return <><Canvas key={board.round.id+user.id} roundId={board.round.id} userId={user.id} prompt={prompt} theme={theme} existing={mySubmission} session={board.session} onStartSession={startSession} onPauseSession={()=>pauseDrawingSession(board.round.id)} onResumeSession={()=>resumeDrawingSession(board.round.id)} onClose={()=>{switchTab('room');refreshGroup(true)}} onSubmit={onSubmit} onMessage={alert}/>{toast&&<div className="global-notice">{toast}</div>}</>;
 return <div className="live-app">
  
  <main ref={scrollRegion} className="live-scroll" data-screen={screen}>
   {screen==='menu'&&<IllustratedMenu points={myPts} onNavigate={navigateMenu} profile={profile} chats={chats} loaded={chatsLoaded} invites={invites} activityCount={activityCount} onActivity={()=>{setActivityReturn('menu');switchTab('activity')}} onLeaderboard={()=>{setLeaderboardReturn('menu');loadFriends();switchTab('friendsrank')}}/>}
   {['home'].includes(screen)&&(!chatsLoaded||(!chats.length&&!invites.length))&&<div className="menu-back-wrap"><button className="back-btn" aria-label="Back to main menu" onClick={()=>switchTab('menu')}><ArrowLeft size={22}/></button></div>}
   {error&&<div className="inline-error" role="alert"><span>{error}</span><button onClick={()=>setError('')} aria-label="Dismiss error"><X size={17}/></button></div>}
   {screen==='newchat'&&<NewChat key={chatWith} friends={friends.filter(f=>!f.sample)} startWith={chatWith} onBack={()=>switchTab(newChatReturn)} onAddFriend={()=>{setFriendReturn('newchat');switchTab('addfriend')}} busy={busy} onStart={startChat}/>}
   {screen==='friendjoined'&&friendNotices[0]&&<FriendJoined friend={friendNotices[0]} onBack={dismissFriendNotice} onChat={f=>openNewChat(f.id)}/>}
   {screen==='addfriend'&&<AddFriend onBack={()=>switchTab(friendReturn)} onAdded={loadFriends} onChat={f=>openNewChat(f.id)} onNotice={alert}/>}
   {screen==='home'&&(!chatsLoaded?<Waiting message="Opening your chats…"/>:(!chats.length&&!invites.length)?<div className="screen home-screen"><NewPlayerHome activityCount={activityCount} onActivity={()=>{setActivityReturn('home');switchTab('activity')}} onRanks={()=>{setLeaderboardReturn('home');switchTab('friendsrank')}} onNewChat={()=>openNewChat('')} onJoin={()=>{setFriendReturn('home');switchTab('addfriend')}} onNotice={alert}/></div>:<div className="screen home-screen"><ChatsHome activityCount={activityCount} onActivity={()=>{setActivityReturn('home');switchTab('activity')}} onRanks={()=>{setLeaderboardReturn('home');loadFriends();switchTab('friendsrank')}} me={user.id} displayName={profile?.display_name} onBack={()=>switchTab('menu')} points={myPts} pointsByFriend={friendPts} chats={chats} groups={groups} invites={invites} respondBusy={respondBusy} onOpen={c=>{setGroupId(c.circle_id);setScreen('room')}} onNewChat={()=>openNewChat('')} onNotice={alert} onRespond={respondInvite}/></div>)}
  {screen==='room'&&group&&(()=>{
   const other=members.find(m=>m.user_id!==user.id),title=group.kind==='duo'?(other?.profile?.display_name||group.name):group.name;
   const stateOf=id=>status.find(s=>s.user_id===id)?.state||'not_started';
   const label={done:'Done',drawing:'Drawing',not_started:'Not started'};
   const waitingFriends=members.length<2||(isUnderwater&&members.length<group.player_count);
   return <div className="screen room-screen compact-chat-room">
   <div className="room-head"><button type="button" className="back-btn" aria-label="Back to chats" onClick={()=>switchTab('home')}><ArrowLeft size={24}/></button>{group.kind==='duo'&&other&&<Avatar profile={other.profile} size={40}/>}<h1>{title}</h1>{group.kind==='duo'&&other&&friendPts[other.user_id]!=null&&<em className="pts-outline">{friendPts[other.user_id]} pts</em>}{group.sample&&<span className="sample-tag">Sample</span>}<button type="button" className="ring-btn room-more" aria-label="Chat options" onClick={()=>setModal('members')}><Ellipsis size={20}/></button></div>
   <div className="room-pills"><button type="button" onClick={()=>{if(group.kind==='duo'){setDuoRows([]);duoLeaderboard(group.id).then(setDuoRows).catch(handleError);setScreen('duoboard')}else switchTab('grouprank')}}><Trophy size={16}/>Leaderboard</button><button type="button" onClick={()=>{setGalleryFromMenu(false);switchTab('gallery')}}><Images size={16}/>Gallery</button><button type="button" onClick={()=>{switchTab('month')}}><CalendarDays size={16}/>Calendar</button></div>
   <section className="room-chat">
    <div className="room-conversation-scroll" ref={chatScroll}>
   <PinnedChallenge key={group.id+':'+(board?.round?.id||'pending')} index={board?.round?.theme_index??(group.playtest_underwater?UNDERWATER_INDEX:undefined)} summary={challengeStatus({waiting:waitingFriends,loading:loading&&!board,available:!!board,phase,submitted:!!mySubmission,voted:!!board?.myVote,done:board?.submissions.length||0,total:group.player_count})}>
   {waitingFriends?<div className="room-card"><h2>Waiting for friends</h2><p>{group.kind==='duo'?'Your friend has not accepted yet.':'Your friends have not accepted yet.'} {isUnderwater?'The round starts when everyone joins.':'Today’s doodle starts as soon as someone joins.'}</p></div>:
   loading&&!board?<Waiting message="Loading today’s doodle…"/>:!board?<div className="room-card"><h2>Couldn’t load today’s doodle</h2><Btn secondary icon={RotateCw} onClick={()=>refreshGroup()}>Retry</Btn></div>:<>
   <div className="room-card">
    <small>Your part to draw</small><h2>{prompt.label}</h2>{phase==='drawing'&&prompt.description&&<p className="pinned-prompt-description">{prompt.description}</p>}
    <div className="room-chips">{phase==='drawing'?<><span>10 min · pause any time</span><span>{board.round.quick_started_at?'Quick round':'Open until 7 PM'}</span></>:phase==='voting'?<><span>All doodles submitted</span><span>Voting closes at 7 AM</span></>:phase==='revealed'?(group.kind==='duo'?<><span>All doodles submitted</span><span>+10 pts each</span></>:<span>Results are in</span>):<span>Opens at 7 AM</span>}</div>
    <small className="room-space">Everyone’s drawing space · tap to view</small>
    <div className="room-tiles">{members.map(m=>{const sub=board.submissions.find(s=>s.user_id===m.user_id),st=sub?'done':stateOf(m.user_id),canView=canViewDrawing(sub);return <div key={m.user_id}>
     <button type="button" className={'room-tile'+(st==='not_started'?' empty':'')} disabled={!canView} onClick={canView?()=>viewDoodle(m.user_id):undefined} aria-label={(m.user_id===user.id?'Your':m.profile.display_name+'’s')+' drawing space'+(!canView?' · '+(st==='done'?'Locked':label[st]):'')}>{canView?<img src={sub.url} alt=""/>:st==='done'?<LockKeyhole size={20}/>:st==='drawing'?<Pencil size={20}/>:null}</button>
     <strong>{m.user_id===user.id?'You':m.profile.display_name}</strong><small>{label[st]}</small></div>})}</div>
    {phase==='drawing'?(drawingExpired&&!mySubmission?<p className="room-note">Drawing time ended. Your next prompt opens with the next round.</p>:<Btn className="room-action" onClick={()=>switchTab(board.session?'draw':'prompt')} disabled={!roomReady||!mine||Boolean(mySubmission)}>{mySubmission?'Doodle submitted':board.session?'Continue doodling':'Start doodling'}</Btn>):
     phase==='voting'||phase==='revealed'?<Btn className="room-action" onClick={()=>{setGalleryFromMenu(false);switchTab('galleryround')}}>{phase==='voting'?(board.myVote?'Voting progress':'Vote now'):group.kind==='duo'?'See the doodles':'See results'}</Btn>:null}
   </div>
   
   </>}
   </PinnedChallenge>
    <div className="messages-scroll">{chat.length===0?<p className="room-note">No messages yet. Say hi!</p>:chat.map(m=>m.kind==='system'&&m.body.startsWith('Votes are in!')?<div className="message votes-in" key={m.id}><span className="votes-in-avatar" aria-hidden="true">D</span><div className="votes-in-card"><small>Doodl Connect</small><div className="votes-in-body"><strong>Votes are in!</strong><p>{m.body.split('\n')[1]}</p><Btn onClick={()=>{setGalleryFromMenu(false);switchTab('galleryround')}}>See results</Btn></div></div></div>:m.kind==='system'?<div className="message system" key={m.id}><p><b>Doodl Connect</b>{m.body}</p></div>:<div className={'message '+(m.user_id===user.id?'mine':'')} key={m.id}>{m.user_id!==user.id&&<Avatar profile={people[m.user_id]} size={28}/>}<div>{m.user_id!==user.id&&<span className="message-name">{people[m.user_id]?.display_name||'Unknown sender'}</span>}<p>{m.body}</p><div className="message-meta"><time>{new Date(m.created_at).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'})}</time>{m.user_id!==user.id&&<button type="button" aria-label="Report message" onClick={()=>{setReportTarget(m.id);setReportReason('');setModal('report-message')}}><Flag size={14}/></button>}</div></div></div>)}<div ref={chatEnd}/></div>
    </div>
    <form className="message-compose" onSubmit={send}><input value={message} onChange={e=>setMessage(e.target.value)} maxLength={800} placeholder={'Message '+title+'…'} aria-label="Message"/><button type="submit" aria-label="Send message" disabled={!message.trim()||sending}><Send size={19}/></button></form>
   </section>
  </div>})()}
  {screen==='month'&&group&&<ChatMonth key={group.id} group={group} today={(()=>{const d=groupDate(group.timezone,now);return d.year+'-'+d.month+'-'+d.day})()} blocked={blocked} onBack={()=>switchTab('room')}/>}
  {screen==='activity'&&<ActivityScreen chats={chats} invites={invites} loaded={chatsLoaded&&activity.loaded} events={activity.events} friends={friends} friendNotices={friendNotices} activityError={activity.error} onRetry={()=>activity.reload(true)} onEvent={openActivityEvent} onFriend={async f=>{await markFriendNoticeSeen(f.friend_id).catch(()=>{});await loadFriendNotices();openNewChat(f.friend_id)}} onChats={()=>switchTab('home')} busy={respondBusy} onBack={()=>switchTab(activityReturn)} onOpen={c=>{setGroupId(c.circle_id);switchTab('room')}} onRespond={async(i,accept)=>{await respondInvite(i,accept);await activity.mark(activity.events.filter(n=>n.kind==='invite'&&n.circle_id===i.circle_id).map(n=>n.id))}} onMark={markAllActivity}/>}
  {screen==='friendsrank'&&<FriendsLeaderboard friends={friends} me={user.id} profile={profile} points={myPts} onBack={()=>switchTab(leaderboardReturn)}/>}
  {screen==='grouprank'&&group&&!(board&&mode==='trio'&&phase==='revealed')&&<FriendsLeaderboard title="Leaderboard" description={group.name+' · Points earned in this chat'} friends={members.filter(m=>m.user_id!==user.id).map(m=>({friend_id:m.user_id,display_name:m.profile?.display_name||'Artist',points:scores.find(s=>s.user_id===m.user_id)?.points||0}))} me={user.id} profile={profile} points={scores.find(s=>s.user_id===user.id)?.points||0} onBack={()=>switchTab('room')}/>}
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
   const sub=accessibleDrawing;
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
     <div className="doodle-title"><h1>{ownerName} doodle{pts!=null&&<em className="pts-outline">{pts} pts</em>}</h1><small>Theme: {challengeTitle(board.round.theme_index)}<br/>Part: {part} · Done</small></div>
     </div>
    <div className="doodle-strip">{ordered.map(m=>{const s=board.submissions.find(x=>x.user_id===m.user_id),canView=canViewDrawing(s);return <button type="button" key={m.user_id} className={'doodle-thumb'+(m.user_id===sub.user_id?' selected':'')} disabled={!canView} onClick={canView?()=>viewDoodle(m.user_id):undefined} aria-label={(m.user_id===user.id?'Your':m.profile.display_name+'’s')+' doodle'+(!canView?(s?' · Locked':' · Not submitted'):'')}>
     <span>{canView?<img src={s.url} alt=""/>:s?<LockKeyhole size={20}/>:<Pencil size={20}/>}</span><small>{m.user_id===user.id?'You':m.profile.display_name}</small></button>})}</div>
    <div className="doodle-art">{sub.url?<img src={sub.url} alt={ownerName+' doodle'}/>:<ImageIcon size={38}/>}</div>
    {!social?<p className="room-note">Reactions and comments open once everyone has finished.</p>:<>
    <div className="reaction-row">{quick.map(e=><button type="button" key={e} className={'reaction-pill'+(isMine(e)?' mine':'')} disabled={mineDoodle} onClick={()=>react(e)} aria-pressed={isMine(e)}>{e} {countOf(e)}</button>)}
     {!mineDoodle&&<button type="button" className="reaction-add" aria-label="More reactions" onClick={()=>setMorePicker(v=>!v)}><Plus size={18}/></button>}
     {!mineDoodle&&<button type="button" className="reaction-flag" aria-label="Report doodle" onClick={()=>{setReportTarget(sub.id);setReportReason('');setModal('report-art')}}><Flag size={16}/></button>}</div>
    {morePicker&&<div className="reaction-picker">{REACTIONS.map(e=><button type="button" key={e} className={isMine(e)?'mine':''} onClick={()=>react(e)}>{e}</button>)}</div>}
    <h2 className="doodle-comments-heading">Comments</h2><div className="doodle-comments">{visibleComments.length===0?<p className="room-note">No comments yet.</p>:visibleComments.map(c=>{const lk=commentLikes[c.id];return <div className="doodle-comment" key={c.id}><span className="chat-avatar" aria-hidden="true"><IllustratedAvatar name={people[c.user_id]?.display_name}/></span><div className="doodle-comment-body"><strong>{c.user_id===user.id?'You':people[c.user_id]?.display_name||'Artist'}</strong><p>{c.body}</p></div><div className="doodle-comment-actions"><button type="button" className={'comment-like'+(lk?.mine?' liked':'')} aria-pressed={!!lk?.mine} aria-label={lk?.mine?'Unlike comment':'Like comment'} onClick={()=>likeComment(c.id)}><Heart size={16} fill={lk?.mine?'currentColor':'none'}/>{lk?.count>0&&<span>{lk.count}</span>}</button>{c.user_id!==user.id&&<button type="button" aria-label="Report comment" onClick={()=>{setReportTarget(c.id);setReportReason('');setModal('report-comment')}}><Flag size={16}/></button>}</div></div>})}</div>
    <form className="message-compose doodle-compose" onSubmit={sendComment}><input value={comment} onChange={e=>setComment(e.target.value)} maxLength={350} placeholder="Add a comment on this doodle…" aria-label="Comment"/><button type="submit" disabled={!comment.trim()}>Send</button></form></>}
   </div>})()}
  {screen==='gallery'&&<GalleryMasonry key={galleryFromMenu?'all':groupId} chats={galleryFromMenu?chats:chats.filter(c=>c.circle_id===groupId)} groups={groups} blocked={blocked} me={user.id} hasChat={chats.length>0} onBack={()=>switchTab(galleryFromMenu?galleryReturn:'room')} onCreate={()=>{setFriendReturn('home');switchTab(chats.length?'home':'addfriend')}} onChat={c=>{setGroupId(c.circle_id);setGalleryFromMenu(false);switchTab('room')}}/>}
 {(screen==='galleryround'||screen==='grouprank'&&phase==='revealed')&&group&&board&&mode==='trio'&&['voting','revealed'].includes(phase)&&<RoundExperience initialTab={screen==='grouprank'?'leaderboard':'round'} key={screen+':'+user.id+':'+board.round.id} board={board} group={group} theme={theme} me={user.id} members={members} people={people} blocked={blocked} scores={scores} votes={roundVotes} busy={busy} onVote={vote} onBack={()=>switchTab('room')} onShare={()=>setSharing({...board.round,consents:board.consents})} onExport={()=>exportArt({...board.round,submissions:board.submissions,consents:board.consents})} onRefresh={()=>refreshGroup(true)} onReport={id=>{setReportTarget(id);setReportReason('');setModal('report-art')}}/>}
 {screen==='galleryround'&&!(group&&board&&mode==='trio'&&['voting','revealed'].includes(phase))&&<div className="screen gallery-screen">
  <div className="room-head"><button type="button" className="back-btn" aria-label="Back" onClick={()=>switchTab('gallery')}><ArrowLeft size={24}/></button><h1>Round details</h1></div>
 {!group?<EmptyGallery hasChat={chats.length>0} onCreate={()=>{setFriendReturn('home');switchTab(chats.length?'home':'addfriend')}}/>:loading?<Waiting message="Loading your gallery…"/>:!board?<div className="load-retry"><strong>Couldn't load the gallery.</strong><p>Try refreshing your room.</p><Btn secondary icon={RotateCw} onClick={()=>refreshGroup()}>Retry</Btn></div>:<>
  <div className="gallery-period"><ThemeCover index={board.round.theme_index} className="gallery-cover"/><div><span className="phase-tag"><span/>{phase==='drawing'?'Drawing':phase==='voting'?'Voting':phase==='revealed'?'Revealed':'Upcoming'}</span><h3>{(theme.label)}</h3><p>{phase==='drawing'?'Your friends’ artwork stays hidden for now.':board.submissions.length+' drawing'+(board.submissions.length===1?'':'s')}</p></div></div>
  {isUnderwater&&phase==='revealed'&&<section style={{margin:'16px 0'}}><h2>Our underwater world</h2><p className="helper-note">Made together, one doodle at a time.</p><OceanArtwork interactive submissions={board.submissions.filter(s=>!blocked.includes(s.user_id))}/></section>}
  {phase==='drawing'&&<p className="helper-note"><LockKeyhole size={16}/> Only your drawing is visible until voting opens.</p>}
  {board.submissions.length===0?<EmptyGallery hasChat ready={phase==='drawing'&&roomReady&&!!mine&&!drawingExpired} waiting={phase==='drawing'&&(!roomReady||!mine||drawingExpired)} past={phase==='revealed'} onCreate={()=>switchTab(phase==='drawing'&&roomReady&&mine&&!drawingExpired?'prompt':'home')}/>:
   <div className={'drawing-grid '+(phase==='revealed'?'revealed-grid':'')}>{board.submissions.map(s=><article className="drawing-card" key={s.id}>
    <button className="drawing-image" disabled={!canViewDrawing(s)} onClick={canViewDrawing(s)?()=>openDrawing(s):undefined}>{canViewDrawing(s)?<img src={s.url} alt={'Drawing by '+(people[s.user_id]?.display_name||'Artist')}/>:<LockKeyhole size={24}/>}</button>
    <div className="drawing-person"><Avatar profile={people[s.user_id]} size={31}/><span>{s.user_id===user.id?'You':people[s.user_id]?.display_name||'Artist'}</span>{phase!=='drawing'&&canViewDrawing(s)&&<button aria-label="View comments" onClick={()=>openDrawing(s)}><MessageCircle size={19}/></button>}</div>
   </article>)}</div>}

  {phase==='revealed'&&board.submissions.length>0&&<section className="gallery-export"><Btn secondary icon={Images} onClick={()=>previewCombined({...board.round,submissions:board.submissions})}>View combined artwork</Btn>
   <h3>{mode==='solo'?'Save your drawing':'Share your artwork'}</h3>
   <p>{mode==='solo'?'Export what you made.':'Everyone who drew must agree before sharing. Once you agree, it can’t be withdrawn.'}</p>
   {mode!=='solo'&&<div className="consent-status"><Shield size={16}/>{board.submissions.filter(s=>board.consents?.some(c=>c.user_id===s.user_id&&c.approved)).length} / {board.submissions.length} artists approved</div>}
   {mode!=='solo'&&contributed(board,user.id)&&<button className="consent-toggle" disabled={board.consents?.some(c=>c.user_id===user.id&&c.approved)} onClick={()=>setSharing({...board.round,consents:board.consents})}>{board.consents?.some(c=>c.user_id===user.id&&c.approved)?<CheckCircle2 size={18}/>:<Shield size={18}/>} {board.consents?.some(c=>c.user_id===user.id&&c.approved)?'Permission given':'Approve sharing'}</button>}
   <Btn icon={Download} onClick={()=>exportArt({...board.round,submissions:board.submissions,consents:board.consents})} disabled={busy||(mode!=='solo'&&!canShareRound(board))}>Save or share</Btn>
  </section>}
  {history.length>0&&<section className="past-round"><h2>Past rounds</h2><div className="history-list">{history.map(r=><button key={r.id} className="history-row" onClick={()=>openHistory(r)} disabled={historyBusy}><ThemeCover index={r.theme_index}/><span><strong>{(THEMES[r.theme_index]?.label||'Earlier artwork')}</strong><small>{new Date(r.day+'T12:00:00').toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})}</small></span><ChevronRight size={18}/></button>)}</div>{historyMore&&<Btn secondary onClick={moreHistory} disabled={historyBusy}>{historyBusy?'Loading…':'Load older rounds'}</Btn>}</section>}
 </>}
 </div>}
 {screen==='profile'&&<ProfileStudio profile={profile} friends={friends} points={myPts} chats={chats} code={profileCode} onBack={()=>switchTab('menu')} onAdd={()=>{setFriendReturn('profile');switchTab('addfriend')}} onChat={openNewChat} onBlock={async id=>{if(!window.confirm('Block this person?'))return;try{await blockUser(user.id,id);await loadFriends();await loadChats();await refreshBlocked();alert('Person blocked.')}catch(e){handleError(e)}}} onReport={id=>{setReportTarget(id);setReportReason('');setModal('report')}} onSave={async(name,index,changed)=>{const key='doodl-avatar-';if(changed||!profile.avatar_path){await saveCharacter(user.id,index);try{appStorage.setItem(key+name,String(index))}catch{}}else if(name!==profile.display_name){try{const previous=appStorage.getItem(key+profile.display_name);if(validCharacter(previous))appStorage.setItem(key+name,previous)}catch{}}await updateProfile(user.id,{display_name:name});await refreshProfile()}}/>}
 {screen==='settings'&&<SettingsStudio prefs={prefs} pushState={pushState} onPush={setReminder} pushPrefs={pushPrefs} onPushPref={changePushPref} onBack={()=>switchTab('menu')} onReplay={()=>setReplaying(true)} onBlocked={()=>switchTab('blocked')} blockedCount={blockedRows.length}/>}
 {screen==='blocked'&&<BlockedStudio rows={blockedRows} onBack={()=>switchTab('settings')} onUnblock={async id=>{await unblockUser(user.id,id);await refreshBlocked();await loadFriends();await loadChats()}}/>}
  </main>
{modal==='create'&&<Modal title="Create a room" subtitle="How do you want to play?" onClose={()=>setModal('')}><div className="field-label">Game mode</div><div className="player-choice" role="group" aria-label="Number of players">{[1,2,3].map(n=><button key={n} type="button" aria-pressed={playerCount===n} className={playerCount===n?'active':''} onClick={()=>setPlayerCount(n)}><strong>{n===1?'Solo':n===2?'Duo':'Trio'}</strong><span>{n===1?'Draw on your own':n===2?'Draw with a friend':'Draw together and vote'}</span>{playerCount===n&&<Check size={17}/>}</button>)}</div><label className="field-label" htmlFor="circle">Room name</label><input id="circle" className="field-input" maxLength={48} value={newCircle} onChange={e=>setNewCircle(e.target.value)} placeholder={playerCount===1?'My studio':playerCount===2?'Drawing duo':'Drawing trio'}/><p className="sheet-help">{playerCount===1?'A private space just for you.':'You count as one player. Invite '+(playerCount-1)+' '+(playerCount===2?'friend':'friends')+' with your code.'}</p><Btn icon={ArrowRight} disabled={busy||(newCircle.trim().length===1)} onClick={create}>{busy?'Creating…':'Create room'}</Btn></Modal>}
  {modal==='created'&&group&&<Modal title="Invite your friends" subtitle="Share a link or room code." onClose={()=>setModal('')}><h3>{group.name}</h3><RoomSlots members={members} count={group.player_count}/><div className="field-label">PRIVATE INVITE CODE</div><div className="created-code" role="status">{formatInvite(group.invite_code)}</div><button className="copy-invite" onClick={copyCode}><Copy size={16}/> Copy code</button><p className="sheet-help">{group.player_count===1?'Start your drawing whenever the round opens.':'Send the code or link to friends. They can join without signing in.'}</p>{group.player_count>1&&<Btn icon={Share2} onClick={shareCode}>Share invite code</Btn>}<Btn secondary onClick={()=>{setModal('');setScreen('home')}}>Open room <ArrowRight size={16}/></Btn></Modal>}
   {modal==='join'&&<Modal title="Join a room" subtitle="Enter the invitation code from your friend." onClose={()=>setModal('')}><label className="field-label" htmlFor="invite">INVITATION CODE</label><input className="field-input invite-code-input" id="invite" value={joinCode} onChange={e=>setJoinCode(normalizeInvite(e.target.value))} maxLength={23} placeholder="ENTER CODE" autoCapitalize="characters"/><Btn icon={ArrowRight} disabled={busy||joinCode.trim().length!==16} onClick={join}>Join room</Btn></Modal>}
  {modal==='switch'&&<Modal title="Your rooms" subtitle="Choose where to draw." onClose={()=>setModal('')}><div className="circle-list">{groups.map(g=><button key={g.id} className={'circle-row '+(g.id===group?.id?'selected':'')} onClick={()=>{setGroupId(g.id);setModal('');setScreen('home')}}><span className="circle-icon"><UsersRound size={22}/></span><span><strong>{g.name}</strong><small>{g.player_count} players</small></span>{g.id===group?.id?<CheckCircle2 size={18}/>:<ChevronRight size={18}/>}</button>)}</div><div className="room-menu-actions"><Btn icon={Plus} onClick={()=>setModal('create')}>Create room</Btn><Btn secondary onClick={()=>setModal('join')}>Join with code</Btn>{group&&<button className="sheet-link" onClick={()=>setModal('members')}>Room details <ChevronRight size={15}/></button>}</div></Modal>}
 {removeTarget&&<Modal title={'Remove '+removeTarget.profile.display_name+'?'} subtitle="They will no longer be able to see this chat." onClose={()=>setRemoveTarget(null)}><div className="remove-confirm"><Btn secondary onClick={()=>setRemoveTarget(null)}>Cancel</Btn><Btn disabled={busy} onClick={confirmRemove}>Remove</Btn></div></Modal>}
 {modal==='members'&&group&&!removeTarget&&<Modal title={group.kind==='duo'?'Chat options':group.name} subtitle={members.length+' of '+group.player_count+' people'} onClose={()=>setModal('')}><div className="list-section-label">CHAT MEMBERS</div><MemberPicker circle={group} members={members} me={user.id} onRemove={setRemoveTarget} onReport={id=>{setReportTarget(id);setModal('report')}}/><button className="danger-link" onClick={exitCircle}><Trash2 size={16}/>{group.owner_id===user.id?'Delete chat':'Leave chat'}</button></Modal>}
 {modal==='drawing'&&accessibleDrawing&&<Modal title={people[selectedDrawing.user_id]?.display_name||'Doodle'} subtitle="Submitted artwork" onClose={()=>setModal('')}>
    <div className="detail-art"><img src={accessibleDrawing.url} alt="Selected friend's drawing"/></div>
    <div className="detail-caption"><Avatar profile={people[selectedDrawing.user_id]} size={35}/><strong>{people[selectedDrawing.user_id]?.display_name||'Artist'}</strong>
     {selectedDrawing.user_id!==user.id&&<button className="flag-icon" onClick={()=>{setReportTarget(selectedDrawing.id);setModal('report-art')}} aria-label="Report drawing"><Flag size={17}/></button>}
    </div>
    {phase!=='drawing'&&<><h3 className="detail-section">Comments</h3>
    <div className="comments-list">{comments.filter(c=>!blocked.includes(c.user_id)).length?comments.filter(c=>!blocked.includes(c.user_id)).map(c=><div className="comment-item" key={c.id}><Avatar profile={people[c.user_id]} size={31}/><div><strong>{people[c.user_id]?.display_name||'Artist'}</strong><p>{c.body}</p>{c.user_id!==user.id&&<button className="comment-report" type="button" aria-label="Report comment" onClick={()=>{setReportTarget(c.id);setReportReason('');setModal('report-comment')}}><Flag size={14}/></button>}</div></div>):<p className="sheet-help">No comments yet.</p>}</div>
    <form className="comment-compose" onSubmit={sendComment}><input value={comment} onChange={e=>setComment(e.target.value)} maxLength={350} placeholder="Leave a comment..." aria-label="Comment"/><button type="submit" disabled={!comment.trim()}><Send size={19}/></button></form>
    {mode==='trio'&&phase==='voting'&&selectedDrawing.user_id!==user.id&&<Btn icon={Heart} onClick={()=>switchTab('galleryround')}>{board.myVote?'Voting progress':'Vote now'}</Btn>}</>}
   </Modal>}
  {modal==='combined'&&combinedArt&&<Modal title="Made together" subtitle="Your combined doodles" onClose={()=>{setModal('');setCombinedArt('')}}><img className="combined-art-preview" src={combinedArt} alt="Combined group artwork"/></Modal>}
 {composing&&<StirLoader label="Combining your doodles"/>}
 {modal==='previous'&&previous&&<Modal title={THEMES[previous.theme_index]?.label||'Previous round'} subtitle="Earlier artwork" onClose={()=>setModal('')}><div className="previous-gallery">{previous.submissions.map(s=><div key={s.id} className="previous-art">{s.url?<img src={s.url} alt="Earlier drawing"/>:<ImageIcon size={24}/>}</div>)}</div><Btn secondary icon={Images} onClick={()=>previewCombined(previous)}>View combined artwork</Btn><p className="sheet-help">Only contributing artists can approve sharing.</p>{mode!=='solo'&&contributed(previous,user.id)&&<button className="consent-toggle" disabled={previous.consents?.some(c=>c.user_id===user.id&&c.approved)} onClick={()=>setSharing(previous)}>{previous.consents?.some(c=>c.user_id===user.id&&c.approved)?'Permission given':'Approve sharing'}</button>}<Btn secondary icon={Share2} onClick={()=>exportArt(previous)} disabled={busy||(mode!=='solo'&&!canShareRound(previous))}>Save or share</Btn></Modal>}
 {modal==='name'&&<Modal title="What should we call you?" subtitle="Your friends will see this name." onClose={()=>{appSessionStorage.setItem('doodl-name-prompt-'+user.id,'1');setModal('')}}><label className="field-label" htmlFor="first-name">YOUR NAME</label><input id="first-name" className="field-input" maxLength={32} value={displayName} onChange={e=>setDisplayName(e.target.value)} placeholder="Your name"/><Btn icon={ArrowRight} disabled={busy||displayName.trim().length<2} onClick={saveProfile}>Continue</Btn><button className="sheet-link" onClick={()=>{appSessionStorage.setItem('doodl-name-prompt-'+user.id,'1');setModal('')}}>Not now</button></Modal>}
 {(['report','report-art','report-message','report-comment'].includes(modal))&&<Modal title="Report content" subtitle="Tell us what happened." onClose={()=>setModal('')}><label className="field-label" htmlFor="reason">WHAT HAPPENED?</label><textarea id="reason" className="field-input" rows={4} maxLength={500} value={reportReason} onChange={e=>setReportReason(e.target.value)} placeholder="Tell us what is wrong…"/><Btn icon={Flag} onClick={submitReport}>Submit report</Btn>{modal==='report'&&<button className="sheet-link" onClick={()=>block(reportTarget)}><Ban size={17}/> Block this person</button>}</Modal>}
  {activity.banner&&<aside className="activity-banner" role="status"><button type="button" className="activity-banner-main" onClick={()=>openActivityEvent(activity.banner)}><span className="activity-symbol"><Bell size={19}/></span><span><strong>{notificationLabel(activity.banner,chats,friends,invites).title}</strong><small>{notificationLabel(activity.banner,chats,friends,invites).subtitle}</small></span><ChevronRight size={17}/></button><button type="button" className="activity-banner-close" aria-label="Dismiss notification" onClick={activity.dismiss}><X size={17}/></button></aside>}
  {toast&&<div className="global-notice" role="status">{toast}</div>}
 </div>;
}
export default Doodl;
