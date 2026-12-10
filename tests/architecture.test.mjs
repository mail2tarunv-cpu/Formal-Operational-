import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
test('main app opens the illustrated four-item navigation menu',()=>{
 const app=read('src/App.jsx');
 const menu=app.slice(app.indexOf('function IllustratedMenu('),app.indexOf('function EditorialPrompt('));
 const items=menu.match(/\{\[([^\]]+)\]\.map\(/);
 assert.ok(items,'Menu must render its navigation items');
 assert.deepEqual(items[1].match(/'[^']+'/g).map(s=>s.slice(1,-1)),['Chats','Gallery','Profile','Settings']);
 assert.ok(menu.includes('onClick={()=>onNavigate(name)}'));
 assert.ok(app.includes("[screen,setScreen]=useState('menu')"));
 assert.ok(app.includes("screen==='menu'&&<IllustratedMenu points={myPts} onNavigate={navigateMenu} profile={profile} chats={chats} loaded={chatsLoaded}"));
 assert.ok(app.includes("switchTab(name==='Chats'?'home':'settings')"));
 assert.ok(app.includes("switchTab('gallery')"));
 assert.ok(app.includes("name==='Profile'"));
 assert.ok(app.includes("aria-label=\"Back to main menu\" onClick={()=>switchTab('menu')}"));
 assert.ok(!app.includes('className="live-tabs"'));
 assert.ok(!app.includes("screen==='circles'"));
 assert.ok(!app.includes("screen==='ranks'"));
 assert.ok(!app.includes("modal==='notifications'"));
});
test('drawing timer is backed by Supabase session RPC',()=>{
 const canvas=read('src/components/Canvas.jsx');
 const data=read('src/lib/data.js');
 assert.ok(canvas.includes('onStartSession(10*60)'));
 assert.ok(canvas.includes('remaining(sessionInfo.deadline)'));
 assert.ok(data.includes("rpc('start_drawing_session'"));
});
test('prototype migration covers artwork privacy and artist consent',()=>{
 const migration=read('supabase/migrations/20261123204117_doodl_secure_gameplay_and_quick_rounds.sql');
 for(const name of ['can_read_art','can_export_round','drawing_sessions','share_consent_insert','drawings_view','activate_quick_round'])assert.ok(migration.includes(name),name);
 assert.ok(!migration.includes('p.round_id = p.round_id'));
});
test('friend invite codes are private, rate limited and callable only when signed in',()=>{
 const m=read('supabase/migrations/20261206210000_doodl_friend_codes.sql');
 for(const name of ['friend_codes','friendships','friend_code_attempts','add_friend_by_code','pending_friend_notices','mark_friend_notice_seen','Too many tries'])assert.ok(m.includes(name),name);
 for(const table of ['friend_codes','friendships','friend_code_attempts'])assert.ok(m.includes('alter table public.'+table+' enable row level security'),table);
 assert.ok(m.includes('revoke execute on function public.user_points(uuid) from public, anon, authenticated'));
 assert.ok(m.includes('revoke execute on function public.add_friend_by_code(text) from public, anon'));
 const data=read('src/lib/data.js');
 for(const rpc of ["rpc('my_friend_code'","rpc('add_friend_by_code'","rpc('pending_friend_notices'","rpc('mark_friend_notice_seen'"])assert.ok(data.includes(rpc),rpc);
});
test('friend list is a signed-in-only RPC that hides blocked people',()=>{
 const m=read('supabase/migrations/20261206230000_doodl_list_friends.sql');
 assert.ok(m.includes('public.user_blocks'));
 assert.ok(m.includes('revoke execute on function public.list_friends() from public, anon'));
 assert.ok(read('src/lib/data.js').includes("rpc('list_friends'"));
});

test('chats are created from friends, need an accept step and retire room codes',()=>{
 const m=read('supabase/migrations/20261207030000_doodl_chats.sql');
 for(const name of ['create_chat','can_chat_with','chat_invites','respond_chat_invite','list_chats','list_chat_invites','mark_chat_read','post_round_results','You can only start chats with your friends'])assert.ok(m.includes(name),name);
 for(const table of ['chat_invites','chat_reads'])assert.ok(m.includes('alter table public.'+table+' enable row level security'),table);
 assert.ok(m.includes('revoke execute on function public.can_chat_with(uuid, uuid) from public, anon, authenticated'));
 assert.ok(m.includes('revoke execute on function public.create_circle(text, integer, text) from authenticated'));
 assert.ok(m.includes('revoke execute on function public.join_circle(text) from authenticated'));
 assert.ok(m.includes('player_count between 1 and 4'));
 assert.ok(m.includes("(kind = 'system') = (user_id is null)"));
 const data=read('src/lib/data.js');
 for(const rpc of ["rpc('create_chat'","rpc('list_chats'","rpc('list_chat_invites'","rpc('respond_chat_invite'","rpc('mark_chat_read'","rpc('chat_round_status'"])assert.ok(data.includes(rpc),rpc);
 const app=read('src/App.jsx');
 assert.ok(read('supabase/migrations/20261207040000_doodl_round_status.sql').includes('is_circle_member'));
});
test('prototype rounds end when everyone has finished, not at a fixed clock time',()=>{
 const m=read('supabase/migrations/20261207060000_doodl_demo_round_flow.sql');
 assert.ok(m.includes('subs < parts'));
 assert.ok(m.includes('cast_votes < parts'));
 assert.ok(!m.includes("interval '19 hours'"));
});
test('doodle timer pauses and resumes on the server',()=>{
 const m=read('supabase/migrations/20261207070000_doodl_pause_drawing.sql');
 for(const name of ['paused_at','paused_total','pause_drawing_session','resume_drawing_session','session_end'])assert.ok(m.includes(name),name);
 const data=read('src/lib/data.js');
 assert.ok(data.includes("rpc('pause_drawing_session'")&&data.includes("rpc('resume_drawing_session'"));
 assert.ok(read('src/components/Canvas.jsx').includes('Keep doodling'));
});
test('a submitted doodle cannot be edited or replaced',()=>{
 const m=read('supabase/migrations/20261207080000_doodl_no_edit_after_submit.sql');
 assert.ok(m.includes('drop policy if exists drawings_update'));
 assert.ok(m.includes('revoke update on public.submissions from authenticated'));
 assert.ok(!read('src/lib/data.js').includes("from('submissions').upsert"));
});
test('emoji reactions are member-only RPCs with a fixed emoji list and no self-reactions',()=>{
 const m=read('supabase/migrations/20261207090000_doodl_reactions.sql');
 for(const name of ['toggle_reaction','list_reactions','allowed_reaction','alter table public.reactions enable row level security','revoke all on public.reactions from anon, authenticated',"You can react to your friends"])assert.ok(m.includes(name),name);
 const data=read('src/lib/data.js');
 assert.ok(data.includes("rpc('toggle_reaction'")&&data.includes("rpc('list_reactions'"));
});
test('1-on-1 chats start without an invite while group chats still need acceptance',()=>{
 const m=read('supabase/migrations/20261207110000_doodl_duo_no_invite.sql');
 assert.ok(m.includes('insert into public.circle_members(circle_id, user_id) values(cid, ids[1])'));
 assert.ok(m.includes('insert into public.chat_invites'));
});
test('1-on-1 rounds award the same points for each submitted doodle',()=>{
 const m=read('supabase/migrations/20261207120000_doodl_duo_points.sql');
 assert.ok(m.includes("c.kind = 'duo'")&&m.includes('user_points'));
});
test('1-on-1 leaderboard is member-only and shows chat and total points',()=>{
 const m=read('supabase/migrations/20261207130000_doodl_duo_leaderboard.sql');
 assert.ok(m.includes('is_circle_member(p_circle_id)')&&m.includes('chat_points')&&m.includes('total_points'));
 assert.ok(read('src/lib/data.js').includes("rpc('duo_leaderboard'"));
});

test('every page load starts the real onboarding at chapter one, without a demo route',()=>{
 const app=read('src/App.jsx');
 assert.ok(app.includes('const[tutorialDone,setTutorialDone]=useState(false)'));
 assert.ok(app.includes('const [page,setPage]=useState(0)'));
 assert.ok(app.includes('if(!tutorialDone||replaying)'));
 assert.ok(!app.includes('doodl-tutorial-v2'));
 assert.ok(!app.includes('doodl-chapter-'));
 assert.ok(!app.includes('function DemoStudio'));
 assert.ok(app.includes('export default Doodl;'));
});

test('home activity opens the real activity view and returns to the originating screen',()=>{
 const app=read('src/App.jsx');
 const menu=app.slice(app.indexOf('function IllustratedMenu('),app.indexOf('function EditorialPrompt('));
 assert.ok(menu.includes('className="home-activity-button"'));
 assert.ok(menu.includes('onClick={onActivity}'));
 assert.ok(!menu.includes('greeting-underline'));
 assert.ok(app.includes("setActivityReturn('menu');switchTab('activity')"));
 assert.ok(app.includes('onBack={()=>switchTab(activityReturn)}'));
});

test('tutorial explains drawing in the book and never opens a practice canvas',()=>{
 const app=read('src/App.jsx');
 const book=app.slice(app.indexOf('const tutorialPages='),app.indexOf('function IllustratedMenu('));
 assert.ok(book.includes('const next=()=>{if(page===3)save();else move(1)};'));
 assert.ok(!book.includes('Try drawing'));
 assert.ok(!book.includes('setMode('));
 assert.ok(!book.includes('<Canvas'));
 assert.ok(book.includes('02 / Draw'));
});

test('activity empty state has a working chats action and settings retain safety controls',()=>{
 const app=read('src/App.jsx');
 const activity=app.slice(app.indexOf('function ActivityScreen('),app.indexOf('function FriendResult('));
 assert.ok(activity.includes('className="activity-empty"'));
 assert.ok(activity.includes('onClick={onChats}>Go to chats'));
 const settings=app.slice(app.indexOf('function SettingsStudio('),app.indexOf('function BlockedStudio('));
 assert.ok(settings.includes("'Blocked accounts'"));
 assert.ok(settings.includes("'Privacy & safety'"));
 assert.ok(settings.includes("'How to play',onReplay"));
 assert.ok(!settings.includes("'Replay tutorial'"));
});
test('a person can leave only one reaction per doodle; a new emoji replaces the old one',()=>{
 const m=read('supabase/migrations/20261208010000_doodl_one_reaction.sql');
 assert.ok(m.includes('reactions_one_per_user')&&m.includes('where submission_id = p_submission_id and user_id = me;'));
});
test('sharing permission is final once given',()=>{
 const m=read('supabase/migrations/20261210010000_doodl_consent_final.sql');
 assert.ok(m.includes('old.approved and not new.approved'));
 const app=read('src/App.jsx');
 assert.ok(!app.includes('Withdraw permission')&&app.includes('Permission given'));
});
test('comment likes are member-only RPCs and the comment card has like and report buttons',()=>{
 const m=read('supabase/migrations/20261210020000_doodl_comment_likes.sql');
 for(const s of ['toggle_comment_like','list_comment_likes','is_circle_member','enable row level security','revoke all on public.comment_likes'])assert.ok(m.includes(s),s);
 const app=read('src/App.jsx');
 assert.ok(app.includes('aria-label="Report comment"')&&app.includes('Like comment'));
});
test('votes-in message is a once-per-round system message with a See results card',()=>{
 const m=read('supabase/migrations/20261210030000_doodl_votes_in_message.sql');
 for(const s of ['Votes are in!','post_votes_in_message','after insert on public.votes','on conflict (circle_id, round_id)','player_count >= 3'])assert.ok(m.includes(s),s);
 const app=read('src/App.jsx');
 assert.ok(app.includes('votes-in-card')&&app.includes('See results'));
});
test('theme display names come from one shared label',()=>{
 const c=read('src/lib/client.js'),app=read('src/App.jsx');
 assert.ok(c.includes('t.label = challengeTitle(i)'));
 assert.ok(!/titleCase\((THEMES\[|theme\??\.name|th\.name)/.test(app));
});
test('gallery shows Save or share only when everyone agreed, else the permission note',()=>{
 const app=read('src/App.jsx');
 assert.ok(app.includes('everyoneAgreed')&&app.includes('Save or share')&&app.includes('did not give share permissions'));
});
test('group admin is listed first, tagged, and is the only one who can remove people',()=>{
 const m=read('supabase/migrations/20261210040000_doodl_admin_remove_member.sql');
 for(const s of ['remove_circle_member','owner_id is distinct from auth.uid()',"c.kind <> 'group'"])assert.ok(m.includes(s),s);
 const app=read('src/App.jsx');
 assert.ok(app.includes('CHAT MEMBERS')&&app.includes('admin-tag')&&app.includes('meAdmin'));
});
test('notification permission screen follows the onboarding flow',()=>{
 const app=read('src/App.jsx');
 assert.ok(app.includes('tutorialDone&&!replaying&&!notifyDone')&&app.includes('<NotificationPrompt')&&app.includes('setNotifyDone(again)'));
});
