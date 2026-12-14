import http from 'node:http'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync,mkdirSync,existsSync } from 'node:fs'
import { randomBytes,randomUUID,scryptSync,timingSafeEqual } from 'node:crypto'

import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { parseEnv } from 'node:util'
const root=fileURLToPath(new URL('.',import.meta.url))
const startup={...process.env}
const envPath=join(root,'.env')
if(existsSync(envPath))process.loadEnvFile(envPath)
const readSettings=()=>({...existsSync(envPath)?parseEnv(readFileSync(envPath,'utf8')):{},...startup})
const ai=await import('./vision.mjs')
const data=process.env.DATA_DIR||join(root,'data')
mkdirSync(data,{recursive:true})
const db=new DatabaseSync(join(data,'app.sqlite'))
const get=(sql,...args)=>db.prepare(sql).get(...args)
const all=(sql,...args)=>db.prepare(sql).all(...args)
const run=(sql,...args)=>db.prepare(sql).run(...args)
db.exec(`PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS meta(key TEXT PRIMARY KEY,value TEXT);
CREATE TABLE IF NOT EXISTS templates(id INTEGER PRIMARY KEY, body TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS tasks(id INTEGER PRIMARY KEY, owner INTEGER, body TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS reports(id INTEGER PRIMARY KEY,task INTEGER,store INTEGER,item INTEGER,round INTEGER,body TEXT NOT NULL,photo BLOB NOT NULL, UNIQUE(task,store,item,round));
CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY,recipient TEXT,task INTEGER,store INTEGER,item INTEGER,at INTEGER,title TEXT,seen INTEGER DEFAULT 0);
CREATE INDEX IF NOT EXISTS inbox ON messages(recipient,id);`)
const regions=['城东','城南','城西','城北','高新'], supervisors=['林晓','周恒','陈安','赵宁','许悦']
const stores=regions.flatMap((zone,i)=>['滨河','星辰','花园','新城','湖畔','云景','朝阳','锦绣'].map((s,j)=>({id:i*8+j,code:'MD'+String(i*8+j+1).padStart(3,'0'),name:zone+s+'店',zone})))
const str=JSON.stringify
const owners=()=>JSON.parse(get("SELECT value FROM meta WHERE key='owners'").value)
function tx(fn){db.exec('BEGIN IMMEDIATE');try{const v=fn();db.exec('COMMIT');return v}catch(e){db.exec('ROLLBACK');throw e}}
if(!get("SELECT 1 FROM meta WHERE key='owners'"))tx(()=>{
  run('INSERT INTO meta VALUES (?,?)','owners',str(stores.map(s=>Math.floor(s.id/8))))
  const seed=[['团购提货区陈列检查','商品陈列','展示板完整展示两张宣传图片\n鸡蛋、蓝莓、醪糟齐全，陈列饱满\n团购专区横幅清晰可见'],['水果堆头陈列检查','商品陈列','商品无明显空位\n商品与价签对应'],['收银台卫生检查','门店卫生','台面无杂物、污渍\n工具摆放整齐']]
  seed.forEach(([name,cat,rules],i)=>run('INSERT INTO templates VALUES (?,?)',i+1,str({id:i+1,name,cat,rules,refs:[],guide:'正面拍摄，确保检查区域完整入镜。',state:'启用',prompt:'逐条评估现场照片，对无法确认的内容明确说明，给出1到10分及整改建议。',version:1})))
})
const accountPath=join(data,'users.json')
const local=!existsSync(accountPath)
if(local && (process.env.HOST && process.env.HOST!=='127.0.0.1'||process.env.NODE_ENV==='production')) throw Error('请先配置 data/users.json，体验账号仅可在本机使用')
const users=local?[{login:'admin',role:'admin',name:'总部管理员'},...supervisors.map((name,i)=>({login:'super'+(i+1),role:'super',name,index:i})),...stores.map(s=>({login:'store'+(s.id+1),name:s.name+' · 店员',role:'store',index:s.id})),{login:'staff1',role:'store',index:0,name:'城东滨河店 · 店长'}]:JSON.parse(readFileSync(accountPath,'utf8'))
const publicUser=({login,name,index,role})=>({login,name,index,role})
const sessions=new Map(), attempts=new Map()
let revision=randomUUID()
function check(ok,msg='无权执行此操作',status=403){if(!ok)throw Object.assign(Error(msg),{status})}
const valid=(s,len=1000)=>typeof s==='string'&&s.trim()&&s.length<=len
const integer=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b
const jpeg=url=>typeof url==='string'&&url.length<=4500000&&/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/=]+$/.test(url)
const unique=ids=>Array.isArray(ids)&&ids.length&&ids.every(Number.isSafeInteger)&&ids.length===new Set(ids).size
const parse=r=>JSON.parse(r.body)
const template=id=>{let r=get('SELECT body FROM templates WHERE id=?',id);check(r,'找不到质检项',404);return parse(r)}
function validate(x){
  check(Number.isSafeInteger(x.id)&&valid(x.name,60)&&['门店卫生','商品陈列','营销执行','门店形象'].includes(x.cat)&&['启用','停用','草稿'].includes(x.state)&&valid(x.rules,3000)&&typeof x.guide==='string'&&x.guide.length<=500&&typeof x.prompt==='string'&&x.prompt.length<=12000&&(x.state!=='启用'||x.prompt.trim()),'请检查名称、要求和提示词',400)
  check(Array.isArray(x.refs)&&x.refs.every(r=>jpeg(r.url)&&valid(r.note,250)&&typeof r.bad==='boolean'&&typeof r.main==='boolean'),'样图需为有效图片且有说明',400)
  for(const bad of [true,false]){
    const refs=x.refs.filter(r=>r.bad===bad)
    check(!refs.length||refs.filter(r=>r.main).length===1,'每类样图需要一张主参照图',400)
  }
}
function see(t,u,s){
  return t.stores.includes(s)&&(u.role==='admin'||(u.role==='super'?t.owner===u.index:s===u.index))
}
function taskBy(id,u,s){
  const r=get('SELECT body FROM tasks WHERE id=?',id);check(r)
  const t=parse(r);check(see(t,u,s));return t
}
function reportBy(id){
  const r=get('SELECT id,body FROM reports WHERE id=?',id);check(r);return {...parse(r),id:r.id}
}
const saveReport=r=>run('UPDATE reports SET body=? WHERE id=?',str(r),r.id)
function tell(role,index,t,s,item,message){
  for(const u of users.filter(u=>u.role===role&&u.index===index))
    run('INSERT INTO messages(recipient,task,store,item,at,title) VALUES(?,?,?,?,?,?)',u.login,t.id,s,item,Date.now(),t.name+' · '+stores[s].name+' · '+message)
}
function view(u){
  const items=all('SELECT body FROM templates ORDER BY id DESC').map(parse)
  const mine=u.role==='store',hq=u.role==='admin'
  const ts=all('SELECT body FROM tasks ORDER BY id DESC').map(parse).filter(t=>mine?t.stores.includes(u.index):hq||t.owner===u.index)
  const tasks=ts.map(t=>{
    if(mine){t.stores=[u.index];t.items.forEach(x=>{delete x.prompt;x.refs=x.refs.map(({url,bad,main})=>({url,bad,main}))})}
    const rows=mine?all('SELECT id,body FROM reports WHERE task=? AND store=? ORDER BY id',t.id,u.index):all('SELECT id,body FROM reports WHERE task=? ORDER BY id',t.id)
    t.reports=rows.map(r=>({...parse(r),id:r.id}))
    return t
  })
  return {me:publicUser(u),tasks,revision,ready:ai.ready,aiStatus:ai.status,now:Date.now(),watermark:watermark(),
    supervisors,regions,stores:hq?stores:stores.filter(s=>mine?s.id===u.index:owners()[s.id]===u.index||ts.some(t=>t.stores.includes(s.id))),
    owners:hq?owners():owners().map(i=>i===u.index&&!mine?i:null),
    items:mine?[]:items.filter(x=>hq||x.state==='启用'),
    messages:all('SELECT * FROM messages WHERE recipient=? ORDER BY id DESC LIMIT 150',u.login)}
}
const watermark=()=>ai.ready&&process.env.WATERMARK!=='off'
const jobs=[], active=new Set()
function queue(id){
  if(active.has(id))return
  active.add(id);jobs.push(id);pump()
}
let working=0
async function pump(){
  if(working>=2||!jobs.length)return
  const id=jobs.shift(),r=reportBy(id);working++
  const t=parse(get('SELECT body FROM tasks WHERE id=?',r.task))
  try{
    const url='data:image/jpeg;base64,'+Buffer.from(get('SELECT photo FROM reports WHERE id=?',id).photo).toString('base64')
    r.ai=await ai.grade(t.items.find(x=>x.id===r.item),url)
    r.aiState='done'
  }catch(err){r.aiState='error';r.aiError=ai.explain(err)}
  tx(()=>{saveReport(r);if(r.ai)tell('store',r.store,t,r.store,r.item,'AI 初评已完成')})
  active.delete(id);working--;revision=randomUUID();pump()
}
for(const row of all('SELECT id,body FROM reports')){
  let r=parse(row)
  if(!r.review&&r.aiState==='pending'){if(ai.ready)queue(row.id);else saveReport({...r,id:row.id,aiState:'error'})}
}
async function action(route,b,u){
  const admin=()=>check(u.role==='admin')
  if(route==='state')return view(u)
  if(route==='probe'){
    admin()
    const settings=readSettings()
    const result=await ai.probe(settings)
    if(result.ok)process.env.WATERMARK=settings.WATERMARK||'on'
    return result
  }
  if(route==='poll')return {revision}
  if(route==='read'){run('UPDATE messages SET seen=1 WHERE recipient=? AND id<=?',u.login,b.id);return}
  if(route==='assign'){
    admin();const o=owners()
    check(unique(b.ids)&&integer(b.to,0,supervisors.length-1)&&b.ids.every(i=>stores[i]&&b.before[i]===o[i]),'门店归属已变化，请刷新后重新操作',409)
    b.ids.forEach(i=>o[i]=b.to);run("UPDATE meta SET value=? WHERE key='owners'",str(o));return
  }
  if(route==='save'){
    admin();let x=b.item;validate(x)
    const prev=get('SELECT body FROM templates WHERE id=?',x.id)
    check(!prev||parse(prev).version===x.version,'标准已被其他人修改，请刷新',409)
    x.version=prev?parse(prev).version+1:1
    run('INSERT OR REPLACE INTO templates VALUES(?,?)',x.id,str(x));return x
  }
  if(route==='generate'||route==='trial'){
    admin();check(ai.ready,'服务器尚未配置视觉模型',409)
    let x=template(b.id)
    if(route==='trial'){check(jpeg(b.photo)&&valid(b.prompt,12000),'请提供测试照片和提示词',400);x.prompt=b.prompt}
    try{return route==='generate'?{prompt:await ai.generate(x)}:await ai.grade(x,b.photo)}
    catch(err){check(false,ai.explain(err),502)}
  }
  if(route==='publish'){
    check(u.role==='super')
    check(unique(b.stores)&&b.stores.every(i=>owners()[i]===u.index),'仅可选择本人管辖的门店')
    check(unique(b.items)&&valid(b.name,60)&&typeof b.note==='string'&&b.note.length<=500&&integer(b.due,Date.now()+1,9e15)&&integer(b.limit,0,100)&&integer(b.minutes,1,43200),'请检查截止时间、质检项及整改设置',400)
    const items=b.items.map(template);check(items.every(x=>x.state==='启用'),'存在未启用的质检项',400)
    return tx(()=>{
      const id=get('SELECT coalesce(max(id),0)+1 id FROM tasks').id
      const t={id,name:b.name,note:b.note,stores:b.stores,items,owner:u.index,created:Date.now(),due:b.due,limit:b.limit,minutes:b.minutes}
      run('INSERT INTO tasks VALUES(?,?,?)',id,t.owner,str(t))
      for(const s of t.stores)tell('store',s,t,s,null,'收到新巡检任务')
      return {id}
    })
  }
  if(route==='submit'){
    check(u.role==='store')
    const s=u.index,t=taskBy(b.task,u,s),x=t.items.find(v=>v.id===b.item)
    check(x&&jpeg(b.photo),'请选择一张有效照片',400)
    const now=Date.now()
    const last=()=>get('SELECT id FROM reports WHERE task=? AND store=? AND item=? ORDER BY round DESC LIMIT 1',t.id,s,x.id)?.id
    const old=last(),prev=old&&reportBy(old)
    check(!prev||prev.review?.pass===false&&prev.round<t.limit,'该项已提交或整改机会已用完',409)
    const start=prev?prev.review.at:t.created,until=prev?prev.review.at+t.minutes*60000:t.due
    check(now<until,'已超过提交期限',409)
    let captured=null
    if(watermark()){
      try{captured=await ai.photoTime(b.photo)}catch(err){check(false,'水印识别失败。'+ai.explain(err),502)}
      check(Number.isFinite(captured)&&captured>=Math.floor(start/60000)*60000&&captured<=now+60000,'未识别到有效的本轮拍摄时间水印，请重新拍摄',400)
    }
    const id=tx(()=>{
      check(old===last(),'同店其他员工已提交，请刷新查看',409)
      const r={task:t.id,store:s,item:x.id,round:prev?prev.round+1:0,by:u.name,at:now,captured,aiState:ai.ready?'pending':'off'}
      const row=run('INSERT INTO reports(task,store,item,round,body,photo) VALUES(?,?,?,?,?,?)',t.id,s,x.id,r.round,str(r),Buffer.from(b.photo.split(',')[1],'base64'))
      tell('super',t.owner,t,s,x.id,x.name+(prev?' · 已整改':' · 已交图'))
      return row.lastInsertRowid
    })
    if(ai.ready)queue(id)
    return {id}
  }
  if(['review','retry','photo'].includes(route)){
    const r=reportBy(b.id),t=taskBy(r.task,u,r.store)
    if(route==='photo')return {url:'data:image/jpeg;base64,'+Buffer.from(get('SELECT photo FROM reports WHERE id=?',r.id).photo).toString('base64')}
    check(u.role==='super')
    check(!r.review&&r.aiState!=='pending','已经验收或 AI 正在评估',409)
    if(route==='retry'){
      check(ai.ready&&!r.ai,'无法重试',409)
      r.aiState='pending';delete r.aiError;saveReport(r);queue(r.id);return
    }
    check(integer(b.score,1,10)&&valid(b.comment,1500)&&typeof b.pass==='boolean','评分、评价和验收决定均为必填',400)
    r.review={score:b.score,comment:b.comment,pass:b.pass,by:u.name,at:Date.now()}
    tx(()=>{saveReport(r);tell('store',r.store,t,r.store,r.item,b.pass?'验收通过':r.round<t.limit?'请在 '+t.minutes+' 分钟内整改':'验收未通过，已结束')})
    return
  }
  check(false,'接口不存在',404)
}
const files={'/':'index.html','/admin':'admin.html','/supervisor':'supervisor.html','/store':'store.html','/supervisor.js':'supervisor.js','/store.js':'store.js','/ui.css':'ui.css','/app.js':'app.js','/hq.js':'hq.js','/tasks.js':'tasks.js'}
function authenticate(b,ip){
  const user=users.find(v=>v.login===b.login)
  if(!local){
    const a=attempts.get(ip)||[]
    const recent=a.filter(n=>n>Date.now()-60000)
    check(recent.length<15,'操作频繁，请稍后再试',429)
    attempts.set(ip,[...recent,Date.now()])
    const derived=scryptSync(String(b.password||''),user?.salt||'invalid',32)
    check(user&&timingSafeEqual(derived,Buffer.from(user.hash,'hex')),'账号或密码错误',401)
  }
  check(user,'请选用有效账号',401)
  const token=randomBytes(32).toString('hex')
  sessions.set(token,{user,until:Date.now()+12*3600000})
  check(user.role===b.role,'请使用对应端的账号登录',401);return {token}
}
const server=http.createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('X-Frame-Options','DENY')
  res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'")
  const json=(obj,code=200)=>{res.writeHead(code,{'Content-Type':'application/json;charset=utf-8'});res.end(str(obj??{ok:true}))}
  try{
    if(local)check(/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.host))
    const path=req.url.split('?')[0]
    if(Object.hasOwn(files,path)&&req.method==='GET'){
      const file=files[path]
      res.setHeader('Content-Type',(file.endsWith('.html')?'text/html':file.endsWith('.css')?'text/css':'text/javascript')+';charset=utf-8')
      return res.end(readFileSync(join(root,'public',file)))
    }
    check(req.method==='POST'&&path.startsWith('/api/')&&req.headers['content-type']==='application/json','请求无效',400)
    if(req.headers.origin)check(new URL(req.headers.origin).host===req.headers.host)
    const route=path.slice(5)
    const chunks=[];let size=0
    for await(const c of req){size+=c.length;check(size<=16000000,'图片过多，请减小文件大小',413);chunks.push(c)}
    const b=JSON.parse(Buffer.concat(chunks).toString('utf8'))
    if(route==='accounts')return json(local?users.map(publicUser):[])
    if(route==='login')return json(authenticate(b,req.socket.remoteAddress))
    const token=req.headers.authorization?.slice(7),session=sessions.get(token)
    check(session&&session.until>Date.now(),'请重新登录',401)
    if(route==='logout'){sessions.delete(token);return json()}
    const result=await action(route,b,session.user)
    if(!['state','poll','photo','trial','generate'].includes(route))revision=randomUUID()
    json(result)
  }catch(err){
    if(!err.status)console.error('请求处理失败',err.name,err.code||'')
    json({error:err.status?err.message:'请求处理失败，请检查提交内容'},err.status||500)
  }
})
server.listen(Number(process.env.PORT||4173),process.env.HOST||'127.0.0.1',()=>console.log('AI 门店巡检管理系统 http://127.0.0.1:'+server.address().port+' '+(local?'本机验收':'账号登录')))


