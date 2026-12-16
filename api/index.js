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
 if(!key)return json({error:'access'},503)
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
  if(!ext||blob.size<128||blob.size>2000000)return json({error:'input'},400)
  route='speech-to-text'
  body=new FormData()
  body.append('file',blob.slice(0,blob.size,blob.type.split(';')[0]),'turn.'+ext)
  body.append('model','saaras:v4')
  body.append('mode','transcribe')
  body.append('language_code','en-IN')
 }
 if(!await db.allow('voice:daily',Number(env.VOICE_DAILY_LIMIT||500),86400))return json({},429)
 const request=()=>fetch('https://api.sarvam.ai/'+route,{method:'POST',headers,body,signal:AbortSignal.timeout(action==='listen'?8500:15000)})
 let result=await request()
 // Only retry a rejected request, never a valid or billable response.
 if(action==='listen'&&[400,404,422].includes(result.status)){
  const failure=await result.text()
  if(!/invalid audio|empty audio|unsupported file|decode audio/i.test(failure)){
   body.set('model','saaras:v3')
   result=await request()
  }
 }
 if(!result.ok){
  const status=result.status
  const error=[401,402,403].includes(status)?'access':status===429?'limit':[400,413,415,422].includes(status)?'input':'service'
  console.warn('Speech request failed',action,status,error)
  return json({error},error==='limit'?429:502)
 }
 const data=await result.json()
 if(action==='listen')return json({text:typeof data.transcript==='string'?data.transcript.trim():'',language:data.language_code})
 if(!data.audios?.[0])return json({},502)
 return new Response(Buffer.from(data.audios[0],'base64'),{headers:{'Content-Type':'audio/wav','Cache-Control':'no-store'}})
}
export default {async fetch(req){
 const {UPSTASH_REDIS_REST_URL:url,UPSTASH_REDIS_REST_TOKEN:token}=process.env
 try{return await handle(req,process.env,url&&token?store(url,token):null)}
 catch(e){return json({},e instanceof SyntaxError?400:503)}
}}
