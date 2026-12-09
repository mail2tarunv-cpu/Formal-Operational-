import React,{useEffect,useRef,useState} from 'react';
import {RotateCw,Smartphone,ArrowUpRight,Maximize2} from 'lucide-react';
import {PLAYTEST_DEVICES,deviceUrl} from '../lib/playtest.js';
import './PlaytestDesk.css';

export default function PlaytestDesk(){
 const frames=useRef({}),[devices,setDevices]=useState({}),[versions,setVersions]=useState({});
 useEffect(()=>{
  const receive=e=>{
   if(e.origin!==window.location.origin||e.data?.type!=='DOODL_PLAYTEST_READY')return;
   const slot=e.data.slot;
   if(!PLAYTEST_DEVICES.includes(slot)||e.source!==frames.current[slot]?.contentWindow)return;
   if(typeof e.data.userId!=='string')return;
   setDevices(old=>({...old,[slot]:{id:e.data.userId,name:typeof e.data.name==='string'?e.data.name:''}}));
  };
  window.addEventListener('message',receive);return()=>window.removeEventListener('message',receive);
 },[]);
 const ids=PLAYTEST_DEVICES.map(slot=>devices[slot]?.id).filter(Boolean);
 const distinct=ids.length===3&&new Set(ids).size===3;
 const duplicate=new Set(ids).size!==ids.length;
 const reload=slot=>{
  setDevices(old=>{const next={...old};delete next[slot];return next});
  setVersions(old=>({...old,[slot]:(old[slot]||0)+1}));
 };
 return <main className="playtest-desk">
  <header className="pt-header"><div><div className="pt-eyebrow"><Smartphone size={15}/> DOODL / PLAYTEST LAB</div><h1>Three phones. One desk.</h1><p>Real guest accounts, real chats and real votes.</p></div><div className="pt-actions"><a className="pt-link" href="/">Normal app <ArrowUpRight size={15}/></a><button type="button" className="pt-link" onClick={()=>document.fullscreenElement?document.exitFullscreen?.():document.documentElement.requestFullscreen?.().catch(()=>{})}><Maximize2 size={15}/> Full screen</button></div></header>
  <div className="pt-info"><span className={'pt-dot '+(distinct?'ok':duplicate?'bad':'')}/><strong>{distinct?'3 independent guest accounts connected':duplicate?'Duplicate identity detected — reload the affected phone':ids.length+' of 3 guest accounts connected'}</strong><span>Complete onboarding, add each other by friend code, then create a group of three.</span></div>
  <div className="pt-grid">{PLAYTEST_DEVICES.map((slot,i)=><section className="pt-device" key={slot}>
   <div className="pt-device-head"><span className="pt-letter">{i+1}</span><div><strong>Phone {i+1}</strong><small>{devices[slot]?.name|| (devices[slot]?'Guest connected':'Connecting…')}</small></div><button type="button" title="Reload this phone (keeps identity)" aria-label={'Reload phone '+(i+1)} onClick={()=>reload(slot)}><RotateCw size={17}/></button></div>
   <div className="pt-frame"><iframe key={versions[slot]||0} ref={el=>{frames.current[slot]=el}} src={deviceUrl(slot)} title={'Doodl phone '+(i+1)} allow="clipboard-read; clipboard-write"/></div>
  </section>)}</div>
  <footer className="pt-foot">Each phone keeps its own guest session across refreshes. Use the same browser and link to return. Native phone push alerts are disabled here; in-app notifications still work.</footer>
 </main>
}
