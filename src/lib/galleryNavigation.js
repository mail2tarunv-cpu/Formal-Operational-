export const GALLERY_COLUMNS=3;
export const gridPosition=(index,columns=GALLERY_COLUMNS)=>({row:Math.floor(index/columns),column:index%columns});
export const gridOffset=(from,to,columns=GALLERY_COLUMNS)=>{const a=gridPosition(from,columns),b=gridPosition(to,columns);return {x:b.column-a.column,y:b.row-a.row}};
export function galleryNeighbor(index,direction,count,columns=GALLERY_COLUMNS){
 if(index<0||index>=count)return null;
 const {row,column}=gridPosition(index,columns);
 const shifts={left:[0,-1],right:[0,1],up:[-1,0],down:[1,0]};
 if(!Object.hasOwn(shifts,direction))return null;
 const [dy,dx]=shifts[direction],r=row+dy,c=column+dx;
 if(r<0||c<0||c>=columns)return null;
 const next=r*columns+c;
 return next<count?next:null;
}
export function activityTab(kind){
 if(kind==='invite')return 'updates';
 if(kind==='message')return 'chats';
 if(['prompt','submitted','vote','reveal'].includes(kind))return 'doodles';
 return 'updates';
}
