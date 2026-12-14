const pages=[['督导工作台','home',dashboard],['我的任务','list',taskPage],['待复评','tick',()=>queuePage('待复评',v=>v.r&&!v.r.review)],['复评记录','chart',()=>queuePage('复评记录',v=>v.r?.review)],['发布任务','plus',publishPage]]
const publishButton=()=>'<button class="main" onclick="go(4)">'+ic('plus')+'发布任务</button>'
function publishPage(){
 const my=stores.filter(s=>owners[s.id]===me.index)
 $('content').innerHTML=title('发布巡检任务','从总部启用的标准中选择，每项单独提交一张照片。')+
 `<form id="createForm"><div class="cols"><div class="card"><h2>任务设置</h2>
 <label for="taskName">任务名称</label><input id="taskName" required maxlength="60" placeholder="例如，今日团购区陈列检查">
 <label for="note">补充说明</label><textarea id="note" maxlength="500" placeholder="选填，可填写当班执行要求"></textarea>
 <label for="due">首次提交截止时间（北京时间）</label><input type="datetime-local" id="due" required value="${cn(now()+3600000)}">
 <div class="twos"><div><label for="limit">每项最多整改次数</label><input id="limit" type="number" min="0" max="100" required value="1"></div>
 <div><label for="minutes">每次整改时限（分钟）</label><input type="number" id="minutes" required min="1" max="43200" value="60"></div></div>
 <div class="break"></div><h2>选择质检项</h2>
 ${items.map(x=>`<div class="check"><div class="row"><label class="choice"><input type="checkbox" name="items" value="${x.id}">${e(x.name)}</label><button type="button" class="flat" onclick="standard(${x.id})">查看标准</button></div><small>${e(x.cat)} · ${x.rules.split('\n').filter(Boolean).length} 条要求</small></div>`).join('')||empty('暂无启用的质检项')}</div>
 <div class="card"><div class="row"><h2>选择管辖门店</h2><button type="button" class="flat" onclick="toggleAll()">全选 / 取消</button></div><p>仅可下发给本人管辖的门店</p><div class="stores">
 ${my.map(s=>'<label class="choice"><input type="checkbox" name="stores" value="'+s.id+'"><span>'+s.name+'<br><small>'+s.code+'</small></span></label>').join('')||empty('暂无管辖门店')}</div>
 <div class="notice sp" id="estimate"></div><button type="submit" class="main wide sp">确认发布任务</button></div></div></form>`
 $('createForm').oninput=estimate;estimate()
 $('createForm').onsubmit=async ev=>{
  ev.preventDefault()
  const f=$('createForm'),d=selection()
  if(!d.items.length||!d.stores.length)return tell('请至少选择一项标准和一家门店')
  if(!confirm('确认向 '+d.stores.length+' 家门店发布 '+d.items.length+' 个质检项？'))return
  await busy(ev.submitter,async()=>{
   await api('publish',{...d,name:$('taskName').value.trim(),note:$('note').value,due:Date.parse($('due').value+':00+08:00'),limit:+$('limit').value,minutes:+$('minutes').value})
   f.remove();await sync();go(1);tell('任务已发布，门店可查看')
  })
 }
}
function standard(id){let x=items.find(x=>x.id===id);popup(x.name,requirements(x))}
function selection(){const data=new FormData($('createForm'));return {items:data.getAll('items').map(Number),stores:data.getAll('stores').map(Number)}}
function estimate(){const d=selection();$('estimate').textContent=d.items.length+' 个质检项 × '+d.stores.length+' 家门店，共需提交 '+d.items.length*d.stores.length+' 张照片。'}
function toggleAll(){let list=[...document.querySelectorAll('[name=stores]')],v=list.some(el=>!el.checked);list.forEach(el=>el.checked=v);estimate()}
function reviewForm(r){return `<div class="break"></div><form onsubmit="event.preventDefault();busy(event.submitter,()=>submitReview(${r.id}))">
 <div class="row"><h2>督导复评</h2>${r.ai?'<button type="button" class="flat" onclick="adopt('+r.id+')">采纳初评</button>':''}</div>
 <label for="score">评分（1–10 分）</label><select id="score" class="wide" required><option value="">选择评分</option>${Array.from({length:10},(_,i)=>'<option value="'+(10-i)+'">'+(10-i)+' 分</option>').join('')}</select>
 <label for="comment">复评意见</label><textarea id="comment" rows="3" required maxlength="1500" placeholder="填写评分原因或具体整改要求"></textarea>
 <label>验收决定 · 与分数独立</label><div class="inline"><label class="choice"><input type="radio" name="pass" value="yes" required>验收通过</label><label class="choice"><input type="radio" name="pass" value="no" required>验收不通过</label></div>
 <p class="sp">${r.round<getTask(r.task).limit?'不通过将开启下一轮整改，时限 '+getTask(r.task).minutes+' 分钟。':'已无整改机会，不通过将结束此项。'}</p>
 <button type="submit" class="main wide sp">确认复评并通知门店</button></form>`}
function adopt(id){let v=getTask(opened.id).reports.find(r=>r.id===id).ai;$('score').value=v.score;$('comment').value=v.reason+' '+v.suggestion}
async function submitReview(id){
 let choice=document.querySelector('input[name=pass]:checked')
 await api('review',{id,score:Number($('score').value),comment:$('comment').value.trim(),pass:choice.value==='yes'})
 await synced('已复评，结果已发给门店')
}
