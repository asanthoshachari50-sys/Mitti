const enc=new TextEncoder,hex=a=>Array.from(new Uint8Array(a),b=>b.toString(16).padStart(2,'0')).join(''),hash=async a=>hex(await crypto.subtle.digest('SHA-256',enc.encode(a))),random=()=>hex(crypto.getRandomValues(new Uint8Array(32)))
async function derive(p,s){
 const k=await crypto.subtle.importKey('raw',enc.encode(p),'PBKDF2',false,['deriveBits'])
 return hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode(s),iterations:600000,hash:'SHA-256'},k,256))
}
const json=(data,status=200)=>Response.json(data,{status,headers:{'cache-control':'no-store'}})
export default {async fetch(req,{BUCKET:b}){
 const url=new URL(req.url),path=url.searchParams.get('action')||url.pathname.slice(1),now=Date.now()
 if(!path)return json({},404)
 if(req.method!=='POST'||req.headers.get('x-sprout')!=='1')return json({},403)
 const get=async key=>(await b.get(key))?.json(),put=(key,o,opt)=>b.put(key,JSON.stringify(o),opt)
 if(path==='join'||path==='login'){
 const {name,password:p}=await req.json()
 if(typeof name!=='string'||!name.trim()||name.length>42||typeof p!=='string'||p.length<6||p.length>128)return json({},400)
 const id=await hash(name.trim().normalize().toLowerCase()),key='users/'+id
 let user=await get(key)
 if(path==='join'){
 const salt=random()
 if(user||!await put(key,{salt,h:await derive(p,salt)},{onlyIf:{etagDoesNotMatch:'*'}}))return json({},409)
 }else{
 let block='tries/'+id+'/'+Math.floor(now/300000),tries=await get(block)||0
 if(tries>=10)return json({},429)
 if(await derive(p,user?.salt||random())!==user?.h){if(user)await put(block,tries+1);return json({},401)}
 }
 let token=random()
 await put('sessions/'+await hash(token),{id,expires:now+86400000})
 return json({token,state:await get('progress/'+id)||{done:[],d:0,c:0}})
 }
 const sk='sessions/'+await hash(req.headers.get('x-key')||''),session=await get(sk)
 if(!session||session.expires<now)return json({},401)
 const id=session.id
 if(path==='logout'){await b.delete(sk);return json({})}
 if(path==='save'){
 const {d,c,done}=await req.json(),ok=v=>Number.isInteger(v)&&v>=0&&v<49
 if(!ok(d)||!Number.isInteger(c)||c<0||c>3||!Array.isArray(done)||done.length>49||!done.every(ok))return json({},400)
 const key='progress/'+id
 for(let i=0;i<4;i++){
 const old=await b.get(key),merged=[...new Set([...(old?(await old.json()).done:[]),...done])]
 if(await put(key,{d,c,done:merged},{onlyIf:old?{etagMatches:old.etag}:{etagDoesNotMatch:'*'}}))return json({done:merged})
 }
 return json({},409)
 }
 if(!['list','clip','remove','record'].includes(path))return json({},404)
 const prefix='audio/'+id+'/'
 const n=url.searchParams.get('n')
 const base=/^(?:free|(?:[0-9]|[1-3][0-9]|4[0-8])-[0-3])$/
 if(path==='list'){
 if(n&&!base.test(n))return json({},400)
 const names=[]
 let cursor
 do{
 const page=await b.list({prefix:prefix+(n||''),cursor})
 for(const x of page.objects)names.push(x.key.slice(prefix.length))
 cursor=page.truncated?page.cursor:undefined
 }while(cursor)
 return json(names)
 }
 if(path==='record'?!base.test(n):!(/^(?:free|(?:[0-9]|[1-3][0-9]|4[0-8])-[0-3])(?:_[0-9]{13}_[a-f0-9]{16})?$/.test(n)))return json({},400)
 const key=prefix+n
 if(path==='remove'){await b.delete(key);return json({})}
 if(path==='record'){
 const mime=req.headers.get('content-type')?.split(';')[0]
 if(!['audio/webm','audio/mp4','audio/ogg','audio/wav'].includes(mime)||Number(req.headers.get('content-length')||0)>2000000)return json({},400)
 const bytes=await req.arrayBuffer()
 if(!bytes.byteLength||bytes.byteLength>2000000)return json({},400)
 const name=n+'_'+now+'_'+random().slice(0,16)
 await b.put(prefix+name,bytes,{httpMetadata:{contentType:mime}})
 return json({name})
 }
 const obj=await b.get(key)
 return obj?new Response(obj.body,{headers:{'content-type':obj.httpMetadata.contentType,'cache-control':'no-store','x-content-type-options':'nosniff'}}):json({},404)
}}
