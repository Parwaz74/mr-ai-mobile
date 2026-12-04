import http from 'node:http';
import crypto from 'node:crypto';

const PORT=Number(process.env.PORT||8787);
const ORIGIN=(process.env.ALLOWED_ORIGIN||'').replace(/\\/$/,'');
const ACCESS=process.env.MRAI_ACCESS_TOKEN||'';
const API_KEY=process.env.LLM_API_KEY||'';
const API_BASE=(process.env.LLM_API_BASE_URL||'https://api.openai.com/v1').replace(/\\/$/,'');
const MODEL=process.env.LLM_MODEL||'gpt-4o-mini';
const HF='https://black-forest-labs-flux-1-schnell.hf.space';
const hits=new Map(),WINDOW=60000,LIMIT=10;

function authorized(h){
  if(!ACCESS||ACCESS.length<32||!h?.startsWith('Bearer '))return false;
  const a=Buffer.from(h.slice(7)),b=Buffer.from(ACCESS);
  return a.length===b.length&&crypto.timingSafeEqual(a,b);
}

const server=http.createServer(async(req,res)=>{
  const origin=req.headers.origin||'',cors={};
  if(ORIGIN&&origin===ORIGIN){
    cors['Access-Control-Allow-Origin']=ORIGIN;
    cors['Access-Control-Allow-Headers']='Content-Type, Authorization';
    cors['Access-Control-Allow-Methods']='GET, POST, OPTIONS';
    cors.Vary='Origin';
  }
  const send=(n,d)=>{
    res.writeHead(n,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...cors});
    res.end(JSON.stringify(d));
  };
  if(ORIGIN&&origin&&origin!==ORIGIN)return send(403,{error:'Origin not allowed.'});
  if(req.method==='OPTIONS'){
    if(!ORIGIN||origin!==ORIGIN)return send(403,{error:'Origin not allowed.'});
    res.writeHead(204,cors);return res.end();
  }
  if(req.method==='GET'&&req.url==='/health')return send(200,{
    ok:true,service:'mrai-secure-image-chat-proxy',
    accessControlConfigured:!!(ORIGIN&&ACCESS.length>=32),
    chatProviderConfigured:!!API_KEY,
    imageProvider:'Hugging Face FLUX.1 Schnell (public demo; quota/queue may apply)'
  });
  if(!req.url.startsWith('/api/'))return send(404,{error:'Not found.'});
  if(!ORIGIN)return send(503,{error:'Set ALLOWED_ORIGIN in server environment.'});
  if(!authorized(req.headers.authorization))return send(401,{error:'Access denied. Check the M.R AI access token.'});

  const ip=req.socket.remoteAddress||'unknown',now=Date.now();
  const recent=(hits.get(ip)||[]).filter(t=>now-t<WINDOW);
  if(recent.length>=LIMIT)return send(429,{error:'Rate limit exceeded.'});
  recent.push(now);hits.set(ip,recent);

  if(req.method==='GET'&&req.url==='/api/local-media/status')
    return send(200,{configured:false,connected:false,message:'Local ComfyUI is not configured.'});
  if(req.method!=='POST'||!['/api/chat','/api/media/image'].includes(req.url))
    return send(503,{error:'This endpoint is not enabled in this phase.'});
  if(!String(req.headers['content-type']||'').toLowerCase().includes('application/json'))
    return send(415,{error:'Content-Type must be application/json.'});

  try{
    let raw='';
    for await(const chunk of req){
      raw+=chunk;
      if(Buffer.byteLength(raw)>32768)return send(413,{error:'Request too large.'});
    }
    const input=JSON.parse(raw||'{}');

    if(req.url==='/api/media/image'){
      const prompt=typeof input.prompt==='string'?input.prompt.trim():'';
      if(!prompt||prompt.length>6000)return send(400,{error:'Prompt must contain 1–6000 characters.'});
      const validSize=v=>Number.isInteger(Number(v))&&Number(v)>=256&&Number(v)<=2048&&Number(v)%32===0;
      const width=validSize(input.width)?Number(input.width):1024;
      const height=validSize(input.height)?Number(input.height):1024;

      const sub=await fetch(`${HF}/gradio_api/call/infer`,{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({data:[prompt,0,true,width,height,4]}),
        signal:AbortSignal.timeout(30000)
      });
      const sd=await sub.json().catch(()=>({}));
      if(!sub.ok||!sd.event_id)return send(502,{error:'FLUX queue is unavailable. Try again later.'});

      const poll=await fetch(`${HF}/gradio_api/call/infer/${encodeURIComponent(sd.event_id)}`,{
        headers:{Accept:'text/event-stream'},signal:AbortSignal.timeout(180000)
      });
      if(!poll.ok)return send(502,{error:'Could not read FLUX result.'});
      const stream=await poll.text();
      let eventName='',resultData=null,remoteError=false;
      for(const line of stream.split(/\\r?\\n/)){
        if(line.startsWith('event:'))eventName=line.slice(6).trim();
        else if(line.startsWith('data:')&&eventName==='complete'){
          try{resultData=JSON.parse(line.slice(5).trim());}catch{}
        }else if(line.startsWith('data:')&&eventName==='error')remoteError=true;
      }
      if(remoteError)return send(502,{error:'FLUX could not generate this image. The public demo may be busy.'});
      const item=Array.isArray(resultData)?resultData[0]:null;
      let imageUrl=typeof item==='string'?item:(item?.url||'');
      if(!imageUrl&&item?.path)imageUrl=item.path.startsWith('http')?item.path:`${HF}/file=${item.path}`;
      if(!imageUrl)return send(502,{error:'FLUX returned no downloadable image. Please try again.'});
      const file=await fetch(imageUrl,{signal:AbortSignal.timeout(30000)});
      if(!file.ok)return send(502,{error:'Could not download the generated image from FLUX.'});
      const type=file.headers.get('content-type')||'image/webp';
      const bytes=Buffer.from(await file.arrayBuffer());
      if(!bytes.length||bytes.length>20*1024*1024)return send(502,{error:'Generated image is empty or too large.'});
      res.writeHead(200,{'Content-Type':type,'Content-Length':bytes.length,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...cors});
      return res.end(bytes);
    }

    if(!API_KEY)return send(503,{error:'Chat provider is not configured. No paid API has been activated.'});
    if(typeof input.message!=='string'||!input.message.trim()||input.message.length>12000)
      return send(400,{error:'A message between 1 and 12000 characters is required.'});
    const history=Array.isArray(input.history)?input.history.slice(-8)
      .filter(x=>x&&['user','ai','assistant'].includes(x.role)&&typeof x.text==='string')
      .map(x=>({role:x.role==='ai'?'assistant':x.role,content:x.text.slice(0,1800)})):[];
    const upstream=await fetch(`${API_BASE}/chat/completions`,{
      method:'POST',headers:{Authorization:`Bearer ${API_KEY}`,'Content-Type':'application/json'},
      body:JSON.stringify({model:MODEL,messages:[
        {role:'system',content:`You are M.R AI. Respond in language code ${String(input.language||'en').slice(0,12)} unless requested otherwise.`},
        ...history,{role:'user',content:input.message}
      ],temperature:.4}),signal:AbortSignal.timeout(40000)
    });
    const data=await upstream.json().catch(()=>({}));
    if(!upstream.ok)return send(502,{error:data?.error?.message||'Model provider request failed.'});
    const reply=data?.choices?.[0]?.message?.content;
    if(typeof reply!=='string'||!reply.trim())return send(502,{error:'Model provider returned no text.'});
    return send(200,{reply:reply.trim(),model:MODEL});
  }catch(e){
    console.error(e);
    return send(502,{error:e.name==='TimeoutError'?'Remote model timed out.':'Remote model service unavailable.'});
  }
});
server.listen(PORT,()=>console.log(`M.R AI secure image/chat proxy listening on ${PORT}`));
