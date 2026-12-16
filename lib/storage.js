import {randomUUID} from 'node:crypto'
export function store(url,token){
 async function redis(...command){
  const r=await fetch(url,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(command),signal:AbortSignal.timeout(6500)})
  if(!r.ok)throw Error('Storage unavailable')
  const {result,error}=await r.json()
  if(error)throw Error('Storage command failed')
  return result
 }
 const key=k=>'mitti:'+k
 function parts(k){const i=k.lastIndexOf('/');return [key(k.slice(0,i)),k.slice(i+1)]}
 return {
  async allow(id,max,seconds=60){
   const k=key('limit:'+id+':'+Math.floor(Date.now()/1000/seconds))
   return await redis('EVAL',"local n=redis.call('incr',KEYS[1]); if n==1 then redis.call('expire',KEYS[1],ARGV[1]) end; return n",1,k,seconds+5)<=max
  },
  async get(k){
   if(k.startsWith('audio/')){
    const raw=await redis('HGET',...parts(k))
    if(!raw)return null
    const {audio,httpMetadata}=JSON.parse(raw)
    return {body:Buffer.from(audio,'base64'),httpMetadata}
   }
   const raw=await redis('GET',key(k))
   if(!raw)return null
   const {etag,value}=JSON.parse(raw)
   return {etag,json:async()=>JSON.parse(value)}
  },
  async put(k,value,opt={}){
   if(k.startsWith('audio/'))return redis('HSET',...parts(k),JSON.stringify({audio:Buffer.from(value).toString('base64'),httpMetadata:opt.httpMetadata}))
   const raw=JSON.stringify({etag:randomUUID(),value})
   if(opt.onlyIf?.etagMatches)return redis('EVAL',"local prev=redis.call('get',KEYS[1]); if prev and cjson.decode(prev).etag==ARGV[1] then return redis.call('set',KEYS[1],ARGV[2]) end; return 0",1,key(k),opt.onlyIf.etagMatches,raw)
   const ttl=k.startsWith('sessions/')?86400:k.startsWith('tries/')?600:0
   return redis('SET',key(k),raw,...ttl?['EX',ttl]:[],...opt.onlyIf?['NX']:[])
  },
  delete:k=>k.startsWith('audio/')?redis('HDEL',...parts(k)):redis('DEL',key(k)),
  async list({prefix}){
   const [group,start]=parts(prefix)
   return {objects:(await redis('HKEYS',group)).filter(n=>n.startsWith(start)).map(n=>({key:prefix.slice(0,prefix.lastIndexOf('/')+1)+n}))}
  }
 }
}
