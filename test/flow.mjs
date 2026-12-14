import test from 'node:test'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import http from 'node:http'
const script=fileURLToPath(new URL('../server.mjs',import.meta.url))
const photo='data:image/jpeg;base64,/9j/AAAA'
async function start(t,env={}){
 const data=mkdtempSync(join(tmpdir(),'orchard-'))
 const child=spawn(process.execPath,[script],{windowsHide:true,env:{...process.env,DATA_DIR:data,PORT:'0',NODE_ENV:'test',HOST:'127.0.0.1',AI_KEY:'',...env}})
 t.after(()=>child.kill())
 const [line]=await once(child.stdout,'data'),base=line.toString().match(/http:\/\/127.0.0.1:\d+/)[0]
 const request=async(token,path,b={},expected=200)=>{
   const res=await fetch(base+'/api/'+path,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(b)})
   const v=await res.json()
   if(expected)assert.equal(res.status,expected,path+': '+v.error)
   return v
 }
 return async(login,role)=>{
  const {token}=await request('','login',{login,role})
  return (...args)=>request(token,...args)
 }
}
const spec=()=>({name:'测试任务',note:'',items:[1,2],stores:[0],due:Date.now()+60000,minutes:60,limit:1})
test('发布快照、调店、跨门店权限、并发去重、逐项验收和整改',async t=>{
 const login=await start(t)
 const a=await login('admin','admin'),d=await login('super1','super'),d2=await login('super2','super'),s=await login('store1','store'),s2=await login('staff1','store'),other=await login('store2','store')
 await a('publish',spec(),403)
 await d2('publish',spec(),403)
 const {id:task}=await d('publish',spec())
 let state=await a('state')
 await a('save',{item:{...state.items.find(v=>v.id===1),name:'新名称'}})
 await a('assign',{before:state.owners,to:1,ids:[0]})
 await d('publish',spec(),403)
 assert.equal((await s('state')).tasks[0].items[0].name,'团购提货区陈列检查')
 assert.equal((await other('state')).tasks.length,0)
 let b={task,item:1,photo}
 await other('submit',b,403)
 const both=await Promise.all([s('submit',b,0),s2('submit',b,0)])
 assert.equal(both.filter(v=>v.id).length,1)
 const id=both.find(v=>v.id).id
 await d2('photo',{id},403)
 await other('photo',{id},403)
 assert.equal((await d('photo',{id})).url,photo)
 const rev={id,pass:false,comment:'补齐',score:5}
 await d2('review',rev,403)
 await d('review',{...rev,score:0},400)
 await d('review',rev)
 await d('review',rev,409)
 const second=await s('submit',b)
 await d('review',{...rev,id:second.id,pass:true,score:9})
 await s('submit',b,409)
 await s('submit',{...b,item:2})
 const reports=(await s2('state')).tasks[0].reports
 assert.deepEqual(reports.map(v=>v.review?.score),[5,9,undefined])
 assert.equal((await d2('state')).tasks.length,0)
 assert.equal((await d('state')).tasks.length,1)
 await d2('publish',spec())
})
test('超时拒收、整改另计时、次数用尽锁定',async t=>{
 const login=await start(t),d=await login('super1','super'),s=await login('store1','store')
 const {id:task}=await d('publish',{...spec(),due:Date.now()+650})
 const {id}=await s('submit',{task,item:1,photo})
 await new Promise(resolve=>setTimeout(resolve,720))
 await s('submit',{task,item:2,photo},409)
 await d('review',{id,pass:false,score:8,comment:'重拍'})
 const next=await s('submit',{task,item:1,photo})
 await d('review',{id:next.id,pass:false,score:9,comment:'仍未通过'})
 await s('submit',{task,item:1,photo},409)
})
test('本地模型替身验证样图配对、失败重试及初评回传',async t=>{
 let count=0
 const model=http.createServer(async(req,res)=>{
   let s='';for await(const c of req)s+=c
   const content=JSON.parse(s).messages[0].content
   assert.equal(content.filter(c=>c.image_url).length,3)
   assert.ok(content[1].text.includes('正确样图'))
   assert.ok(content[3].text.includes('缺失样图'))
   const result={score:9,reason:'测试',suggestion:'建议',checks:Array(3).fill({result:'符合',evidence:'测试证据'})}
   res.end(JSON.stringify({choices:[{message:{content:count++?JSON.stringify(result):'invalid'}}]}))
 })
 model.listen(0,'127.0.0.1');await once(model,'listening');t.after(()=>model.close())
 const login=await start(t,{AI_URL:'http://127.0.0.1:'+model.address().port,AI_MODEL:'fixture',AI_KEY:'test',WATERMARK:'off'})
 const a=await login('admin','admin'),d=await login('super1','super'),s=await login('store1','store')
 let item=(await a('state')).items.find(v=>v.id===1)
 item.refs=['正确样图','缺失样图','备用'].map((note,i)=>({url:photo,note,bad:i===1,main:i!==2}))
 await a('save',{item})
 const {id:task}=await d('publish',spec())
 const {id}=await s('submit',{task,item:1,photo})
 async function wait(state){
   for(let i=0;i<50;i++){
     const r=(await s('state')).tasks[0].reports
     assert.equal(r.length,1)
     if(r[0].aiState===state)return r[0]
     await new Promise(resolve=>setTimeout(resolve,50))
   }
   assert.fail(state)
 }
 await wait('error');await d('retry',{id});assert.equal((await wait('done')).ai.score,9)
})

test('仅总部可测试视觉连接，鉴权错误不泄漏密钥或服务端响应，正确时间才确认成功',async t=>{
 let status=401,stamp='NONE'
 const model=http.createServer(async(req,res)=>{
   for await(const chunk of req){}
   res.writeHead(status,{'Content-Type':'application/json'})
   res.end(JSON.stringify(status===401?{detail:'private-response-text'}:{choices:[{message:{content:stamp}}]}))
 })
 model.listen(0,'127.0.0.1');await once(model,'listening');t.after(()=>model.close())
 const login=await start(t,{AI_URL:'http://127.0.0.1:'+model.address().port,AI_MODEL:'fixture',AI_KEY:'private-test-key',WATERMARK:'on'})
 const a=await login('admin','admin'),s=await login('store1','store')
 await s('probe',{},403)
 const denied=await a('probe')
 assert.equal(denied.ok,false)
 assert.match(denied.message,/401/)
 assert.doesNotMatch(JSON.stringify(denied),/private-/)
 status=200
 assert.equal((await a('probe')).ok,false)
 stamp='2026-12-14 12:01'
 assert.equal((await a('probe')).ok,true)
 const v=await s('state')
 assert.ok(v.watermark)
 assert.doesNotMatch(JSON.stringify(v),/private-/)
})
