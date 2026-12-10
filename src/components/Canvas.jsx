import {appStorage} from '../lib/playtest.js';
import StirLoader,{minimumLoaderTime} from './StirLoader.jsx';
import React, {useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {createStrokeBuffer,createFramePainter} from '../lib/strokeBuffer.js';
import {ChevronLeft,Check,Clock3,Eraser,Highlighter,Pencil,Pause,Play,RotateCcw,RotateCw,Trash2,X,SlidersHorizontal} from 'lucide-react';
import {titleCase} from '../lib/themeArt.js';
const W=1000,H=1000;
const colors=['#242424','#2843AA','#ffffff','#ec706c','#ecab52','#ece26b','#6bbfa7','#759bd3','#a58bd6'];
const EMPTY=()=>({strokes:[],redo:[],paused:true,size:6,color:colors[0],tool:'pen'});
const remaining=deadline=>deadline?Math.max(0,Math.ceil((new Date(deadline).getTime()-Date.now())/1000)):0;
export default function Canvas({roundId,userId,prompt,theme,existing,session,onStartSession,onPauseSession,onResumeSession,onClose,onSubmit,onMessage,practice=false}) {
 const transparent=!practice&&theme?.scene==='underwater';
 const key='doodl-canvas-'+roundId+'-'+userId;
 const [state,setState]=useState(()=>{
  if(practice)return {...EMPTY(),paused:false,color:'#2843AA'};
  try{const stored=JSON.parse(appStorage.getItem(key));return stored?{...EMPTY(),...stored,paused:true}:EMPTY();}
  catch{return EMPTY();}
 });
 const [sessionInfo,setSessionInfo]=useState(session||null);
 const [ask,setAsk]=useState('');
 const [seconds,setSeconds]=useState(()=>remaining(session?.deadline));
  const [busy,setBusy]=useState(false);
 const [starting,setStarting]=useState(false);
 const [toolPanel,setToolPanel]=useState('');
 const autoStarted=useRef(false);
 const pauseRef=useRef(null);pauseRef.current=()=>{if(sessionInfo)Promise.resolve(onPauseSession?.()).catch(()=>{})};
 const node=useRef(null),bufferRef=useRef(null),painterRef=useRef(null),uploading=useRef(false),autoAttempt=useRef(false),activePointer=useRef(null);
 if(!bufferRef.current)bufferRef.current=createStrokeBuffer(state);
 const buffer=bufferRef.current;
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
  if(!transparent){ctx.fillStyle='#fffdf8';ctx.fillRect(0,0,c.width,c.height)}ctx.save();
  for(const stroke of buffer.visible()){
   if(!stroke.points.length)continue;
   ctx.globalCompositeOperation=transparent&&stroke.tool==='eraser'?'destination-out':'source-over';
    ctx.globalAlpha=stroke.tool==='marker'?.45:1;
   ctx.strokeStyle=stroke.tool==='eraser'?'#fffdf8':stroke.color;
   ctx.lineWidth=stroke.tool==='eraser'?28:stroke.tool==='marker'?stroke.size*3:stroke.size;
   ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();
   ctx.moveTo(stroke.points[0][0],stroke.points[0][1]);
   if(stroke.points.length===1)ctx.lineTo(stroke.points[0][0]+.01,stroke.points[0][1]+.01);
   else {for(let i=1;i<stroke.points.length-1;i++){const p=stroke.points[i],next=stroke.points[i+1];ctx.quadraticCurveTo(p[0],p[1],(p[0]+next[0])/2,(p[1]+next[1])/2)}const last=stroke.points.at(-1);ctx.lineTo(last[0],last[1]);}
   ctx.stroke();
  }ctx.restore();
  if(practice){ctx.save();ctx.strokeStyle='#2843AA';ctx.lineWidth=7;ctx.lineJoin='round';for(const [x,y,w,h,fill] of [[85,650,220,220,'#e7b58e'],[320,490,300,380,'#c8d0d6'],[635,700,245,170,'#f1d9aa']]){ctx.fillStyle=fill;ctx.beginPath();ctx.moveTo(x,870);ctx.lineTo(x,y+30);ctx.lineTo(x+w,y);ctx.lineTo(x+w,870);ctx.closePath();ctx.fill();ctx.stroke();for(let j=y+65;j<820;j+=76)for(let k=x+32;k<x+w-30;k+=78){ctx.fillStyle='#a9d0e3';ctx.fillRect(k,j,35,43);ctx.strokeRect(k,j,35,43)}}ctx.beginPath();ctx.moveTo(30,870);ctx.lineTo(970,870);ctx.stroke();ctx.restore()}
 },[buffer,transparent,practice]);
 const paintRef=useRef(drawAll);paintRef.current=drawAll;
 if(!painterRef.current)painterRef.current=createFramePainter(()=>paintRef.current(),cb=>requestAnimationFrame(cb),id=>cancelAnimationFrame(id));
 const painter=painterRef.current;
 useLayoutEffect(()=>{painter.flush()},[drawAll,painter]);
 const syncHistory=()=>{const history=buffer.snapshot();setState(s=>({...s,...history}));painter.flush()};
 useEffect(()=>{if(practice)return;try{appStorage.setItem(key,JSON.stringify({...state,paused:true}))}catch{}},[state,key]);
 useEffect(()=>{
  const hide=()=>{if(!practice&&document.hidden){setState(s=>({...s,paused:true}));pauseRef.current?.()}};
  document.addEventListener('visibilitychange',hide);window.addEventListener('pagehide',hide);
  return()=>{document.removeEventListener('visibilitychange',hide);window.removeEventListener('pagehide',hide)};
 },[]);
 useEffect(()=>{pauseRef.current?.();return()=>{pauseRef.current?.();painter.cancel()}},[]);
 const point=e=>{
  const rect=node.current.getBoundingClientRect();
  return [Math.max(0,Math.min(W,(e.clientX-rect.left)*W/rect.width)),
          Math.max(0,Math.min(H,(e.clientY-rect.top)*H/rect.height))];
 };
 const down=e=>{
  if((!practice&&(!sessionInfo||state.paused||seconds<=0))||busy||activePointer.current!==null)return;
  setToolPanel('');
  activePointer.current=e.pointerId;
  e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);
  buffer.begin({tool:state.tool,color:state.color,size:state.size,points:[point(e)]});painter.flush();
 };
 const move=e=>{
  if(!buffer.active||activePointer.current!==e.pointerId||(!practice&&remaining(sessionInfo?.deadline)<=0))return;
  e.preventDefault();const events=e.nativeEvent?.getCoalescedEvents?.();for(const ev of events?.length?events:[e])buffer.add(point(ev));
  painter.schedule();
 };
 const finish=e=>{
  if(e&&activePointer.current!==e.pointerId)return;
  if(e?.type==='pointerup'&&buffer.active&&(practice||remaining(sessionInfo?.deadline)>0))buffer.add(point(e));
  activePointer.current=null;
  if(buffer.finish())syncHistory();
 };
 const undo=()=>{if(buffer.active)return;if(buffer.undo())syncHistory()};
 const redo=()=>{if(buffer.active)return;if(buffer.redo())syncHistory()};
 const start=async()=>{
  const minimum=minimumLoaderTime(1000);
  setStarting(true);
  if(sessionInfo){
   setBusy(true);
   try{const deadline=await onResumeSession();setSessionInfo({...sessionInfo,deadline});setSeconds(remaining(deadline));commit({paused:false})}
   catch(err){onMessage(err.message||'Could not resume.')}
   finally{await minimum;setBusy(false);setStarting(false)}
   return}
  setBusy(true);
  try{const next=await onStartSession(10*60);setSessionInfo(next);setSeconds(remaining(next.deadline));commit({paused:false});}
  catch(err){onMessage(err.message||'Could not start drawing.')}
  finally{await minimum;setBusy(false);setStarting(false)}
 };
 useEffect(()=>{if(!practice&&!sessionInfo&&!autoStarted.current){autoStarted.current=true;void start()}},[]);
 const submit=async()=>{
  if(uploading.current)return;
  if(!buffer.snapshot().strokes.length&&!buffer.active)return onMessage('Draw something first.');
  if(!practice&&!sessionInfo)return;
  uploading.current=true;setBusy(true);setUploadError('');finish();painter.flush();commit({paused:true});
  try{
   const blob=await new Promise((resolve,reject)=>node.current.toBlob(b=>b?resolve(b):reject(new Error('Could not export drawing')),'image/png'));
   await onSubmit(blob);
   // Retain editable strokes so returning before deadline does not blank the drawing.
  }catch(err){setUploadError('Upload failed. Your draft is still on this device.');onMessage(err.message||'Upload failed.');setBusy(false);uploading.current=false;}
 };
 const downloadDraft=()=>{painter.flush();node.current?.toBlob(blob=>{if(!blob)return;const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download='doodl-draft.png';link.click();setTimeout(()=>URL.revokeObjectURL(url),2000)},'image/png')};
 useEffect(()=>{if(!practice&&sessionInfo&&seconds<=0&&!autoAttempt.current&&(state.strokes.length||buffer.active)&&!uploading.current){autoAttempt.current=true;void submit()}},[sessionInfo?.deadline,seconds,state.strokes.length]);
 const pauseDrawing=async()=>{if(practice||busy||state.paused||!sessionInfo)return;setBusy(true);try{await onPauseSession();commit({paused:true})}catch(e){onMessage(e.message||'Could not pause drawing.')}finally{setBusy(false)}};
 const ended=Boolean(sessionInfo)&&seconds<=0;
 const time=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
 return <section className={"drawing-app studio-redesign studio-markup "+(practice?"studio-practice":"")}>
 {starting&&<StirLoader/>}
  <header className="draw-head">
   <button type="button" onClick={onClose} className="draw-back" aria-label="Back"><ChevronLeft size={25}/></button>
   <div className="markup-header-center"><span className="studio-header-title">{practice?'Practice':'Drawing'}</span>{!practice&&<span className="markup-timer" role="timer">{sessionInfo?time:'10:00'}</span>}</div>
   <div className="markup-history" aria-label="Drawing history"><button type="button" onClick={undo} disabled={!state.strokes.length} aria-label="Undo"><RotateCcw size={21}/></button><button type="button" onClick={redo} disabled={!state.redo.length} aria-label="Redo"><RotateCw size={21}/></button></div>
  </header>
  <div className="draw-main">
   <div className="draw-prompt-card studio-brief"><div><small>{practice?'A little city':'Theme: '+(theme?.label||'')}</small><h1>{practice?'Finish the sky':'Your part: '+prompt.label}</h1>{practice&&<p>Add a cloud, a sun, or anything you like.</p>}</div>{!practice&&<button type="button" className="studio-pause-control" onClick={state.paused?start:pauseDrawing} disabled={busy||ended} aria-label={state.paused?'Resume drawing':'Pause drawing'}>{state.paused?<Play size={19}/>:<Pause size={19}/>}</button>}</div>
   <div className="draw-stage"><div className="draw-canvas">
    <canvas ref={node} width={W} height={H} onPointerDown={down} onPointerMove={move} onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish} aria-label="Drawing canvas" style={{touchAction:'none',background:transparent?'#fffdf8':undefined}} />
    {!practice&&(!sessionInfo||state.paused||ended)&&<div className="draw-screen-cover">
      <div className="draw-cover-icon">{ended?<Clock3 size={28}/>:state.paused&&sessionInfo?<Pause size={28}/>:<Pencil size={28}/>}</div>
      <h2>{ended?"Time's up":sessionInfo?'Resume doodling':'Ready to draw?'}</h2>
      <p>{ended?(busy?'Saving your drawing…':uploadError||'Your drawing time is over. You can save a local copy.') :sessionInfo?'Your draft is saved. Your timer is paused.':'You have 10 minutes. The clock starts when you tap below.'}</p>
      {!ended&&<button className="cta" onClick={start} disabled={busy}>{busy?'Starting…':sessionInfo?'Keep doodling':'Start doodling'} <Play size={17}/></button>}
      {ended&&!busy&&<><button className="cta" disabled={!state.strokes.length} onClick={downloadDraft}>Save a copy</button><button className="draw-pause" onClick={onClose}>Back to Today</button></>}
     </div>}
   </div></div>
   <div className="markup-bottom">
    <div className="draw-tools markup-dock" role="group" aria-label="Drawing tools">
     {toolPanel&&<div className="markup-options" id="drawing-tool-options" role="group" aria-label={toolPanel==='color'?'Choose a colour':'Brush thickness'}>
      <div className="markup-options-head"><strong>{toolPanel==='color'?'Colour':'Brush thickness'}</strong><button type="button" onClick={()=>setToolPanel('')} aria-label="Close tool options"><X size={18}/></button></div>
      {toolPanel==='color'?<div className="markup-swatches">{colors.map(color=><button type="button" key={color} aria-label={'Use colour '+color} aria-pressed={state.color===color} onClick={()=>{commit({color,tool:state.tool==='eraser'?'pen':state.tool});setToolPanel('')}}><span style={{backgroundColor:color}} className={state.color===color?'selected':''}/></button>)}<label className="markup-custom-color" title="Custom colour"><span>+</span><input type="color" aria-label="Custom colour" value={state.color} onChange={e=>commit({color:e.target.value,tool:state.tool==='eraser'?'pen':state.tool})}/></label></div>:<div className="markup-brush"><div className="markup-brush-preview"><span style={{width:Math.max(3,state.size),height:Math.max(3,state.size),backgroundColor:state.color}}/></div><input type="range" min="2" max="24" value={state.size} onChange={e=>commit({size:Number(e.target.value)})} aria-label="Brush size"/><output>{state.size}px</output></div>}
     </div>}
     <div className="markup-tool-group">
      {[{id:'pen',icon:Pencil,label:'Pen'},{id:'marker',icon:Highlighter,label:'Marker'},{id:'eraser',icon:Eraser,label:'Eraser'}].map(o=><button type="button" key={o.id} aria-pressed={state.tool===o.id} aria-label={o.label} className={state.tool===o.id?'active':''} onClick={()=>{if(state.tool===o.id&&o.id!=='eraser')setToolPanel(p=>p==='size'?'':'size');else{commit({tool:o.id});setToolPanel('')}}}><o.icon size={23}/></button>)}
     </div>
     <span className="markup-divider" aria-hidden="true"/>
     <div className="markup-tool-group">
      <button type="button" className="markup-color-button" aria-label="Choose colour" aria-expanded={toolPanel==='color'} aria-controls={toolPanel==='color'?'drawing-tool-options':undefined} onClick={()=>setToolPanel(p=>p==='color'?'':'color')}><span style={{backgroundColor:state.color}}/></button>
      <button type="button" aria-label="Brush thickness" aria-expanded={toolPanel==='size'} aria-controls={toolPanel==='size'?'drawing-tool-options':undefined} onClick={()=>setToolPanel(p=>p==='size'?'':'size')}><SlidersHorizontal size={22}/></button>
      <button type="button" disabled={!state.strokes.length} aria-label="Clear canvas" onClick={()=>{setToolPanel('');setAsk('clear')}}><Trash2 size={20}/></button>
     </div>
    </div>
   </div>
   {uploadError&&<p className="draw-note" role="alert">{uploadError}</p>}
   <button className="draw-submit" onClick={()=>{if(practice)submit();else setAsk('submit')}} disabled={!state.strokes.length||busy||(!practice&&!sessionInfo)||(ended&&!uploadError)}>{busy?'Finishing…':practice?'Done':'Submit doodle'} <Check size={18}/></button>
  </div>
 {ask&&<div className="draw-confirm-overlay" role="presentation" onClick={()=>setAsk('')}><div className="draw-confirm" role="alertdialog" aria-modal="true" aria-labelledby="draw-confirm-title" onClick={e=>e.stopPropagation()} onKeyDown={e=>{if(e.key==='Escape')setAsk('')}}>
  <h2 id="draw-confirm-title">{ask==='clear'?'Clear your canvas?':'Submit your doodle?'}</h2>
  <p>{ask==='clear'?'This removes everything you have drawn so far. Once you clear it, you can’t get it back.':'You can’t change it after you submit.'}</p>
  <div className="draw-confirm-actions"><button type="button" autoFocus onClick={()=>setAsk('')}>{ask==='clear'?'Keep drawing':'Not yet'}</button><button type="button" className="primary" onClick={()=>{const kind=ask;setAsk('');if(kind==='clear'){activePointer.current=null;buffer.clear();syncHistory()}else submit()}}>{ask==='clear'?'Clear canvas':'Submit doodle'}</button></div>
 </div></div>}
 </section>;
}