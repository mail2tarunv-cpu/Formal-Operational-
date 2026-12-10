// A submission record can exist before its image is readable. Never treat a record alone as permission.
export function canOpenDrawing(submission,{me,phase,underwater=false,blocked=[]}={}){
 if(!submission||typeof submission.url!=='string'||!submission.url.trim()||blocked.includes(submission.user_id))return false;
 if(underwater&&submission.user_id!==me&&phase!=='voting'&&phase!=='revealed')return false;
 return true;
}
