import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {createClient} from "npm:@supabase/supabase-js@2.49.4";
import webpush from "npm:web-push@3.6.7";
const client=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}});
const rpc=async(name:string,args:Record<string,unknown>)=>{const {data,error}=await client.rpc(name,args);if(error)throw new Error(name+" failed");return data};
const safeEndpoint=(endpoint:string)=>{try{const u=new URL(endpoint);const h=u.hostname.toLowerCase();return u.protocol==="https:"&&!u.port&&!u.username&&!u.password&&(h==="fcm.googleapis.com"||h==="android.googleapis.com"||h==="updates.push.services.mozilla.com"||h.endsWith(".push.services.mozilla.com")||h.endsWith(".push.apple.com")||h.endsWith(".notify.windows.com"))}catch{return false}};
const titles:Record<string,string>={message:"New message",friend:"New friend",invite:"Chat invitation",prompt:"Your daily doodle is ready",vote:"Voting is open",reveal:"Your shared artwork is ready",comment:"New drawing comment"};
Deno.serve(async(req)=>{
 if(req.method!=="POST")return reply({error:"Method not allowed"},405);
 const token=req.headers.get("x-doodl-scheduler")||"";
 if(!/^[a-f0-9]{64}$/.test(token))return reply({error:"Unauthorized"},401);
 try{
  let config=await rpc("doodl_push_worker_config",{p_token:token});
  if(!config)return reply({error:"Unauthorized"},401);
  if(!config.public_key||!config.private_key){
   const keys=webpush.generateVAPIDKeys();
   await rpc("doodl_push_bootstrap",{p_token:token,p_public:keys.publicKey,p_private:keys.privateKey});
   config=await rpc("doodl_push_worker_config",{p_token:token});
  }
  if(!config?.public_key||!config?.private_key)return reply({error:"Signing unavailable"},503);
  webpush.setVapidDetails("https://formalop.vercel.app",config.public_key,config.private_key);
  const jobs=await rpc("doodl_push_claim",{p_token:token})||[];
  let delivered=0,failed=0;
  // Bounded parallelism, private lock-screen copy, no drawing contents or message previews.
  for(let i=0;i<jobs.length;i+=6)await Promise.all(jobs.slice(i,i+6).map(async(job:any)=>{
   let status="sent";
   if(!safeEndpoint(job.endpoint))status="invalid_endpoint";
   else try{
    const url="/?activity="+encodeURIComponent(job.notice_id);
    await webpush.sendNotification({endpoint:job.endpoint,keys:{p256dh:job.p256dh,auth:job.auth}},JSON.stringify({title:"Doodl Connect",body:titles[job.kind]||"New activity",url,tag:"doodl-"+(job.circle_id||job.kind)}),{TTL:300,urgency:"normal",timeout:10000});
   }catch(e:any){status=e?.statusCode===404||e?.statusCode===410?"expired":"failed"}
   await rpc("doodl_push_finish",{p_token:token,p_notice:job.notice_id,p_endpoint:job.endpoint,p_status:status});
   if(status==="sent")delivered++;else failed++;
  }));
  return reply({ok:true,claimed:jobs.length,delivered,failed});
 }catch{ return reply({error:"Delivery worker failed"},500) }
});
