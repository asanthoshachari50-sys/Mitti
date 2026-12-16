import account from '../lib/account.js'
import {store} from '../lib/storage.js'
import {createHash} from 'node:crypto'
const json=(o,status=200)=>Response.json(o,{status,headers:{'Cache-Control':'no-store'}})
export async function handle(req,env,db){
 const action=new URL(req.url).searchParams.get('action')
 const key=env.SARVAM_API_KEY
 if(action==='config')return json({accounts:!!db,voice:!!(key&&db)})
 if(req.method!=='POST'||req.headers.get('x-sprout')!=='1'||req.headers.get('sec-fetch-site')==='cross-site')return json({},403)
 if(!db)return json({error:'storage_not_configured'},503)
 const ip=req.headers.get('x-vercel-forwarded-for')||req.headers.get('x-real-ip')||'local'
 const id=createHash('sha256').update(ip).digest('hex')
 const voice=['speech','listen'].includes(action)
 if(Number(req.headers.get('content-length'))>(['listen','record'].includes(action)?2000000:8192))return json({},413)
 if(['join','login','record','speech','listen'].includes(action)&&!await db.allow(id+action,({join:8,login:30,record:25,speech:65,listen:15})[action]))return json({},429)
 if(!voice)return account.fetch(req,{BUCKET:db})
 if(!key)return json({},503)
 const headers={'api-subscription-key':key}
 let body,route
 if(action==='speech'){
  const {lang,text}=await req.json()
  if(!['en','te','ta'].includes(lang)||typeof text!=='string'||!text.trim()||text.length>300)return json({},400)
  headers['Content-Type']='application/json'
  route='text-to-speech'
  body=JSON.stringify({text,language_code:lang+'-IN',model:'bulbul:v3',speaker:'ritu',pace:0.92,output_audio_codec:'wav'})
 }else{
  const blob=await req.blob(),ext=new Map([['audio/webm','webm'],['audio/mp4','m4a'],['audio/ogg','ogg'],['audio/wav','wav']]).get(blob.type.split(';')[0])
  if(!ext||blob.size<128||blob.size>2000000)return json({},400)
  route='speech-to-text'
  body=new FormData()
  body.append('file',blob,'turn.'+ext)
  body.append('model','saaras:v4')
  body.append('mode','transcribe')
  body.append('language_code','en-IN')
 }
 if(!await db.allow('voice:daily',Number(env.VOICE_DAILY_LIMIT||500),86400))return json({},429)
 const result=await fetch('https://api.sarvam.ai/'+route,{method:'POST',headers,body,signal:AbortSignal.timeout(15000)})
 if(!result.ok)return json({},502)
 const data=await result.json()
 if(action==='listen')return json({text:data.transcript||'',language:data.language_code})
 if(!data.audios?.[0])return json({},502)
 return new Response(Buffer.from(data.audios[0],'base64'),{headers:{'Content-Type':'audio/wav','Cache-Control':'no-store'}})
}
export default {async fetch(req){
 const {UPSTASH_REDIS_REST_URL:url,UPSTASH_REDIS_REST_TOKEN:token}=process.env
 try{return await handle(req,process.env,url&&token?store(url,token):null)}
 catch(e){return json({},e instanceof SyntaxError?400:503)}
}}
