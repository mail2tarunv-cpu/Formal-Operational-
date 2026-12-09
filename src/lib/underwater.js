// Fixed playtest scene: original strokes are never redrawn or AI-generated.
export const UNDERWATER_INDEX=12;
export const UNDERWATER_THEME={name:'UNDERWATER',category:'Build a world',scene:'underwater',prompt:['Sea creature','Boat','Submarine','Sea creature'],description:['Invent a creature that lives beneath the ocean. It can be real or completely imaginary. Draw just the creature; we’ll add the ocean.','Design a boat sailing across the ocean. Give it your own personality. Draw just the boat; we’ll add the waves.','Imagine a submarine exploring the depths. What does it look like? Draw just the submarine; we’ll add the ocean.','Invent another creature that lives in the deep sea. Draw just your creature; we’ll add the ocean.']};
export const SCENE_WIDTH=1200,SCENE_HEIGHT=900;
export const underwaterSlot=index=>[
 {x:225,y:395,w:230,h:230},{x:370,y:25,w:460,h:245},{x:655,y:395,w:460,h:290},{x:435,y:650,w:280,h:130}
][index]||null;
export function alphaBounds(data,w,h){
 let left=w,top=h,right=-1,bottom=-1;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){if(data[(y*w+x)*4+3]>8){left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y)}}
 return right<0?null:{x:left,y:top,w:right-left+1,h:bottom-top+1};
}
export function fitArtwork(bounds,slot,index,submarineSize=460){
 const limit=index===0?submarineSize/2:Infinity;
 const scale=Math.min(slot.w/bounds.w,slot.h/bounds.h,limit/Math.max(bounds.w,bounds.h)),w=bounds.w*scale,h=bounds.h*scale;
 return {x:slot.x+(slot.w-w)/2,y:index===1?slot.y+slot.h-h:slot.y+(slot.h-h)/2,w,h};
}
// Intentional pencil-like shapes with generous empty space for the actual drawings.
const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900" viewBox="0 0 1200 900">
<rect width="1200" height="900" fill="#e7f6fb"/>
<path d="M0 253 Q45 230 92 250 T185 250 T278 250 T371 250 T464 250 T557 250 T650 250 T743 250 T836 250 T929 250 T1022 250 T1115 250 T1208 250 V900H0Z" fill="#a6e2ed" stroke="#4498bf" stroke-width="5" stroke-linejoin="round"/>
<path d="M0 295 Q50 273 100 295T200 295T300 295T400 295T500 295T600 295T700 295T800 295T900 295T1000 295T1100 295T1200 295 V900H0Z" fill="#81cce4"/>
<path d="M0 510 Q130 473 300 520T600 510T900 510T1200 510 V900H0Z" fill="#6bbbd9" opacity=".6"/>
<path d="M0 769 Q150 734 295 782T585 773T875 771T1200 777V900H0Z" fill="#efd5a2" stroke="#cbab78" stroke-width="4"/>
<g fill="none" stroke="#d7f4fb" stroke-width="4" stroke-linecap="round"><path d="M40 339q34 -13 67 0m80 -17q29 -12 54 0m770 -2q33 -13 64 0m-95 34q34 -12 66 0"/><circle cx="84" cy="450" r="12"/><circle cx="106" cy="412" r="6"/><circle cx="602" cy="350" r="10"/><circle cx="622" cy="319" r="5"/><circle cx="1134" cy="582" r="14"/><circle cx="1154" cy="545" r="7"/><circle cx="258" cy="711" r="8"/><circle cx="243" cy="684" r="4"/></g>
<g fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="#e78380" stroke-width="14"><path d="M100 814 Q91 767 101 701 M98 770Q66 757 62 724 L66 696 M100 747Q129 727 135 683 M135 713 L161 694"/><path d="M1092 824Q1090 776 1083 721 M1088 779Q1054 764 1047 725 M1085 752Q1121 731 1128 686 M1123 715L1151 701"/></g><g stroke="#429e91" stroke-width="10"><path d="M41 825Q20 790 42 752Q58 724 38 694 M177 819Q206 788 186 752 M1163 826Q1186 785 1169 741 M1003 820Q982 792 999 755"/></g><g stroke="#c3a06b" stroke-width="4"><path d="M220 849q15 -5 26 0m175 -18q16 -5 30 0m320 32q12 -5 23 0m119 -28q14 -5 28 0"/></g></g>
<g fill="#d3ba8e" stroke="#bfa278" stroke-width="3"><ellipse cx="70" cy="835" rx="31" ry="13"/><ellipse cx="151" cy="847" rx="24" ry="10"/><ellipse cx="1109" cy="849" rx="31" ry="12"/><ellipse cx="1052" cy="858" rx="19" ry="8"/></g>
</svg>`;
export const underwaterBackground='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
const loadImage=async url=>{const response=await fetch(url);if(!response.ok)throw Error('Could not load every drawing. Try again.');const objectUrl=URL.createObjectURL(await response.blob());const image=new Image();try{await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(Error('Could not decode a drawing.'));image.src=objectUrl});image.close=()=>URL.revokeObjectURL(objectUrl);return image}catch(error){URL.revokeObjectURL(objectUrl);throw error}};
export async function composeUnderwater(submissions){
 if(!submissions.length||submissions.some(s=>!s.url))throw Error('One or more drawings could not load. Refresh and try again.');
 const canvas=document.createElement('canvas');canvas.width=SCENE_WIDTH;canvas.height=SCENE_HEIGHT;
 const ctx=canvas.getContext('2d');const bg=await loadImage(underwaterBackground);
 ctx.drawImage(bg,0,0,canvas.width,canvas.height);bg.close?.();
 // Fit the submarine first so the creature is exactly half its longest dimension,
 // regardless of the aspect ratios of their submitted drawings.
 let submarineSize=460;
 const order=index=>index===2?-1:index;
 for(const s of [...submissions].sort((a,b)=>order(a.prompt_index)-order(b.prompt_index))){
  const slot=underwaterSlot(s.prompt_index);if(!slot)throw Error('A drawing is missing its assigned ocean position.');
  const bitmap=await loadImage(s.url);
  try{
   const scratch=document.createElement('canvas');scratch.width=bitmap.width;scratch.height=bitmap.height;
   const pixels=scratch.getContext('2d',{willReadFrequently:true});pixels.drawImage(bitmap,0,0);
   const bounds=alphaBounds(pixels.getImageData(0,0,scratch.width,scratch.height).data,scratch.width,scratch.height);
   if(!bounds)continue;
   const dest=fitArtwork(bounds,slot,s.prompt_index,submarineSize);
   if(s.prompt_index===2)submarineSize=Math.max(dest.w,dest.h);
   ctx.drawImage(bitmap,bounds.x,bounds.y,bounds.w,bounds.h,dest.x,dest.y,dest.w,dest.h);
  }finally{bitmap.close?.()}
 }
 return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Could not combine artwork')),'image/png'));
}
