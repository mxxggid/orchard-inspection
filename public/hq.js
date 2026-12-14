let edit,filter='',category='',status='',shot='',manager=0,marked=new Set(),incoming=new Set(),fromFilter='',incomingQuery='',moveDraft=null
const cats=['商品陈列','门店卫生','营销执行','门店形象']
const opts=(a,v)=>a.map(s=>'<option '+(s===v?'selected':'')+'>'+e(s)+'</option>').join(''),find=id=>items.find(x=>x.id===id)
function library(){
$('content').innerHTML=title('质检项管理','统一维护总部标准，启用后供督导选择。','<button class="main" onclick="editor()">'+ic('plus')+'新建质检项</button>')+`<div class="card"><div class="inline filters"><input class="search" type="search" aria-label="搜索质检项" placeholder="搜索质检项名称" value="${e(filter)}" oninput="filter=this.value;rows()"><select aria-label="分类" onchange="category=this.value;rows()"><option value="">全部分类</option>${opts(cats,category)}</select><select aria-label="状态" onchange="status=this.value;rows()"><option value="">全部状态</option>${opts(['启用','草稿','停用'],status)}</select><button onclick="filter=category=status='';library()">重置</button></div><div class="scroll"><table><thead><tr><th>质检项名称</th><th>分类</th><th>正例 / 反例</th><th>评分提示词</th><th>状态</th><th>操作</th></tr></thead><tbody id="rows"></tbody></table></div><p id="count" class="foot"></p></div>`;rows()}
function rows(){let shown=items.filter(x=>x.name.includes(filter.trim())&&(!category||x.cat===category)&&(!status||x.state===status));$('rows').innerHTML=shown.map(x=>`<tr><td>${e(x.name)}</td><td>${x.cat}</td><td>${x.refs.filter(r=>!r.bad).length} 张 / ${x.refs.filter(r=>r.bad).length} 张</td><td>${x.prompt?'已配置':'待生成'}</td><td><span class="chip ${x.state==='启用'?'':x.state==='草稿'?'warm':'dim'}">${x.state}</span></td><td><button class="flat" onclick="editor(${x.id})">编辑</button><button class="flat" onclick="go(2,${x.id})">调试</button></td></tr>`).join('')||'<tr><td colspan="6"><p class="empty">没有匹配项，请调整筛选条件。</p></td></tr>';$('count').textContent='共 '+shown.length+' 个质检项'}
function editor(id){edit=id?structuredClone(find(id)):{id:Date.now(),name:'',rules:'',cat:cats[0],refs:[],state:'草稿',guide:'',prompt:''}
popup(id?'编辑质检项':'新建质检项',`<div class="twos"><div><label for="name">质检项名称 *</label><input id="name" maxlength="36" value="${e(edit.name)}" placeholder="例如，鲜果专区陈列"></div><div><label for="cat">质检分类</label><select id="cat" style="width:100%">${opts(cats,edit.cat)}</select></div></div>
<label for="rules">检查要求 *　<small>每行一条</small></label><textarea rows="3" id="rules" placeholder="请逐条填写门店执行标准">${e(edit.rules)}</textarea>
<label for="guide">拍摄要求</label><input id="guide" value="${e(edit.guide)}" placeholder="请拍摄完整货架">
<div class="break"></div><h3>正反例与备注　<small>选填 · 每类一张主参照</small></h3><div id="refs"></div>
<label for="state">使用状态</label><select id="state">${opts(['草稿','启用','停用'],edit.state)}</select> <small>启用前需先保存提示词</small><p id="err" style="color:#b14b25" role="alert"></p>
<div class="actions foot"><button onclick="modal.close()">取消</button><button onclick="saveEdit(false)">保存</button><button class="main" onclick="saveEdit(true)">保存并调试</button></div>`);showRefs();modal.scrollTop=0}
function showRefs(){$('refs').innerHTML=[false,true].map(b=>edit.refs.map((r,i)=>r.bad!==b?'':`<div class="refedit"><img alt="样图" src="${r.url}" onclick="enlarge(this)"><div><textarea aria-label="样图说明" rows="2" maxlength="250" placeholder="请说明该图为什么${b?'扣分':'得分'}" oninput="edit.refs[${i}].note=this.value">${e(r.note)}</textarea><div class="row"><div class="inline"><small>${b?'反例':'正例'}</small>${r.main?'<span class="chip">主参照</span>':'<button onclick="mark('+i+')">设为主参照</button>'}</div><button class="flat" onclick="removeRef(${i})">移除</button></div></div></div>`).join('')+'<button class="drop" onclick="upload('+Number(b)+')">'+ic('plus')+'添加'+(b?'反例':'正例')+'图片</button>').join('')}
function mark(i){edit.refs.forEach((r,j)=>{if(r.bad===edit.refs[i].bad)r.main=i===j});showRefs()}
function removeRef(i){let r=edit.refs.splice(i,1)[0];let next=edit.refs.find(v=>v.bad===r.bad);if(r.main&&next)next.main=true;showRefs()}
function upload(kind){let f=document.createElement('input');f.type='file';f.accept='image/*';f.onchange=async()=>{try{let a=await createImageBitmap(f.files[0]),c=document.createElement('canvas'),s=Math.min(1,1500/Math.max(a.width,a.height));c.width=a.width*s;c.height=a.height*s;c.getContext('2d').drawImage(a,0,0,c.width,c.height);a.close();let url=c.toDataURL('image/jpeg',.8);if(kind===2){shot=url;showShot()}else{let bad=!!kind;edit.refs.push({bad,url,note:'',main:!edit.refs.some(x=>x.bad===bad)});showRefs()}}catch{alert('无法读取图片，请换用 JPG 或 PNG 格式')}};f.click()}
function enlarge(el){let d=document.createElement('dialog');d.innerHTML='<div class="row"><h2>查看图片</h2><button onclick="this.closest(\'dialog\').close()">关闭</button></div><img alt="放大图" src="'+el.src+'">';document.body.append(d);d.onclose=()=>d.remove();d.showModal()}
async function saveEdit(toLab){let v=key=>$(key).value.trim(),err=t=>$('err').textContent=t
if(!v('name')||!v('rules'))return err('请填写名称和检查要求。')
if(edit.refs.some(r=>!r.note.trim()))return err('请为每张已上传的样图说明得分或扣分原因。')
if(v('state')==='启用'&&!edit.prompt)return err('请先以草稿状态保存，调试并保存提示词后再启用。')
let next={...edit,name:v('name'),cat:v('cat'),rules:v('rules'),guide:v('guide'),state:v('state')},old=find(next.id)
let changed=old&&[old.name,old.rules,old.guide,JSON.stringify(old.refs)].join()!==[next.name,next.rules,next.guide,JSON.stringify(next.refs)].join()
if(changed&&old.prompt){if(!confirm('质检标准已变更，原提示词将保留供核对。是否转为草稿并进入调试？'))return;next.state='草稿';toLab=true}
const saved=await api('save',{item:next});items=[saved,...items.filter(x=>x.id!==saved.id)];filter=status=category='';go(toLab?2:1,next.id);tell('质检项已保存')}
function lab(){
let x=find(selected)
$('content').innerHTML=title('AI 调试中心','调试不会产生门店任务，也不会保存试跑历史。','<button onclick="go(1)">返回质检项管理</button>')+`
<div class="row card" style="padding:14px 20px;margin-bottom:18px"><div class="inline"><b>当前质检项</b><select aria-label="选择质检项" onchange="let id=+this.value;this.value=selected;go(2,id)">${items.map(v=>'<option value="'+v.id+'" '+(v.id===selected?'selected':'')+'>'+e(v.name)+'</option>').join('')}</select></div><div class="inline"><span class="chip warm" id="probeStatus">${e(state.aiStatus)}</span><button onclick="busy(this,testConnection)">测试连接</button></div></div>
<div class="cols"><div class="card"><div class="row"><h2>评分依据</h2><button class="flat" onclick="if(!dirty)editor(selected);else tell('请先保存提示词')">编辑质检项</button></div>
<div class="wrap">${x.rules.split('\n').filter(Boolean).map((s,i)=>'<p style="margin-top:7px">'+(i+1)+'. '+e(s)+'</p>').join('')}</div>
<div class="break"></div><div class="refs">${[false,true].map(b=>{let ref=x.refs.find(r=>r.main&&r.bad===b);return '<div><h3>'+(b?'反例':'正例')+'主参照</h3>'+(ref?'<img alt="参照图" src="'+ref.url+'" onclick="enlarge(this)"><small>'+e(ref.note)+'</small>':'<p class="notice sp">未添加，按已有依据试跑。</p>')+'</div>'}).join('')}</div>
<div class="break"></div><div class="row"><h2>评分提示词</h2><button class="flat" onclick="busy(this,generate)">${ic('ai')}生成草稿</button></div>
<textarea class="sp" id="prompt" aria-label="评分提示词" rows="8" placeholder="生成草稿，或自行填写评分规则" oninput="edited()">${e(x.prompt)}</textarea>
<div class="row sp"><small id="saveInfo">${x.prompt?'已保存':'尚未配置'}</small><button onclick="savePrompt()">保存提示词</button></div></div>
<div class="card"><div class="row"><h2>单图试评分</h2><small>不保存试跑历史</small></div><div id="preview"></div>
<div class="twos"><button onclick="upload(2)">${ic('img')}选择测试照片</button><button onclick="shot='';showShot()">清除照片</button></div>
<button class="main sp" style="width:100%" onclick="busy(this,run)">${ic('ai')}开始试评</button><div id="result" aria-live="polite"></div></div></div>`;showShot()}
function edited(){dirty=true;$('saveInfo').textContent='未保存';$('result').innerHTML=''}
const owned=i=>stores.filter(s=>owners[s.id]===i)
const storeMatch=(s,q)=>(s.name+s.code).toLowerCase().includes(q.trim().toLowerCase())
function manage(i){manager=i;go(3)}
function territory(){
marked.clear()
$('content').innerHTML=title('督导管辖配置','选择一名督导，查看或调整名下门店。每家门店只归属一名督导。','<span class="chip">'+ic('store')+'已分配 '+stores.length+' / '+stores.length+' 家</span>')+
`<div class="owners"><div class="card"><div class="row"><h2>督导列表</h2><small>共 ${supervisors.length} 人</small></div><input id="who" aria-label="搜索督导" type="search" class="ownerQuery sp" placeholder="搜索督导姓名或区域" oninput="showPeople()"><div class="people" id="people"></div><p class="sideCount">调店后，新任务按当前归属下发。已发布的任务和历史统计仍保留在原督导名下。</p></div><div id="owned" class="card ownerGrid"></div></div>`
showPeople();showOwned()}
function showPeople(){
let q=$('who').value.trim()
$('people').innerHTML=supervisors.map((n,i)=>(n+regions[i]+'区域').includes(q)?`<button class="person ${manager===i?'chosen':''}" aria-pressed="${manager===i}" onclick="chooseManager(${i})"><span class="avatar">${n[0]}</span><span><b>${n}</b><small>${regions[i]}区域</small></span><span class="total">${owned(i).length} 家</span></button>`:'').join('')||'<p class="sp">没有匹配的督导</p>'}
function chooseManager(i){manager=i;marked.clear();showPeople();showOwned();$('people').querySelector('.chosen')?.scrollIntoView({block:'nearest',inline:'nearest'})}
function showOwned(){
let n=supervisors[manager]
$('owned').innerHTML=`<div class="row ownHead"><div class="flex"><span class="avatar">${n[0]}</span><div><h2>${n}的管辖门店</h2><small>${regions[manager]}区域 · 当前共 ${owned(manager).length} 家</small></div></div><button class="main" onclick="addStores()">${ic('plus')}分配门店</button></div>
<div class="row"><input class="search" id="storeSearch" type="search" aria-label="搜索管辖门店" placeholder="搜索门店名称或编号" oninput="renderStores(false)"><button id="moveBtn" onclick="transfer([...marked])">批量转交</button></div>
<div id="ownRows"></div><div class="row foot"><small id="totalOwned"></small><button class="flat" onclick="marked.clear();renderStores(false)">清空选择</button></div>`
renderStores(false)}
function storeList(pick){return pick?stores.filter(s=>owners[s.id]!==manager&&(fromFilter===''||owners[s.id]===Number(fromFilter))&&storeMatch(s,incomingQuery)):owned(manager).filter(s=>storeMatch(s,$('storeSearch').value))}
function renderStores(pick){
const list=storeList(pick),set=pick?incoming:marked,loc=pick?'incomingRows':'ownRows',allId=pick?'allIn':'allOut'
const pos=$(loc).scrollTop
$(loc).innerHTML=`<table><thead><tr><th><input id="${allId}" type="checkbox" aria-label="全选当前筛选结果" onchange="selectStores(${pick},null,this.checked)" ${list.length?'':'disabled'}></th><th>门店名称</th><th>门店编号</th><th class="zone">所在区域</th><th>${pick?'原督导':'操作'}</th></tr></thead><tbody>${list.map(s=>`<tr><td><input id="branch${s.id}" aria-label="${s.name}" type="checkbox" ${set.has(s.id)?'checked':''} onchange="selectStores(${pick},${s.id},this.checked)"></td><td><label for="branch${s.id}">${s.name}</label></td><td><span class="storecode">${s.code}</span></td><td class="zone">${s.zone}区域</td><td>${pick?supervisors[owners[s.id]]:'<button class="flat" onclick="transfer(['+s.id+'])">转交</button>'}</td></tr>`).join('')||'<tr><td class="empty" colspan="5">'+(!pick&&!owned(manager).length?'暂无管辖门店，点击“分配门店”添加。':'没有匹配的门店')+'</td></tr>'}</tbody></table>`
$(loc).scrollTop=pos
let n=list.filter(s=>set.has(s.id)).length
$(allId).checked=n>0&&n===list.length;$(allId).indeterminate=n>0&&n<list.length
$(pick?'totalIncoming':'totalOwned').textContent='当前 '+list.length+' 家 · 已选 '+set.size+' 家'+(set.size>n?'（含筛选外 '+(set.size-n)+' 家）':'')
$(pick?'assignBtn':'moveBtn').disabled=!set.size
}
function selectStores(pick,id,checked){let set=pick?incoming:marked;for(let s of id===null?storeList(pick):[stores[id]]){if(checked)set.add(s.id);else set.delete(s.id)}renderStores(pick)}
function addStores(back=false){
if(!back){incoming.clear();fromFilter='';incomingQuery=''}
popup('分配门店给'+supervisors[manager],`<div class="ownerGrid"><p class="sp">从其他督导名下选择门店。确认后，原督导将不再管辖这些门店。</p>
<div class="inline ownFilters sp"><input aria-label="查找可转入门店" type="search" placeholder="搜索门店名称或编号" value="${e(incomingQuery)}" oninput="incomingQuery=this.value;renderStores(true)"><select aria-label="筛选原督导" onchange="fromFilter=this.value;renderStores(true)"><option value="">全部原督导</option>${supervisors.map((n,i)=>i===manager?'':'<option value="'+i+'" '+(String(i)===fromFilter?'selected':'')+'>'+n+' · '+regions[i]+'区域</option>').join('')}</select></div>
<div class="pickScroll" id="incomingRows"></div><div class="row foot"><small id="totalIncoming"></small><div class="actions"><button onclick="modal.close()">取消</button><button class="main" id="assignBtn" onclick="reviewMove([...incoming],manager,true)">核对变更</button></div></div></div>`);renderStores(true)}
function transfer(ids,to=''){
if(!ids.length)return
popup('转交管辖门店',`<p class="notice sp">${supervisors[manager]}名下的 ${ids.length} 家门店将由新督导接管。</p>
<label for="receiver">接收督导</label><select style="width:100%" id="receiver" onchange="$('transferNext').disabled=this.value===''"><option value="">请选择接收督导</option>${supervisors.map((n,i)=>i===manager?'':'<option value="'+i+'" '+(to===i?'selected':'')+'>'+n+' · '+regions[i]+'区域（现有 '+owned(i).length+' 家）</option>').join('')}</select>
<div class="actions foot"><button onclick="modal.close()">取消</button><button class="main" id="transferNext" ${to===''?'disabled':''} onclick="reviewMove([${ids.join(',')}],Number($('receiver').value),false)">核对变更</button></div>`)}
function reviewMove(ids,to,pick){
moveDraft={ids,to,pick}
popup('确认门店归属变更',`<div class="notice sp">共转交 <b>${ids.length}</b> 家门店，${supervisors[to]}的管辖门店将从 <b>${owned(to).length}</b> 家变为 <b>${owned(to).length+ids.length}</b> 家。</div>
<div class="moveList"><table><thead><tr><th>门店</th><th>原督导</th><th>新督导</th></tr></thead><tbody>${ids.map(id=>'<tr><td>'+stores[id].name+'</td><td>'+supervisors[owners[id]]+'</td><td>'+supervisors[to]+'</td></tr>').join('')}</tbody></table></div>
<p class="sp">仅修改当前归属，历史任务及成绩保持不变。</p><div class="actions foot"><button onclick="moveDraft.pick?addStores(true):transfer(moveDraft.ids,moveDraft.to)">返回修改</button><button class="main" onclick="commitMove()">确认保存</button></div>`)}
async function commitMove(){let {ids,to}=moveDraft;let updated=owners.slice();ids.forEach(id=>updated[id]=to)
await api('assign',{ids,to,before:owners})
owners=updated;modal.close();marked.clear();incoming.clear();showPeople();showOwned();tell('已将 '+ids.length+' 家门店分配给'+supervisors[to]);moveDraft=null}
const pages=[['总部工作台','home',dashboard],['质检项管理','list',library],['AI 调试中心','ai',lab],['督导管辖配置','team',territory],['全部任务','chart',()=>taskPage()]]
async function testConnection(){
 if(!confirm('重新读取服务端 AI 配置，并发送一张内置合成图测试水印识别。会产生一次模型调用费用。继续吗？'))return
 const result=await api('probe')
 await sync()
 if($('probeStatus'))$('probeStatus').textContent=result.message
 tell(result.ok?'连接与识图成功，新配置已生效':result.message)
}
async function generate(){
 if($('prompt').value.trim()&&!confirm('生成草稿会替换编辑框中的文字，继续吗？'))return
 const x=find(selected),area=$('prompt')
 area.value=state.ready?(await api('generate',{id:x.id})).prompt:'请逐条核对「'+x.name+'」的现场照片。\n'+x.rules+'\n'+x.refs.map(r=>(r.bad?'反例扣分原因':'正例得分原因')+'：'+r.note).join('\n')+'\n看不清时注明无法判断。给出1到10分、证据及整改建议。'
 if(area.isConnected){edited();tell(state.ready?'已生成 AI 草稿':'未配置模型，已生成本地模板草稿')}
}
async function savePrompt(){
 let prompt=$('prompt').value.trim()
 if(!prompt)return tell('请先填写评分提示词')
 let v=await api('save',{item:{...find(selected),prompt}})
 items=items.map(x=>x.id===v.id?v:x)
 dirty=false;$('saveInfo').textContent='已保存';tell('提示词已保存')
}
function showShot(){$('result').innerHTML='';$('preview').innerHTML=shot?'<img class="shot" src="'+shot+'" alt="测试照片" onclick="enlarge(this)">':'<div class="empty notice sp">'+ic('img')+'<h3>选择一张门店实拍图</h3><p>测试照片不会存入任务记录。</p></div>'}
async function run(){
 if(!shot||!$('prompt').value.trim())return tell('请输入提示词并选择测试照片')
 let out=$('result');out.innerHTML='<p class="notice sp">正在请求视觉模型…</p>'
 try{out.innerHTML=gradeView(await api('trial',{id:selected,prompt:$('prompt').value,photo:shot}))}
 catch(err){out.textContent=err.message}
}

