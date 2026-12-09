export function eligibleDrawings(submissions,me,blocked=[]){return (submissions||[]).filter(s=>s.user_id!==me&&!blocked.includes(s.user_id)).sort((a,b)=>(a.prompt_index??99)-(b.prompt_index??99)||String(a.id).localeCompare(String(b.id)))}
export function resultRows(submissions,scores,votes,blocked=[]){
 const ids=[...new Set([...submissions.map(s=>s.user_id),...scores.map(s=>s.user_id)])].filter(id=>!blocked.includes(id));
 return ids.map(id=>({userId:id,votes:votes.filter(v=>submissions.some(s=>s.id===v.submission_id&&s.user_id===id)).length,points:scores.find(s=>s.user_id===id)?.points??null}));
}
export const revealKey=(uid,roundId)=>'doodl-reveal-seen:'+uid+':'+roundId;
export function votingProgress(count,total){return Number.isFinite(count)&&total>0?Math.max(0,Math.min(total,count)):null}
