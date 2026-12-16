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
let elements={},context=vm.createContext({Blob,clearInterval,window:{},document:{documentElement:{},getElementById:id=>elements[id]??={querySelector:()=>({})}},scrollTo(){},post,session:token,initial:state})
const run=s=>vm.runInContext(s,context)
run(doc.split('<script>')[1].split('</script>')[0])
run("token=session;state=initial;api=(path,x)=>post(path,token,x);screen='home';tutor();const realPrompt=promptWord;promptWord=()=>{}")
for(let d=0;d<49;d++){
assert.equal(run('state.d'),d)
for(let c=0;c<4;c++){
assert.equal(run('state.c'),c)
assert.ok(run('rows[state.d].length===10'))
await run('forward(turn,true)')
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
run("screen='home';render()")
}
assert.equal(run('state.done.length'),49)
await post('logout',token)
await post('list',token,{},401)
console.log('Passed 49 days, 196 cards, isolation, authentication, audio storage, logout')
run("token='';person='Ravi';state={d:0,c:0,done:[]};screen='home';tutor()")
assert.equal(elements.english.textContent,'Hello')
const lines=[]
context.window.speechSynthesis={cancel(){},getVoices(){return [{lang:'te-IN'},{lang:'en-IN'}]},speak(u){lines.push([u.lang,u.text]);u.onstart();u.onend()}}
context.SpeechSynthesisUtterance=class{constructor(text){this.text=text}}
run("say(scriptFor(current(),true))")
assert.equal(lines.filter(x=>x[1]==='Hello').length,2)
assert.ok(lines.some(x=>x[0]==='te-IN'&&x[1].includes('నమస్కారం')))
assert.ok(lines.some(x=>x[0]==='te-IN'&&x[1].includes('అనండి')))

console.log('Guest greeting and simulated English/Telugu speech sequence passed')
assert.ok(!elements.tools.innerHTML.includes('<select'))
for(let d=0;d<49;d++)for(let c=0;c<4;c++){
 lines.length=0
 run('state.d='+d+';state.c='+c+';say(scriptFor(current(),false))')
 assert.ok(lines.every(([code,text])=>text&&!text.includes('undefined')&&['en-IN','te-IN'].includes(code)))
 assert.equal(lines.filter(x=>x[1]===run('card(current())')).length,2)
 assert.ok(lines.some(x=>x[0]==='te-IN'&&x[1].includes(run('card(current(),true)'))))
 assert.ok(!/[ఀ-౿]/.test(elements.caption.textContent))
}
console.log('196 bilingual prompts with English interface passed')
assert.equal(run('detector()(3000,0)'),'quiet')
run('var sample=detector()')
for(const [ms,power,outcome] of [[2890,.06,'wait'],[2970,.07,'wait'],[3040,.06,'talking'],[4850,.08,'talking'],[5700,0,'talking'],[5920,0,'answer']]){
 assert.equal(run('sample('+ms+','+power+')'),outcome)
}
console.log('Silence, late onset and sentence completion passed')
let clock=0,volume=0,interval,stopped=false
const track={enabled:true,stop(){stopped=true}}
const fakeStream={getTracks:()=>[track],getAudioTracks:()=>[track]}
Object.assign(context,{
 navigator:{mediaDevices:{getUserMedia:async()=>fakeStream}},
 AudioContext:class{
 state='running'
 async resume(){}
 async close(){}
 createAnalyser(){return {getFloatTimeDomainData:a=>a.fill(volume)}}
 createMediaStreamSource(){return {connect(){}}}
 },
 performance:{now:()=>clock},
 setInterval(fn){interval=fn;return fn},
 clearInterval(){interval=null},
 setTimeout(fn){fn()}
})
run("promptWord=realPrompt;state={d:0,c:0,done:[]};intro=true;screen='home';tutor()")
await run('beginTalk()')
const tick=(ms,v=0)=>{volume=v;for(let i=0;i<ms;i+=35){clock+=35;interval?.()}}
assert.equal(track.enabled,true)
tick(2940)
assert.ok(!lines.some(x=>x[1].includes('try together')))
tick(105)
assert.ok(lines.some(x=>x[1].includes('try together')))
tick(3900,.07)
assert.equal(run('state.c'),0)
tick(1200)
assert.equal(run('state.c'),1)
assert.equal(elements.english.textContent,'Morning')
tick(6300)
assert.equal(elements.english.textContent,'Good morning!')
tick(6300)
assert.ok(stopped&&!interval&&!run('active'))
console.log('Hands-free retry, long response, automatic advance and idle mic release passed')
// Every lesson answer must win over homonymous commands.
for(let d=0;d<49;d++)for(let c=0;c<4;c++){
 const key=d+'-'+c
 assert.equal(run("compareReply('"+key+"',card('"+key+"')).kind"),'match',key)
 if(c<2)assert.ok(run('cues['+d+']['+c+']'))
}
assert.equal(run("compareReply('0-2','good evening').focus"),'morning')
assert.equal(run("compareReply('0-2','good').focus"),'morning')
assert.equal(run("compareReply('0-0','HELLO!').kind"),'match')
assert.equal(run("compareReply('0-0','...').kind"),'empty')
assert.equal(run("compareReply('2-3','My name is Priya').kind"),'match')
assert.equal(run("compareReply('0-0','pause').kind"),'pause')
run("cloud=true;checkVoice=true;state={d:0,c:0,done:[]};active=true;window.last=[];say=(lines,done)=>{window.last=lines;done?.()};listen=()=>{};api=async()=>({text:'Yellow'})")
for(let attempts=0;attempts<3;attempts++){
 await run("respond(turn,false,{})")
 assert.equal(run('current()'),'0-0')
 assert.equal(run("window.last.some(x=>x[1].includes('నమస్కారం'))"),true)
 assert.equal(run("window.last.some(x=>x[1]==='Hello')"),true)
 assert.equal(run('slow'),true)
 assert.ok(elements.feedback.textContent.includes('Yellow'))
}
await run("api=async()=>({text:'Hello!'});respond(turn,false,{})")
assert.equal(run('current()'),'0-1')
assert.equal(run('slow'),false)
await run("api=async()=>({text:''});respond(turn,false,{})")
assert.equal(run('current()'),'0-1')
await run("api=async()=>{throw Error('offline')};respond(turn,false,{})")
assert.equal(run('active'),false)
assert.equal(run('current()'),'0-1')
console.log('All targets, command collisions, repeated incorrect replies, Telugu coaching and failed recognition passed')
const sampleClip=run("wav(Float32Array.from({length:48000},(_,i)=>.03*Math.sin(i*2*Math.PI*440/48000)),48000)")
const bytes=Buffer.from(await sampleClip.arrayBuffer())
assert.equal(bytes.toString('ascii',0,4),'RIFF')
assert.equal(bytes.readUInt32LE(24),16000)
assert.equal(bytes.readUInt16LE(22),1)
assert.equal(bytes.readUInt16LE(34),16)
assert.equal(bytes.length,32044)
assert.equal(run('wav(new Float32Array(16000),16000)'),null)
run("uncertain(turn,'limit')")
assert.match(elements.feedback.textContent,/limit/)
assert.equal(elements.unchecked.hidden,false)
assert.equal(run('current()'),'0-1')
console.log('PCM conversion, silence rejection and English error feedback passed')
