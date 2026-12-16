import assert from 'node:assert/strict'
import {handle} from './api/index.js'
import {store} from './lib/storage.js'
const env={SARVAM_API_KEY:'test-only'},db={allow:async()=>true}
const post=(action,body,storage=db)=>handle(new Request('http://localhost/api?action='+action,{method:'POST',headers:{'x-sprout':'1'},body}),env,storage)
assert.equal((await post('speech','{}',null)).status,503)
assert.equal((await post('listen','x')).status,400)
assert.equal((await post('speech','{}',{allow:async()=>false})).status,429)
for(const lang of ['te','ta','en']){
 global.fetch=async(url,opt)=>{
  assert.equal(JSON.parse(opt.body).language_code,lang+'-IN')
  return Response.json({audios:['YWJj']})
 }
 assert.equal(await (await post('speech',JSON.stringify({lang,text:'test'}))).text(),'abc')
}
global.fetch=async(url,opt)=>{
 assert.equal(opt.body.get('file').size,256)
 assert.equal(opt.body.get('language_code'),'en-IN')
 assert.equal(opt.body.get('mode'),'transcribe')
 return Response.json({transcript:'வணக்கம்'})
}
assert.equal((await (await post('listen',new Blob([new Uint8Array(256)],{type:'audio/webm'}))).json()).text,'வணக்கம்')
const redis=store('mock','mock')
let record
global.fetch=async(url,opt)=>{
 const [cmd,key,field,value]=JSON.parse(opt.body)
 assert.equal(key,'mitti:audio/test')
 if(cmd==='HSET')record=value
 return Response.json({result:cmd==='HKEYS'?['0-1']:record})
}
await redis.put('audio/test/0-1',Buffer.from('audio'),{httpMetadata:{contentType:'audio/webm'}})
assert.equal((await redis.get('audio/test/0-1')).body.toString(),'audio')
assert.equal((await redis.list({prefix:'audio/test/'})).objects[0].key,'audio/test/0-1')
console.log('Mocked trilingual voice, limits and Redis audio checks passed')
const recording=new Blob([new Uint8Array(6400)],{type:'audio/wav'})
let models=[]
global.fetch=async(url,{body})=>{
 models.push(body.get('model'))
 assert.equal(body.get('file').name,'turn.wav')
 return models.length===1?Response.json({message:'unsupported model'},{status:422}):Response.json({transcript:' Hello '})
}
assert.equal((await (await post('listen',recording)).json()).text,'Hello')
assert.deepEqual(models,['saaras:v4','saaras:v3'])
for(const [status,expected] of [[401,'access'],[402,'access'],[429,'limit'],[500,'service'],[415,'input']]){
 global.fetch=async()=>new Response('',{status})
 assert.equal((await (await post('listen',recording)).json()).error,expected)
}
console.log('Backup recognition and provider error mapping passed')
