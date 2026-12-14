const getTask=id=>state.tasks.find(t=>t.id===id)
const rounds=(t,s,x)=>t.reports.filter(r=>r.store===s&&r.item===x)
const total=(t,s)=>t.items.filter(x=>rounds(t,s,x.id).length).length
const complete=(t,s)=>total(t,s)===t.items.length
const done=t=>t.stores.filter(s=>complete(t,s)).length
function stage(t,s,x){
 const r=rounds(t,s,x).at(-1)
 if(!r)return now()<t.due?'待提交':'已逾期'
 if(!r.review)return r.aiState==='pending'?'AI 评估中':'待验收'
 if(r.review.pass)return '验收通过'
 if(r.round>=t.limit)return '验收不通过'
 return now()<r.review.at+t.minutes*60000?'待整改':'整改逾期'
}
const tag=s=>'<span class="chip '+(/逾期|不通过|整改/.test(s)?'warm':/待验收|AI/.test(s)?'purple':s==='待提交'?'dim':'')+'">'+e(s)+'</span>'
const empty=s=>'<div class="empty"><div>'+ic('list')+'</div><p>'+e(s)+'</p></div>'
function summary(t){
 const submitted=role==='store'?total(t,me.index):done(t),all=role==='store'?t.items.length:t.stores.length
 const label=role==='store'?'提交项目':'交齐门店'
 return `<article class="card task"><div class="row"><h2>${e(t.name)}</h2>${tag(submitted===all?'已提交':now()>=t.due?'已截止':'进行中')}</div>
 <p>${supervisors[t.owner]} 发布 · ${t.items.length} 个质检项 · 截止 ${fmt(t.due)}</p>
 <div class="row"><b>${label}　${submitted} / ${all}</b><small>${pct(submitted,all)}</small></div><div class="bar"><div style="width:${pct(submitted,all)}"></div></div>
 <div class="row"><small>${t.reports.filter(r=>!r.review).length} 项待验收 · 每项最多整改 ${t.limit} 次</small><button onclick="taskDetail(${t.id})">查看任务</button></div></article>`
}
function taskPage(){
 $('content').innerHTML=title(role==='store'?'我的任务':'巡检任务',role==='store'?e(me.name)+' · 同店员工共享提交进度':'共 '+state.tasks.length+' 个任务，时间均为北京时间',role==='super'?publishButton():'')+'<div class="cards">'+state.tasks.map(summary).join('')+'</div>'+(!state.tasks.length?empty('暂无任务，发布后将自动显示'):'')
}
function taskDetail(id){
 let t=getTask(id)
 popup(t.name,`<p class="sp">${e(t.note)}</p><p>首次截止 ${fmt(t.due)} · 每项可整改 ${t.limit} 次，每次 ${t.minutes} 分钟</p>${t.stores.map(s=>`<div class="row notice sp"><b>${storeName(s)}</b><span>${complete(t,s)?'已提交':now()>=t.due?'逾期未交齐':'交图进度'} ${total(t,s)}/${t.items.length}</span></div>
 ${t.items.map(x=>{let r=rounds(t,s,x.id).at(-1),st=stage(t,s,x.id);return `<div class="row check"><div><b>${e(x.name)}</b><p>${r?.review?'督导 '+r.review.score+' 分 · ':''}${r?.ai?'AI '+r.ai.score+' 分':''}${st==='待整改'?'整改截止 '+fmt(r.review.at+t.minutes*60000):''}</p></div><div class="inline">${tag(st)}<button onclick="inspect(${id},${s},${x.id})">${role==='store'&&['待整改','待提交'].includes(st)?'去提交':role==='super'&&st==='待验收'?'去复评':'详情'}</button></div></div>`}).join('')}`).join('')}`)
 modal.scrollTop=0
}
function entries(ts=state.tasks){
 return ts.flatMap(t=>t.stores.flatMap(s=>t.items.map(x=>({t,s,x,r:rounds(t,s,x.id).at(-1),st:stage(t,s,x.id)}))))
}
function queueCard({t,s,x,r,st}){
 const score=r?.review?.score
 return `<article class="card task"><div class="row"><h2>${e(x.name)}</h2>${tag(st)}</div>
 <p>${storeName(s)} · ${e(t.name)}</p>
 <p>${r?e(r.by)+' · '+fmt(r.at)+(r.round?' · 第 '+r.round+' 次整改':' · 首次提交'):''}</p>
 ${st==='待整改'?'<div class="notice warm">整改截止 '+fmt(r.review.at+t.minutes*60000)+'</div>':''}
 ${score?'<p class="wrap">'+e(r.review.comment)+'</p>':''}
 <div class="row"><b>${score?'督导 '+score+' 分　':''}${r?.ai?'AI '+r.ai.score+' 分':''}</b><button class="main" onclick="inspect(${t.id},${s},${x.id})">${role==='super'&&!score?'查看并复评':role==='store'&&st==='待整改'?'立即整改':'查看记录'}</button></div></article>`
}
function queuePage(name,filter){
 const arr=entries().filter(filter).sort((a,b)=>b.r.at-a.r.at)
 $('content').innerHTML=title(name,'共 '+arr.length+' 项 · 每项均保留历次照片与评价')+(arr.length?'<div class="cards">'+arr.map(queueCard).join('')+'</div>':empty('暂无相关记录'))
}
function requirements(x){
 return `<div class="notice sp"><b>检查要求</b><div class="pre">${e(x.rules)}</div><small>拍摄说明　${e(x.guide||'完整拍摄检查区域')}</small></div>
 <div class="refs sp">${x.refs.map(r=>`<div><b>${r.bad?'反例':'正例'}${r.main?' · 主参照':''}</b><img alt="样图" src="${r.url}" onclick="enlarge(this)"><small>${e(r.note)}</small></div>`).join('')}</div>`
}
function gradeView(a){return `<div class="notice sp"><h3>AI 初评　${a.score} / 10</h3>${e(a.reason)}
 ${a.checks.map(c=>'<div class="check"><b>'+e(c.rule)+' · '+e(c.result)+'</b><p>'+e(c.evidence)+'</p></div>').join('')}
 <b>整改建议</b><div>${e(a.suggestion)}</div></div>`}
function history(r){
 let v=r.review
 return `<div class="check"><div class="row"><h3>${r.round?'第 '+r.round+' 次整改':'首次提交'}</h3><small>${e(r.by)} · ${fmt(r.at)}</small></div>
 <img class="shot" alt="回传照片" id="shot${r.id}" onclick="if(this.src)enlarge(this)">
 <small>${r.captured?'水印时间 '+fmt(r.captured):'未校验照片水印'} · 点击照片放大</small>
 ${r.ai?gradeView(r.ai):'<p class="sp">'+({pending:'AI 正在评估，完成后此页自动更新',off:'提交时未配置模型，无 AI 初评分',error:'AI 评估失败，原图已保留。'+e(r.aiError||'')}[r.aiState])+'</p>'}
 ${role==='super'&&!v&&state.ready&&!r.ai&&r.aiState!=='pending'?'<button onclick="retryAI('+r.id+')">重试 AI</button>':''}
 ${v?`<div class="notice sp ${v.pass?'':'warm'}"><b>督导评分　${v.score} / 10 · ${v.pass?'通过':'不通过'}</b><div class="pre">${e(v.comment)}</div><small>${e(v.by)} · ${fmt(v.at)}</small></div>`:''}</div>`
}
async function retryAI(id){await api('retry',{id});await synced('已重新发起评估')}
let opened=null
function inspect(id,s,item){
 const t=getTask(id),x=t.items.find(v=>v.id===item),rs=rounds(t,s,item).reverse(),r=rs[0],st=stage(t,s,item)
 const writable=role==='store'&&['待提交','待整改'].includes(st)
 const reviewable=role==='super'&&st==='待验收'
 opened={id,s,item}
 popup(x.name,`<div class="row sp"><small>${storeName(s)} · ${e(t.name)}</small>${tag(st)}</div>
 ${r?.aiState==='pending'?'<span id="watchGrade"></span>':''}
 ${requirements(x)}
 ${writable?submissionForm(t,r):''}
 ${rs.map(history).join('')}
 ${reviewable?reviewForm(r):''}
 <div class="actions foot"><button onclick="taskDetail(${t.id})">返回任务详情</button></div>`)
 modal.scrollTop=0
 for(const r of rs){let img=$('shot'+r.id);api('photo',{id:r.id}).then(v=>{img.src=v.url})}
}
async function synced(msg){modal.close();await sync();render();tell(msg)}
let period=0
function periodTasks(){
 const day=cn(now()).slice(0,10)
 return state.tasks.filter(t=>period===0||period===1&&cn(t.created).slice(0,10)===day||period===2&&cn(t.created).slice(0,10)>=cn(now()-6*86400000).slice(0,10)||period===3&&cn(t.created).slice(0,7)===day.slice(0,7))
}
function dashboard(){
 let ts=periodTasks(),pairs=ts.flatMap(t=>t.stores.map(s=>({s,t,ok:complete(t,s)}))),n=pairs.filter(r=>r.ok).length,b=pairs.length,hq=role==='admin'
 const by= hq?supervisors.map((name,i)=>[name,i,pairs.filter(p=>p.t.owner===i)]):stores.map(s=>[s.name,s.id,pairs.filter(p=>p.s===s.id)])
 const pending=ts.flatMap(t=>t.reports).filter(r=>!r.review).length
 $('content').innerHTML=title(hq?'巡检概览':'你好，'+e(me.name),'按任务发布日期统计 · 按时交齐所有质检项计为已提交',hq?'<button onclick="go(3)">配置管辖门店</button>':publishButton())+
 `<div class="row period"><div class="tabs flex">${['全部','今日','近 7 天','本月'].map((p,i)=>'<button class="'+(period===i?'active':'')+'" onclick="period='+i+';dashboard()">'+p+'</button>').join('')}</div><small>北京时间 ${fmt(now())}</small></div>
 <div class="metrics">${[['store','管辖门店',hq?stores.length:owners.filter(v=>v===me.index).length,'当前归属'],['list','已发任务',ts.length,'应交 '+b+' 份门店任务'],['team','待验收',pending,'每次提交逐项复评'],['chart','门店提交率',pct(n,b),'已交齐 '+n+' / '+b+' 份']].map(([k,l,v,d])=>'<div class="metric"><div class="flex"><div class="tile">'+ic(k)+'</div>'+l+'</div><strong>'+v+'</strong><small>'+d+'</small></div>').join('')}</div>
 <div class="charts"><div class="card"><h2>近七天发布任务的提交率</h2>${trend()}</div>
 <div class="card"><h2>${hq?'督导':'门店'}提交率</h2>${by.slice().sort((a,b)=>b[2].filter(v=>v.ok).length/(b[2].length||1)-a[2].filter(v=>v.ok).length/(a[2].length||1)).slice(0,6).map(([name,i,a])=>{let rate=pct(a.filter(p=>p.ok).length,a.length);return '<div class="rank"><span>'+name+'</span><div class="bar"><div style="width:'+(a.length?rate:'0')+'"></div></div><b>'+rate+'</b></div>'}).join('')}</div></div>
 <div class="card"><div class="row"><h2>执行明细</h2><button class="flat" onclick="go(${hq?4:1})">查看全部任务</button></div>
 <div class="scroll"><table><thead><tr><th>${hq?'督导':'门店'}</th><th>${hq?'当前管辖':'管辖状态'}</th><th>应交</th><th>交齐</th><th>未交齐</th><th>提交率</th></tr></thead><tbody>${by.map(([name,i,a])=>{let v=a.filter(p=>p.ok).length;return '<tr><td>'+name+'</td><td>'+(hq?'<button class="flat" onclick="manage('+i+')">'+owned(i).length+' 家</button>':owners[i]===me.index?'在管':'历史')+'</td><td>'+a.length+'</td><td>'+v+'</td><td>'+(a.length-v)+'</td><td>'+pct(v,a.length)+'</td></tr>'}).join('')}</tbody></table></div></div>`
}
function trend(){
 const data=Array.from({length:7},(_,i)=>{let day=cn(now()-(6-i)*86400000).slice(0,10),ts=state.tasks.filter(t=>cn(t.created).startsWith(day)),a=ts.reduce((n,t)=>n+done(t),0),b=ts.reduce((n,t)=>n+t.stores.length,0);return {day,a,b}})
 return '<div class="bars">'+data.map(({day,a,b})=>'<div><small>'+pct(a,b)+'</small><div class="track"><i style="height:'+(b?pct(a,b):0)+'"></i></div><small>'+day.slice(5)+'</small></div>').join('')+'</div>'
}
