import worker from './lib/account.js';import fs from 'node:fs'
import assert from 'node:assert/strict'
import vm from 'node:vm'
let data=new Map(),i=0
const BUCKET={get:k=>data.get(k),delete:k=>data.delete(k),list:({prefix})=>({objects:[...data.values()].filter(v=>v.key.startsWith(prefix))}),put(k,body,opt){if(opt?.onlyIf?.etagDoesNotMatch&&data.has(k))return null;let v={key:k,body,etag:String(++i),httpMetadata:opt?.httpMetadata,json:()=>JSON.parse(body)};data.set(k,v);return v}}
async function post(path,token='',obj={},status=200){
let audio=obj instanceof Blob
let req=new Request('https://example.org/'+path,{method:'POST',headers:{'x-key':token,'x-sprout':'1',...audio?{'content-length':obj.size}:{}},body:audio?obj:JSON.stringify(obj)})
let res=await worker.fetch(req,{BUCKET})
assert.equal(res.status,status,path)
return res.headers.get('content-type').startsWith('audio')?res.text():res.json()
}
const a={name:'A',password:'abcdef'},b={...a,name:'B'}
let {token,state}=await post('join','',a)
await post('join','',a,409)
await post('login','',{...a,password:'aaaaaa'},401)
const doc=fs.readFileSync('public/index.html','utf8')
let elements={},context=vm.createContext({window:{},document:{documentElement:{},getElementById:id=>elements[id]??={querySelector:()=>({})}},scrollTo(){},post,session:token,initial:state})
const run=s=>vm.runInContext(s,context)
run(doc.split('<script>')[1].split('</script>')[0])
run("token=session;state=initial;openWeek=0;api=(path,x)=>post(path,token,x);go('home');go('lesson')")
for(let d=0;d<49;d++){
assert.equal(run('state.d'),d)
for(let c=0;c<4;c++){
assert.equal(run('state.c'),c)
assert.ok(run('rows[state.d].length===10'))
await run('move(state.d,(state.c+1)%4,state.c===3)')
}
if(d===6){
assert.equal((await post('login','',a)).state.d,7)
let other=await post('join','',b)
assert.deepEqual(other.state,{d:0,c:0,done:[]})
const save=async(n,label)=>(await post('record?n='+n,token,new Blob([label],{type:'audio/webm'}))).name
const first=await save('0-0','one'),second=await save('0-0','two'),free=await save('free','three')
assert.notEqual(first,second)
const again=(await post('login','',a)).token
assert.deepEqual(await post('list?n=0-0',again),[first,second])
assert.equal(await post('clip?n='+first,again),'one')
assert.equal(await post('clip?n='+second,again),'two')
assert.equal(await post('clip?n='+free,again),'three')
await run("screen='library';library()")
assert.ok(elements.list.innerHTML.includes(first)&&elements.list.innerHTML.includes(free))
assert.deepEqual(await post('list',other.token),[])
await post('clip?n='+first,other.token,{},404)
await post('remove?n='+first,again)
assert.deepEqual(await post('list',token),[second,free])
await post('clip?n='+first,token,{},404)
}
run("go('lesson');language()")
}
assert.equal(run('state.done.length'),49)
await post('logout',token)
await post('list',token,{},401)
console.log('Passed 49 days, 196 cards, isolation, authentication, audio storage, logout')
run("token='';started=false;lang='en';person='Ravi';state={d:0,c:0,done:[]};go('home')")
assert.equal(elements.hello.textContent,'Hi, Ravi!')
const lines=[]
context.window.speechSynthesis={cancel(){},getVoices(){return [{lang:'te-IN'},{lang:'en-IN'}]},speak(u){lines.push([u.lang,u.text]);u.onstart();u.onend()}}
context.SpeechSynthesisUtterance=class{constructor(text){this.text=text}}
run("lang='te';tap()")
assert.equal(lines.filter(x=>x[1]==='Hello').length,2)
assert.ok(lines.some(x=>x[0]==='te-IN'&&x[1].includes('నమస్కారం')))
assert.ok(lines.some(x=>x[0]==='te-IN'&&x[1].includes('అనండి')))
assert.equal(run('started'),true)
console.log('Guest greeting and simulated English/Telugu speech sequence passed')
context.window.speechSynthesis.getVoices=()=>['en','ta','te'].map(l=>({lang:l+'-IN'}))
for(const l of ['ta','en','te']){
 run("language('"+l+"')")
 for(let d=0;d<49;d++)for(let c=0;c<4;c++){
  lines.length=0
  run('state.d='+d+';state.c='+c+';tap()')
  assert.ok(lines.every(([code,text])=>text&&!text.includes('undefined')&&[l+'-IN','en-IN'].includes(code)))
  assert.equal(lines.filter(x=>x[1]===run('card(current())')).length,2)
  if(l!=='en')assert.ok(lines.some(x=>x[0]===l+'-IN'&&x[1].includes(run('card(current(),true)'))))
 }
}
console.log('All 588 guided practice sequences passed with simulated speech')
