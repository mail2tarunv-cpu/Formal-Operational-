import React,{useEffect,useState} from 'react';
export default function StirLoader({progress=null,label='Preparing your doodle'}){
 const [p,setP]=useState(0);
 useEffect(()=>{const t=performance.now();const id=setInterval(()=>setP(Math.min(94,Math.floor(95*(1-Math.exp(-(performance.now()-t)/950))))),45);return()=>clearInterval(id)},[]);
 const value=progress===null?p:Math.max(0,Math.min(100,Math.round(progress)));
 return <div className="stir-loading stirring-v2" role="status" aria-label={label+' '+value+' percent'}><div className="stir-scene"><svg viewBox="0 0 390 260" fill="none" stroke="#fff" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
 <g strokeWidth="4.5"><path d="M151 115C119 111 106 133 108 164C109 193 129 207 156 206C185 205 198 188 197 160C197 132 180 119 151 115Z"/><path d="M196 151H215Q224 151 224 159Q224 168 215 168H196"/><path className="stir-liquid" d="M146 135Q169 129 175 151Q181 169 164 181"/></g>
 <g className="stir-hand" strokeWidth="3"><path d="M389 153Q334 92 250 55Q225 40 211 59Q195 79 211 94Q225 108 244 98M389 219Q318 149 244 98M220 57Q195 34 210 22Q224 10 246 23Q262 33 262 55M216 33Q233 28 246 45"/><circle cx="232" cy="79" r="13"/><path d="M222 89L169 126" strokeWidth="5"/></g>
 </svg><div className="stir-percent" aria-hidden="true">{value}%</div></div></div>
}
export const minimumLoaderTime=ms=>new Promise(resolve=>setTimeout(resolve,ms));
