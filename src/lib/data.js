import { TEST_MODE, qaCall, isSampleId, sampleReady, setSampleProfile } from './qaData.js';
import { requireClient, check, signedArtUrl, signedAvatarUrl } from './client.js';

const client = () => requireClient();
const withSamples=(rows,name,args=[])=>sampleReady()?[...rows,...qaCall(name,args)]:rows;

export async function readProfile(id) {
  if(TEST_MODE)return qaCall('readProfile',[id]);
  const p=check(await client().from('profiles').select('*').eq('id',id).single());setSampleProfile(p);return p;
}
export async function updateProfile(id, patch) {
  if(TEST_MODE)return qaCall('updateProfile',[id,patch]);
  const p=check(await client().from('profiles').update(patch).eq('id',id).select().single());setSampleProfile(p);return p;
}
export async function allProfiles(ids) {
  if(TEST_MODE)return qaCall('allProfiles',[ids]);
  if (!ids.length) return [];
  const real=ids.filter(id=>!isSampleId(id)),sample=ids.filter(isSampleId);
  const rows=real.length?check(await client().from('profiles').select('*').in('id',real)):[];
  return [...await Promise.all(rows.map(async p=>({...p,avatar_url:await signedAvatarUrl(p.avatar_path).catch(()=> '')}))),...(sampleReady()?qaCall('allProfiles',[sample]):[])];
}
export async function uploadAvatar(userId, file) {
  if(TEST_MODE)return qaCall('uploadAvatar',[userId,file]);
  const contentType = file.type;
  if (!['image/jpeg','image/png','image/webp'].includes(file.type)) throw new Error('Choose a JPEG, PNG or WebP photo.');
  if (file.size>5*1024*1024) throw new Error('Please use a photo under 5 MB.');
  const path = userId+'/'+crypto.randomUUID()+'.'+(file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg');
  check(await client().storage.from('doodl-avatars').upload(path,file,{contentType,upsert:false}));
  return updateProfile(userId,{avatar_path:path});
}
export async function readCircles(userId) {
  if(TEST_MODE)return qaCall('readCircles',[userId]);
  const memberships=check(await client().from('circle_members').select('circle_id').eq('user_id',userId));
  const rows=memberships.length?check(await client().from('circles').select('*').in('id',memberships.map(m=>m.circle_id)).order('created_at',{ascending:false})):[];
  return withSamples(rows,'readCircles',[userId]);
}
export async function createCircle(name,playerCount,timezone) {
  if(TEST_MODE)return qaCall('createCircle',[name,playerCount,timezone]);
  if (![1,2,3].includes(playerCount)) throw new Error('Choose 1, 2, or 3 players.');
  return check(await client().rpc('create_circle',{p_name:name,p_player_count:playerCount,p_timezone:timezone}));
}
export async function joinCircle(code) {
  if(TEST_MODE)return qaCall('joinCircle',[code]);
  return check(await client().rpc('join_circle',{p_code:code}));
}
export async function leaveCircle(id,owner) {
  if(TEST_MODE)return qaCall('leaveCircle',[id,owner]);
  if(sampleReady()&&isSampleId(id))return qaCall('leaveCircle',[id,owner]);
  return check(await client().rpc(owner?'delete_circle':'leave_circle',{p_circle_id:id}));
}
export async function getMembers(circleId) {
  if(TEST_MODE)return qaCall('getMembers',[circleId]);
  if(sampleReady()&&isSampleId(circleId))return qaCall('getMembers',[circleId]);
  const members=check(await client().from('circle_members').select('user_id,joined_at').eq('circle_id',circleId).order('joined_at'));
  const profiles=await allProfiles(members.map(m=>m.user_id));
  return members.map(m=>({...m,profile:profiles.find(p=>p.id===m.user_id)||{id:m.user_id,display_name:'Artist'}}));
}
export async function loadRound(circleId,uid) {
  if(TEST_MODE)return qaCall('loadRound',[circleId,uid]);
  if(sampleReady()&&isSampleId(circleId))return qaCall('loadRound',[circleId,uid]);
  const id=check(await client().rpc('ensure_daily_round',{p_circle_id:circleId}));
  const round=check(await client().from('rounds').select('*').eq('id',id).single());
  const phase=check(await client().rpc('round_phase',{p_round_id:id}));
  const parts=check(await client().from('round_parts').select('user_id,prompt_index').eq('round_id',id));
  const submissions=await listDrawings(id);
  const [votes,consents,sessions,deadlineResult]=await Promise.all([client().from('votes').select('submission_id').eq('round_id',id).eq('voter_id',uid),client().from('share_consents').select('user_id,approved').eq('round_id',id),client().from('drawing_sessions').select('started_at,duration_seconds').eq('round_id',id).eq('user_id',uid).maybeSingle(),client().rpc('drawing_deadline',{p_round_id:id})]);
  const existing=check(sessions);
  const session=existing?{...existing,deadline:check(deadlineResult)}:null;
  return {round,phase,parts,submissions,myVote:check(votes)[0]?.submission_id||null,consents:check(consents),session};
}
export async function listDrawings(roundId) {
  if(TEST_MODE)return qaCall('listDrawings',[roundId]);
  if(sampleReady()&&isSampleId(roundId))return qaCall('listDrawings',[roundId]);
  const [rows,parts]=await Promise.all([client().from('submissions').select('*').eq('round_id',roundId).order('submitted_at').then(check),client().from('round_parts').select('user_id,prompt_index').eq('round_id',roundId).then(check)]);
  return Promise.all(rows.map(async row=>({...row,prompt_index:parts.find(p=>p.user_id===row.user_id)?.prompt_index,url:await signedArtUrl(row.storage_path).catch(()=> '')})));
}
export async function listRoundHistory(circleId,currentDay,offset=0) {
  if(TEST_MODE)return qaCall('listRoundHistory',[circleId,currentDay,offset]);
  if(sampleReady()&&isSampleId(circleId))return qaCall('listRoundHistory',[circleId,currentDay,offset]);
 const rows=check(await client().from('rounds').select('id,day,theme_index,circle_id,quick_started_at').eq('circle_id',circleId).lt('day',currentDay).order('day',{ascending:false}).range(offset,offset+23));
 return rows;
}
export async function getRoundDetails(roundId) {
  if(TEST_MODE)return qaCall('getRoundDetails',[roundId]);
  if(sampleReady()&&isSampleId(roundId))return qaCall('getRoundDetails',[roundId]);
 const round=check(await client().from('rounds').select('*').eq('id',roundId).single());
 const phase=check(await client().rpc('round_phase',{p_round_id:roundId}));
 if(phase!=='revealed')throw new Error('This round has not been revealed yet.');
 const [submissions,consents]=await Promise.all([listDrawings(roundId),client().from('share_consents').select('user_id,approved').eq('round_id',roundId)]);
 return {...round,phase,submissions,consents:check(consents)};
}
export async function listRoundVotes(roundId) {
  if(TEST_MODE)return qaCall('listRoundVotes',[roundId]);
  if(sampleReady()&&isSampleId(roundId))return qaCall('listRoundVotes',[roundId]);
 return check(await client().from('votes').select('submission_id').eq('round_id',roundId));
}
export async function getPreviousRound(circleId,currentDay) {
  if(TEST_MODE)return qaCall('getPreviousRound',[circleId,currentDay]);
  if(sampleReady()&&isSampleId(circleId))return qaCall('getPreviousRound',[circleId,currentDay]);
  const rows=check(await client().from('rounds').select('*').eq('circle_id',circleId).lt('day',currentDay).order('day',{ascending:false}).limit(1));
  if(!rows.length)return null;
  const phase=check(await client().rpc('round_phase',{p_round_id:rows[0].id}));
  if(phase!=='revealed')return null;
  const [submissions,consents]=await Promise.all([listDrawings(rows[0].id),client().from('share_consents').select('user_id,approved').eq('round_id',rows[0].id)]);
  return {...rows[0],phase,submissions,consents:check(consents)};
}
export async function submitDrawing(round,circleId,userId,blob,oldPath) {
  if(TEST_MODE)return qaCall('submitDrawing',[round,circleId,userId,blob,oldPath]);
  if(sampleReady()&&isSampleId(circleId))return qaCall('submitDrawing',[round,circleId,userId,blob,oldPath]);
  if(blob.size>10*1024*1024)throw new Error('Drawing is too large to upload.');
  const path=circleId+'/'+round+'/'+userId+'/'+crypto.randomUUID()+'.png';
  check(await client().storage.from('doodl-art').upload(path,blob,{contentType:'image/png',upsert:false}));
  try{
    const saved=check(await client().from('submissions').insert({round_id:round,user_id:userId,storage_path:path}).select().single());
    return {...saved,url:await signedArtUrl(path)};
  }catch(e){
    await client().storage.from('doodl-art').remove([path]);
    throw e;
  }
}
export async function approveSharing(roundId,userId,approved) {
  if(TEST_MODE)return qaCall('approveSharing',[roundId,userId,approved]);
  if(sampleReady()&&isSampleId(roundId))return qaCall('approveSharing',[roundId,userId,approved]);
  return check(await client().from('share_consents').upsert({round_id:roundId,user_id:userId,approved,updated_at:new Date().toISOString()},{onConflict:'round_id,user_id'}));
}
export async function startDrawingSession(roundId,durationSeconds) {
  if(TEST_MODE)return qaCall('startDrawingSession',[roundId,durationSeconds]);
  if(sampleReady()&&isSampleId(roundId))return qaCall('startDrawingSession',[roundId,durationSeconds]);
  const rows=check(await client().rpc('start_drawing_session',{p_round_id:roundId,p_duration_seconds:durationSeconds}));
  if(!rows?.[0]?.deadline)throw new Error('Unable to start the drawing session.');
  return rows[0];
}
export async function startQuickRound(circleId) {
  if(TEST_MODE)return qaCall('startQuickRound',[circleId]);
  if(sampleReady()&&isSampleId(circleId))return qaCall('startQuickRound',[circleId]);
  return check(await client().rpc('activate_quick_round',{p_circle_id:circleId}));
}
export async function canExportRound(roundId) {
  if(TEST_MODE)return qaCall('canExportRound',[roundId]);
  if(sampleReady()&&isSampleId(roundId))return qaCall('canExportRound',[roundId]);
  return check(await client().rpc('can_export_round',{p_round_id:roundId}));
}
export async function castVote(roundId,submissionId) {
  if(TEST_MODE)return qaCall('castVote',[roundId,submissionId]);
  if(sampleReady()&&isSampleId(roundId))return qaCall('castVote',[roundId,submissionId]);
  return check(await client().rpc('cast_vote',{p_round_id:roundId,p_submission_id:submissionId}));
}
export async function leaderboard(circleId) {
  if(TEST_MODE)return qaCall('leaderboard',[circleId]);
  if(sampleReady()&&isSampleId(circleId))return qaCall('leaderboard',[circleId]);
  return check(await client().rpc('get_leaderboard',{p_circle_id:circleId}));
}
export async function listMessages(circleId) {
  if(TEST_MODE)return qaCall('listMessages',[circleId]);
  if(sampleReady()&&isSampleId(circleId))return qaCall('listMessages',[circleId]);
  const rows=check(await client().from('messages').select('*').eq('circle_id',circleId).order('created_at',{ascending:false}).limit(80));
  return rows.reverse();
}
export async function sendMessage(circleId,uid,body) {
  if(TEST_MODE)return qaCall('sendMessage',[circleId,uid,body]);
  if(sampleReady()&&isSampleId(circleId))return qaCall('sendMessage',[circleId,uid,body]);
  return check(await client().from('messages').insert({circle_id:circleId,user_id:uid,body:body.trim()}).select().single());
}
export async function deleteMessage(id,uid) {
  if(TEST_MODE)return qaCall('deleteMessage',[id,uid]);
  if(sampleReady()&&isSampleId(id))return qaCall('deleteMessage',[id,uid]);
  return check(await client().from('messages').delete().eq('id',id).eq('user_id',uid));
}
export async function listComments(submissionId) {
  if(TEST_MODE)return qaCall('listComments',[submissionId]);
  if(sampleReady()&&isSampleId(submissionId))return qaCall('listComments',[submissionId]);
  return check(await client().from('comments').select('*').eq('submission_id',submissionId).order('created_at'));
}
export async function postComment(submissionId,uid,body) {
  if(TEST_MODE)return qaCall('postComment',[submissionId,uid,body]);
  if(sampleReady()&&isSampleId(submissionId))return qaCall('postComment',[submissionId,uid,body]);
  return check(await client().from('comments').insert({submission_id:submissionId,user_id:uid,body:body.trim()}).select().single());
}
export async function reportContent(reporterId,targetId,category,reason) {
  if(TEST_MODE)return qaCall('reportContent',[reporterId,targetId,category,reason]);
  if(sampleReady()&&isSampleId(targetId))return qaCall('reportContent',[reporterId,targetId,category,reason]);
  return check(await client().from('reports').insert({reporter_id:reporterId,target_id:targetId,category,reason}));
}
export async function blockUser(userId,blockedId) {
  if(TEST_MODE)return qaCall('blockUser',[userId,blockedId]);
  if(sampleReady()&&isSampleId(blockedId))return qaCall('blockUser',[userId,blockedId]);
  return check(await client().from('user_blocks').upsert({blocker_id:userId,blocked_id:blockedId}));
}
export async function listBlocks(userId) {
  if(TEST_MODE)return qaCall('listBlocks',[userId]);
  return withSamples(check(await client().from('user_blocks').select('blocked_id').eq('blocker_id',userId)),'listBlocks',[userId]);
}
export function watchCircle(circleId,callback,roundId) {
  if(TEST_MODE)return qaCall('watchCircle',[circleId,callback,roundId]);
  if(sampleReady()&&isSampleId(circleId))return qaCall('watchCircle',[circleId,callback,roundId]);
  const channel=client().channel('circle-'+circleId+'-'+crypto.randomUUID());
  for(const table of ['messages','circle_members']){
    channel.on('postgres_changes',{event:'*',schema:'public',table,filter:'circle_id=eq.'+circleId},callback);
  }
  if(roundId){for(const table of ['submissions','votes','share_consents']){
    channel.on('postgres_changes',{event:'*',schema:'public',table,filter:'round_id=eq.'+roundId},callback);
  }}
  channel.subscribe();
  return ()=>{client().removeChannel(channel)};
}

export async function myFriendCode() {
  if(TEST_MODE)return qaCall('myFriendCode',[]);
  return check(await client().rpc('my_friend_code'));
}
export async function addFriendByCode(code) {
  if(TEST_MODE)return qaCall('addFriendByCode',[code]);
  const rows = check(await client().rpc('add_friend_by_code',{p_code:code}));
  if (!rows?.length) throw new Error('That friend code was not found. Check it and try again.');
  return rows[0];
}
export async function pendingFriendNotices() {
  if(TEST_MODE)return qaCall('pendingFriendNotices',[]);
  return check(await client().rpc('pending_friend_notices'));
}
export async function markFriendNoticeSeen(friendId) {
  if(TEST_MODE)return qaCall('markFriendNoticeSeen',[friendId]);
  if(sampleReady()&&isSampleId(friendId))return qaCall('markFriendNoticeSeen',[friendId]);
  return check(await client().rpc('mark_friend_notice_seen',{p_friend_id:friendId}));
}
export function watchFriendships(userId,callback) {
  if(TEST_MODE)return qaCall('watchFriendships',[userId,callback]);
  const channel=client().channel('friends-'+userId+'-'+crypto.randomUUID());
  channel.on('postgres_changes',{event:'INSERT',schema:'public',table:'friendships',filter:'code_owner=eq.'+userId},callback);
  channel.subscribe();
  return ()=>{client().removeChannel(channel)};
}
export async function listFriends() {
  if(TEST_MODE)return qaCall('listFriends',[]);
  return withSamples(check(await client().rpc('list_friends')),'listFriends',[]);
}

export async function listChats() {
  if(TEST_MODE)return qaCall('listChats',[]);
  return withSamples(check(await client().rpc('list_chats')),'listChats',[]);
}
export async function listChatInvites() {
  if(TEST_MODE)return qaCall('listChatInvites',[]);
  return withSamples(check(await client().rpc('list_chat_invites')),'listChatInvites',[]);
}
export async function createChat(name,friendIds,timezone) {
  if(TEST_MODE)return qaCall('createChat',[name,friendIds,timezone]);
  if(friendIds.some(isSampleId))throw Error('Sample friends cannot join real groups. Add real friends using their codes.');
  return check(await client().rpc('create_chat',{p_name:name||null,p_friend_ids:friendIds,p_timezone:timezone}));
}
export async function respondChatInvite(circleId,accept) {
  if(TEST_MODE)return qaCall('respondChatInvite',[circleId,accept]);
  if(sampleReady()&&isSampleId(circleId))return qaCall('respondChatInvite',[circleId,accept]);
  return check(await client().rpc('respond_chat_invite',{p_circle_id:circleId,p_accept:accept}));
}
export async function markChatRead(circleId) {
  if(TEST_MODE)return qaCall('markChatRead',[circleId]);
  if(sampleReady()&&isSampleId(circleId))return qaCall('markChatRead',[circleId]);
  return check(await client().rpc('mark_chat_read',{p_circle_id:circleId}));
}
export async function chatRoundStatus(roundId) {
  if(TEST_MODE)return qaCall('chatRoundStatus',[roundId]);
  if(sampleReady()&&isSampleId(roundId))return qaCall('chatRoundStatus',[roundId]);
  return check(await client().rpc('chat_round_status',{p_round_id:roundId}));
}
export function watchChatInvites(userId,callback) {
  if(TEST_MODE)return qaCall('watchChatInvites',[userId,callback]);
  const channel=client().channel('chat-invites-'+userId+'-'+crypto.randomUUID());
  channel.on('postgres_changes',{event:'*',schema:'public',table:'chat_invites',filter:'invitee_id=eq.'+userId},callback);
  channel.subscribe();
  return ()=>{client().removeChannel(channel)};
}
export async function myPoints() {
  if(TEST_MODE)return qaCall('myPoints',[]);
  return Number(check(await client().rpc('my_points')))||0;
}
export async function pauseDrawingSession(roundId) {
  if(TEST_MODE)return qaCall('pauseDrawingSession',[roundId]);
  if(sampleReady()&&isSampleId(roundId))return qaCall('pauseDrawingSession',[roundId]);
  return check(await client().rpc('pause_drawing_session',{p_round_id:roundId}));
}
export async function resumeDrawingSession(roundId) {
  if(TEST_MODE)return qaCall('resumeDrawingSession',[roundId]);
  if(sampleReady()&&isSampleId(roundId))return qaCall('resumeDrawingSession',[roundId]);
  return check(await client().rpc('resume_drawing_session',{p_round_id:roundId}));
}
export async function toggleReaction(submissionId,emoji) {
  if(TEST_MODE)return qaCall('toggleReaction',[submissionId,emoji]);
  if(sampleReady()&&isSampleId(submissionId))return qaCall('toggleReaction',[submissionId,emoji]);
  return check(await client().rpc('toggle_reaction',{p_submission_id:submissionId,p_emoji:emoji}));
}
export async function listReactions(submissionId) {
  if(TEST_MODE)return qaCall('listReactions',[submissionId]);
  if(sampleReady()&&isSampleId(submissionId))return qaCall('listReactions',[submissionId]);
  return check(await client().rpc('list_reactions',{p_submission_id:submissionId}));
}
export async function duoLeaderboard(circleId) {
  if(TEST_MODE)return qaCall('duoLeaderboard',[circleId]);
  if(sampleReady()&&isSampleId(circleId))return qaCall('duoLeaderboard',[circleId]);
  return check(await client().rpc('duo_leaderboard',{p_circle_id:circleId}));
}

export async function unblockUser(userId,blockedId){
  if(TEST_MODE)return qaCall('unblockUser',[userId,blockedId]);
  if(sampleReady()&&isSampleId(blockedId))return qaCall('unblockUser',[userId,blockedId]);
 return check(await client().from('user_blocks').delete().eq('blocker_id',userId).eq('blocked_id',blockedId).select('blocked_id').single());
}

/** Monthly archive uses the same member-scoped round and artwork policies as the gallery. */
export async function listRoundMonth(circleId,start,end){
  if(TEST_MODE)return qaCall('listRoundMonth',[circleId,start,end]);
  if(sampleReady()&&isSampleId(circleId))return qaCall('listRoundMonth',[circleId,start,end]);
 return check(await client().from('rounds').select('id,day,circle_id,theme_index').eq('circle_id',circleId).gte('day',start).lt('day',end).order('day',{ascending:true}));
}
