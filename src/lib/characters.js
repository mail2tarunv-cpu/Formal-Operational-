export const CHARACTER_COUNT=20;
export const CHARACTER_INDICES=Object.freeze(Array.from({length:CHARACTER_COUNT},(_,i)=>i));
export const validCharacter=value=>value!==null&&value!==undefined&&/^(?:[0-9]|1[0-9])$/.test(String(value));
export const characterIndex=(key='Artist')=>Array.from(String(key)).reduce((h,ch)=>(h*31+ch.charCodeAt(0))>>>0,0)%CHARACTER_COUNT;
export const characterAsset=index=>validCharacter(index)&&Number(index)>=4?'/characters/character-'+String(Number(index)+1).padStart(2,'0')+'.webp':null;
