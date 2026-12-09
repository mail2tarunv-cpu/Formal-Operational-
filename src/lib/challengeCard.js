// Short display labels only: the original theme, assignment and rules remain unchanged.
const titles=['Martian City','Underwater Future','Last Arcade','Floating Market','Tiny Planet','Secret Library','Moon Carnival','Robot Garden','Future Train','Monster Cafe','Cloud City','Midnight Museum','Underwater World'];
export function challengeTitle(index){return titles[index]||'Daily Doodle'}
export function challengeStatus({waiting=false,loading=false,available=true,phase,submitted=false,voted=false,done=0,total=0}={}){
 if(waiting)return 'Waiting for friends';
 if(loading)return 'Loading doodle…';
 if(!available)return 'Tap to retry';
 if(phase==='revealed')return 'Reveal ready!';
 if(phase==='voting')return voted?'Vote submitted':'Time to vote';
 if(phase==='drawing')return submitted?done+' of '+total+' finished':'Your turn to draw';
 return 'Coming up';
}
