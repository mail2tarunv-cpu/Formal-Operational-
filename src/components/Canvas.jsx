import React, {useCallback,useEffect,useRef,useState} from 'react';
import {ArrowLeft,Check,Clock3,Eraser,Highlighter,Pencil,Pause,Play,RotateCcw,RotateCw,Trash2,X} from 'lucide-react';
import {titleCase} from '../lib/themeArt.js';
const W=1000,H=1000;
const colors=['#201d23','#ffffff','#ec706c','#ecab52','#ece26b','#6bbfa7','#759bd3','#a58bd6'];
const EMPTY=()=>({strokes:[],redo:[],paused:true,size:6,color:colors[0],tool:'pen'});
const remaining=deadline=>deadline?Math.max(0,Math.ceil((new Date(deadline).getTime()-Date.now())/1000)):0;
export default function Canvas({roundId,userId,prompt,theme,existing,session,onStartSession,onPauseSession,onResumeSession,onClose,onSubmit,onMessage,practice=false}) {
 const key='doodl-canvas-'+roundId+'-'+userId;
 const [state,setState]=useState(()=>{
  if(practice)return {...EMPTY(),paused:false,color:'#2843AA'};
  try{const stored=JSON.parse(localStorage.getItem(key));return stored?{...EMPTY(),...stored,paused:true}:EMPTY();}
  catch{return EMPTY();}
 });
 const [sessionInfo,setSessionInfo]=useState(session||null);
 const [seconds,setSeconds]=useState(()=>remaining(session?.deadline));
  const [busy,setBusy]=useState(false);
 const [starting,setStarting]=useState(false);
 const autoStarted=useRef(false);
 const pauseRef=useRef(null);pauseRef.current=()=>{if(sessionInfo)Promise.resolve(onPauseSession?.()).catch(()=>{})};
 const node=useRef(null),active=useRef(null),raf=useRef(0),uploading=useRef(false),autoAttempt=useRef(false),activePointer=useRef(null);
 const[uploadError,setUploadError]=useState('');
 const commit=useCallback(patch=>setState(s=>({...s,...patch})),[]);
 useEffect(()=>{if(!practice&&session?.deadline){setSessionInfo(session);setSeconds(remaining(session.deadline));}},[session?.deadline]);
 useEffect(()=>{
  if(practice||!sessionInfo?.deadline||state.paused)return;
  const update=()=>setSeconds(remaining(sessionInfo.deadline));
  update();const id=setInterval(update,500);
  return()=>clearInterval(id);
 },[sessionInfo?.deadline,state.paused]);
 const drawAll=useCallback(()=>{
  const c=node.current;if(!c)return;
  const ctx=c.getContext('2d');ctx.clearRect(0,0,c.width,c.height);
  ctx.fillStyle='#faf8f5';ctx.fillRect(0,0,c.width,c.height);ctx.save();
  for(const stroke of [...state.strokes,...(active.current?[active.current]:[])]){
   if(!stroke.points.length)continue;
   ctx.globalAlpha=stroke.tool==='marker'?.45:1;
   ctx.strokeStyle=stroke.tool==='eraser'?'#faf8f5':stroke.color;
   ctx.lineWidth=stroke.tool==='eraser'?28:stroke.tool==='marker'?stroke.size*3:stroke.size;
   ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();
   ctx.moveTo(stroke.points[0][0],stroke.points[0][1]);
   if(stroke.points.length===1)ctx.lineTo(stroke.points[0][0]+.01,stroke.points[0][1]+.01);
   else {for(let i=1;i<stroke.points.length-1;i++){const p=stroke.points[i],next=stroke.points[i+1];ctx.quadraticCurveTo(p[0],p[1],(p[0]+next[0])/2,(p[1]+next[1])/2)}const last=stroke.points.at(-1);ctx.lineTo(last[0],last[1]);}
   ctx.stroke();
  }ctx.restore();
  if(practice){ctx.save();ctx.strokeStyle='#2843AA';ctx.lineWidth=7;ctx.lineJoin='round';for(const [x,y,w,h,fill] of [[85,650,220,220,'#e7b58e'],[320,490,300,380,'#c8d0d6'],[635,700,245,170,'#f1d9aa']]){ctx.fillStyle=fill;ctx.beginPath();ctx.moveTo(x,870);ctx.lineTo(x,y+30);ctx.lineTo(x+w,y);ctx.lineTo(x+w,870);ctx.closePath();ctx.fill();ctx.stroke();for(let j=y+65;j<820;j+=76)for(let k=x+32;k<x+w-30;k+=78){ctx.fillStyle='#a9d0e3';ctx.fillRect(k,j,35,43);ctx.strokeRect(k,j,35,43)}}ctx.beginPath();ctx.moveTo(30,870);ctx.lineTo(970,870);ctx.stroke();ctx.restore()}
 },[state.strokes]);
 useEffect(()=>{drawAll()},[drawAll]);
 useEffect(()=>{if(practice)return;try{localStorage.setItem(key,JSON.stringify({...state,paused:true}))}catch{}},[state,key]);
 useEffect(()=>{
  const hide=()=>{if(!practice&&document.hidden){setState(s=>({...s,paused:true}));pauseRef.current?.()}};
  document.addEventListener('visibilitychange',hide);window.addEventListener('pagehide',hide);
  return()=>{document.removeEventListener('visibilitychange',hide);window.removeEventListener('pagehide',hide)};
 },[]);
 useEffect(()=>{pauseRef.current?.();return()=>{pauseRef.current?.();if(raf.current)cancelAnimationFrame(raf.current)}},[]);
 const point=e=>{
  const rect=node.current.getBoundingClientRect();
  return [Math.max(0,Math.min(W,(e.clientX-rect.left)*W/rect.width)),
          Math.max(0,Math.min(H,(e.clientY-rect.top)*H/rect.height))];
 };
 const down=e=>{
  if((!practice&&(!sessionInfo||state.paused||seconds<=0))||busy||activePointer.current!==null)return;
  activePointer.current=e.pointerId;
  e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);
  active.current={tool:state.tool,color:state.color,size:state.size,points:[point(e)]};drawAll();
 };
 const move=e=>{
  if(!active.current||activePointer.current!==e.pointerId||(!practice&&remaining(sessionInfo?.deadline)<=0))return;
  e.preventDefault();const events=e.nativeEvent?.getCoalescedEvents?.();for(const ev of events?.length?events:[e])active.current.points.push(point(ev));
  if(raf.current)cancelAnimationFrame(raf.current);
  raf.current=requestAnimationFrame(drawAll);
 };
 const finish=e=>{
  if(e&&activePointer.current!==e.pointerId)return;
  activePointer.current=null;if(!active.current)return;const stroke=active.current;active.current=null;
  setState(s=>({...s,strokes:[...s.strokes,stroke],redo:[]}));
 };
 const undo=()=>setState(s=>s.strokes.length?{...s,strokes:s.strokes.slice(0,-1),redo:[...s.redo,s.strokes.at(-1)]}:s);
 const redo=()=>setState(s=>s.redo.length?{...s,strokes:[...s.strokes,s.redo.at(-1)],redo:s.redo.slice(0,-1)}:s);
 const start=async()=>{
  setStarting(true);
  if(sessionInfo){
   setBusy(true);
   try{const deadline=await onResumeSession();setSessionInfo({...sessionInfo,deadline});setSeconds(remaining(deadline));commit({paused:false})}
   catch(err){onMessage(err.message||'Could not resume.')}
   finally{setBusy(false);setStarting(false)}
   return}
  setBusy(true);
  try{const next=await onStartSession(10*60);setSessionInfo(next);setSeconds(remaining(next.deadline));commit({paused:false});}
  catch(err){onMessage(err.message||'Could not start drawing.')}
  finally{setBusy(false);setStarting(false)}
 };
 useEffect(()=>{if(!practice&&!sessionInfo&&!autoStarted.current){autoStarted.current=true;void start()}},[]);
 const submit=async()=>{
  if(uploading.current)return;
  if(!state.strokes.length&&!active.current)return onMessage('Draw something first.');
  if(!practice&&!sessionInfo)return;
  uploading.current=true;setBusy(true);setUploadError('');drawAll();finish();commit({paused:true});
  try{
   const blob=await new Promise((resolve,reject)=>node.current.toBlob(b=>b?resolve(b):reject(new Error('Could not export drawing')),'image/png'));
   await onSubmit(blob);
   // Retain editable strokes so returning before deadline does not blank the drawing.
  }catch(err){setUploadError('Upload failed. Your draft is still on this device.');onMessage(err.message||'Upload failed.');setBusy(false);uploading.current=false;}
 };
 const downloadDraft=()=>node.current?.toBlob(blob=>{if(!blob)return;const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download='doodl-draft.png';link.click();setTimeout(()=>URL.revokeObjectURL(url),2000)},'image/png');
 useEffect(()=>{if(!practice&&sessionInfo&&seconds<=0&&!autoAttempt.current&&(state.strokes.length||active.current)&&!uploading.current){autoAttempt.current=true;void submit()}},[sessionInfo?.deadline,seconds,state.strokes.length]);
 const ended=Boolean(sessionInfo)&&seconds<=0;
 const time=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
 return <section className="drawing-app">
 {starting&&<div className="stir-loading" role="status" aria-label="Preparing your drawing canvas"><svg viewBox="0 0 300 235" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><g className="stir-arm"><path d="M298 150Q240 80 165 51Q143 41 125 55q-20 18-3 37q12 11 30 3M298 216Q220 136 153 94M130 53q-22-21-9-33q10-10 31 1q20 9 19 29M126 30q17-4 30 13"/><circle cx="142" cy="76" r="13"/><path d="M132 86l-52 37" strokeWidth="5"/></g><path d="M62 112q-39 0-43 42q-3 42 39 48q44 3 48-40q5-44-44-50Z" strokeWidth="5"/><path d="M105 148h20q8 0 8 8t-9 8h-18"/><path className="stir-swirl" d="M57 131q21-5 27 17q4 17-10 29" strokeWidth="4"/></svg><span>Preparing your doodle…</span></div>}
  <header className="draw-head">
   <button onClick={onClose} className="draw-back" aria-label="Exit drawing studio"><ArrowLeft size={21}/></button>
   <span className="draw-head-center" role="timer">{practice?'Practice':sessionInfo?time:'10:00'}</span>
   <span className="draw-head-spacer" aria-hidden="true"/>
  </header>
  <div className="draw-main">
   <div className="draw-prompt-card"><p>Today’s theme: <strong>{titleCase(theme?.name||'')}</strong></p><p>Your part: <strong>{prompt.label}</strong></p></div>
   <div className="draw-stage"><div className="draw-canvas">
    <canvas ref={node} width={W} height={H} onPointerDown={down} onPointerMove={move} onPointerUp={finish} onPointerCancel={finish} aria-label="Drawing canvas" style={{touchAction:'none'}} />
    {!practice&&(!sessionInfo||state.paused||ended)&&<div className="draw-screen-cover">
      <div className="draw-cover-icon">{ended?<Clock3 size={28}/>:state.paused&&sessionInfo?<Pause size={28}/>:<Pencil size={28}/>}</div>
      <h2>{ended?"Time's up":sessionInfo?'Resume doodling':'Ready to draw?'}</h2>
      <p>{ended?(busy?'Saving your drawing…':uploadError||'Your drawing time is over. You can save a local copy.') :sessionInfo?'Your draft is saved. Your timer is paused.':'You have 10 minutes. The clock starts when you tap below.'}</p>
      {!ended&&<button className="cta" onClick={start} disabled={busy}>{busy?'Starting…':sessionInfo?'Keep doodling':'Start doodling'} <Play size={17}/></button>}
      {ended&&!busy&&<><button className="cta" disabled={!state.strokes.length} onClick={downloadDraft}>Save a copy</button><button className="draw-pause" onClick={onClose}>Back to Today</button></>}
     </div>}
   </div></div>
   <div className="draw-tools" aria-label="Drawing tools">
    <div className="tools-top">
     <div className="draw-tool-mode">
      {[{id:'pen',icon:Pencil,label:'Pen'},{id:'marker',icon:Highlighter,label:'Marker'},{id:'eraser',icon:Eraser,label:'Eraser'}].map(o=><button key={o.id} className={state.tool===o.id?'active':''} aria-label={o.label} aria-pressed={state.tool===o.id} onClick={()=>commit({tool:o.id})}><o.icon size={20}/></button>)}
     </div>
     <div className="draw-tool-mode"><button onClick={undo} disabled={!state.strokes.length} aria-label="Undo"><RotateCcw size={20}/></button><button onClick={redo} disabled={!state.redo.length} aria-label="Redo"><RotateCw size={20}/></button><button onClick={()=>{if(window.confirm('Clear your canvas?'))commit({strokes:[],redo:state.strokes.slice().reverse()})}} disabled={!state.strokes.length} aria-label="Clear canvas"><Trash2 size={18}/></button></div>
    </div>
    <div className="draw-colors">{colors.map(color=><button key={color} aria-label={'Use color '+color} aria-pressed={state.color===color} className={state.color===color?'active':''} onClick={()=>commit({color,tool:state.tool==='eraser'?'pen':state.tool})} style={{backgroundColor:color}}/>)}<label className="custom-color" title="Custom color"><span>+</span><input type="color" aria-label="Custom color" value={state.color} onChange={e=>commit({color:e.target.value,tool:state.tool==='eraser'?'pen':state.tool})}/></label></div>
    <div className="size-row"><span>Brush size</span><input type="range" min="2" max="24" value={state.size} onChange={e=>commit({size:Number(e.target.value)})} aria-label="Brush size"/><span>{state.size}px</span></div>
   </div>
   {uploadError&&<p className="draw-note" role="alert">{uploadError}</p>}
   <button className="draw-submit" onClick={()=>{if(practice||window.confirm('Submit your doodle? You can’t change it afterwards.'))submit()}} disabled={!state.strokes.length||busy||(!practice&&!sessionInfo)||(ended&&!uploadError)}>{busy?'Finishing…':practice?'Finish my doodle':'Submit doodle'} <Check size={18}/></button>
  </div>
 </section>;
}