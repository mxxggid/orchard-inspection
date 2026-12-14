const $=id=>document.getElementById(id),e=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const paths={home:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',list:'M6 4H4v18h16V4h-2 M9 2h6v4H9z M8 11h8 M8 16h6',ai:'M11 4Q11 13 2 13Q11 13 11 22Q11 13 20 13Q11 13 11 4Z M19 1v6M16 4h6',store:'M4 11v10h16V11M3 10l2-7h14l2 7q-2 4-5 0q-4 4-8 0q-3 4-5 0M9 21v-6h6v6',team:'M15 21v-2q0-5-6-5T3 19v2 M9 3a4 4 0 1 0 .01 0M17 4q5 3 0 7M18 15q4 1 3 6',chart:'M4 19V9M12 19V4M20 19v-6',tick:'M4 12l5 5L20 6',logout:'M10 3H3v18h7M10 12h11l-5-5M21 12l-5 5',plus:'M12 4v16M4 12h16',bell:'M4 17h16l-2-4V9q0-6-6-6T6 9v4z M10 20q2 3 4 0',close:'M6 6l12 12M6 18L18 6',menu:'M3 6h18M3 12h18M3 18h18',img:'M3 4h18v16H3z M4 18l7-7 4 4 2-2 4 4M16 8h.1',info:'M12 3a9 9 0 1 0 .01 0M12 11v5M12 8h.01',date:'M4 5h16v16H4zM4 10h16M8 3v4M16 3v4'}
const ic=k=>'<svg aria-hidden="true" class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>'
const brand='<div class="brand"><svg viewBox="0 0 48 48"><rect width="48" height="48" rx="14" fill="#117a50"/><path fill="#baf3a5" d="M24 16Q24 6 36 7Q35 16 24 16"/><path fill="white" d="M24 18C6 10 6 36 19 39Q24 37 29 39C42 36 42 10 24 18"/><path d="m17 27 5 5 9-10" fill="none" stroke="#117a50" stroke-linecap="round" stroke-width="3"/></svg><div>AI 门店巡检管理系统<small>门店巡检</small></div></div>'
function scene(){return `<svg viewBox="0 0 640 420" aria-label="水果店插画"><circle cx="495" cy="98" r="71" fill="#fff6bd"/><path d="M5 324Q115 45 298 284Q510 122 629 292V354H5" fill="#99ddb1"/><ellipse cx="318" cy="360" rx="300" ry="32" fill="#a3dfb8"/><g fill="#409b70"><circle cx="92" cy="237" r="63"/><circle cx="553" cy="253" r="62"/></g><path d="M91 242v112m462-98v96" stroke="#4c7355" stroke-width="11"/><rect x="129" y="93" width="380" height="266" fill="#fffdf1"/><rect x="138" y="52" width="361" height="78" rx="12" fill="#176846"/><text x="319" y="99" fill="white" text-anchor="middle" font-size="26" font-weight="bold" letter-spacing="7">鲜果市集</text><path d="M153 155h331v175H153z" fill="#1f624b"/><path d="M170 174h89v168h-89z" fill="#8acbb0"/><path d="M180 253l60-60m-60 100 60-60" stroke="#a3e8c8" stroke-width="14"/><path d="M282 231h202M282 284h202" stroke="#f4bb6e" stroke-width="9"/>${Array.from({length:10},(_,i)=>'<path d="M'+(130+i*38)+' 115h38l'+((i-4)*7)+' 49v9a22.5 20 0 0 1-45 0v-9Z" fill="'+(i%2?'#fffbee':'#60c88b')+'"/>').join('')}${[0,1,2].map((v)=>'<g transform="translate('+(271+v*86)+' 261)">'+Array.from({length:9},(_,i)=>'<circle cx="'+(i%3*24+10+(i<3?3:0))+'" cy="'+(Math.floor(i/3)*21)+'" r="15" fill="'+['#ffa531','#f97155','#b4dc64'][v]+'"/><path d="M'+(i%3*24+9)+' '+(Math.floor(i/3)*21-10)+'q4-13 13-9q-1 10-13 9" fill="#227150"/>').join('')+'<rect x="-9" y="43" width="87" height="48" rx="4" fill="#dfa65d"/><path stroke="#ffc980" d="M-6 53h81m-81 17h81" stroke-width="12"/></g>').join('')}<rect x="102" y="296" width="94" height="67" rx="5" fill="#fff8da" stroke="#d79951" stroke-width="6"/><path d="M133 327l10 10 21-22" fill="none" stroke="#138359" stroke-width="7" stroke-linecap="round"/></svg>`}
const modal=$('modal')
function popup(title,body){modal.innerHTML='<div class="row"><h2>'+e(title)+'</h2><button class="flat" aria-label="关闭" onclick="modal.close()">'+ic('close')+'</button></div>'+body;if(!modal.open)modal.showModal()}
function tell(s){$('toast').hidden=false;$('toast').textContent=s;clearTimeout(window.t);window.t=setTimeout(()=>$('toast').hidden=true,3000)}
function title(t,desc,actions=''){return '<div class="row heading"><div><h1>'+t+'</h1><p>'+desc+'</p></div>'+actions+'</div>'}
function enlarge(el){let d=document.createElement('dialog');d.innerHTML='<div class="row"><h2>查看图片</h2><button onclick="this.closest(\'dialog\').close()">关闭</button></div><img alt="放大图" src="'+el.src+'">';document.body.append(d);d.onclose=()=>d.remove();d.showModal()}
const portal=document.body.dataset.role,role=portal==='supervisor'?'super':portal
const roleName={admin:'总部管理端',super:'督导端',store:'门店端'}[role],tokenKey='orchard-'+portal
let state,me,items=[],stores=[],supervisors=[],regions=[],owners=[],selected,page=0,dirty=false,revision='',offset=0,refreshing=false
const now=()=>Date.now()+offset
const cn=t=>new Date(t+28800000).toISOString().slice(0,16)
const fmt=t=>cn(t).replace('T',' ')
const pct=(n,d)=>d?+(100*n/d).toFixed(1)+'%':'—'
const normal=()=>!modal.open&&!dirty&&(!$('createForm'))
const storeName=s=>stores.find(v=>v.id===s)?.name||'门店'
function errorText(s){if(modal.open)alert(s);else tell(s)}
window.addEventListener('unhandledrejection',ev=>{ev.preventDefault();errorText(ev.reason.message)})
async function api(route,body={}){
  const r=await fetch('/api/'+route,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+(sessionStorage[tokenKey]||'')},body:JSON.stringify(body)})
  const v=await r.json()
  if(!r.ok){
    if(r.status===401&&route!=='login'){delete sessionStorage[tokenKey];location.reload()}
    throw Error(v.error||'服务请求失败')
  }
  return v
}
async function boot(){
 if(!sessionStorage[tokenKey]){
  const accounts=(await api('accounts')).filter(a=>a.role===role)
  const prompt={admin:'维护巡检标准，查看门店执行情况。',super:'发布任务，逐项验收门店回传的照片。',store:'查看本店任务，提交照片并跟进整改。'}[role]
  $('app').innerHTML=`<main class="login"><section class="scene">${brand}<div class="hero"><h1>${{admin:'统一标准，<br>看见每家门店。',super:'从任务下发<br>到逐项验收。',store:'今天的巡检，<br>从这里开始。'}[role]}</h1><p>${prompt}</p></div>${scene()}</section>
  <form class="entry" id="loginForm">${brand}<h1>登录${roleName}</h1><p>AI 门店巡检管理系统</p>
  <label for="account">${accounts.length?'本机验收账号':'账号'}</label>
  ${accounts.length?'<select style="width:100%" id="account">'+accounts.map(a=>'<option value="'+e(a.login)+'">'+e(a.name)+' · '+a.login+'</option>').join('')+'</select>':'<input id="account" required autocomplete="username"><label for="password">密码</label><input id="password" type="password" required autocomplete="current-password">'}
  <button class="main">进入${roleName}</button><a href="/">返回入口</a>
  ${accounts.length?'<div class="notice">本机验收模式 · 仅限本机使用<br>操作会写入同一套数据库，刷新后保留。</div>':''}</form></main>`
  $('loginForm').onsubmit=async ev=>{ev.preventDefault();let v=await api('login',{role,login:$('account').value,password:$('password')?.value});sessionStorage[tokenKey]=v.token;location.reload()}
  return
 }
 await sync();if(me.role!==role){delete sessionStorage[tokenKey];return location.reload()}
 shell();go(0)
 setInterval(poll,2500);window.addEventListener('focus',poll)
}
async function sync(){
 const v=await api('state')
 state=v;({me,items,stores,supervisors,regions,owners,revision}=v);offset=v.now-Date.now()
 if(!selected||!items.some(x=>x.id===selected))selected=items[0]?.id
 if($('counter'))badge()
 if($('aiStatus'))$('aiStatus').textContent=v.aiStatus
 if($('probeStatus'))$('probeStatus').textContent=v.aiStatus
}
function badge(){$('counter').textContent=state.messages.filter(m=>!m.seen).length||''}
async function poll(){
 if(refreshing)return
 refreshing=true
 try{
   const p=await api('poll')
   if(p.revision!==revision&&modal.open&&$('watchGrade')&&opened){
    const {id,s,item}=opened
    await sync()
    if(modal.open&&$('watchGrade')&&opened.id===id&&opened.s===s&&opened.item===item){
      const r=rounds(getTask(id),s,item).at(-1)
      if(r?.aiState!=='pending')inspect(id,s,item)
    }
   }else if(p.revision!==revision&&normal()){
    await sync()
    if(normal()&&(page===0||page===4||role!=='admin'))render()
   }
   if($('conn'))$('conn').textContent='数据同步中'
 }catch{if($('conn'))$('conn').textContent='正在重连'}
 finally{refreshing=false}
}
function nav(){return pages.map(([p,icon],i)=>'<button class="nav '+(page===i?'active':'')+'" onclick="go('+i+')">'+ic(icon)+p+'</button>').join('')}
function shell(){
$('app').innerHTML=`<div class="shell"><aside class="side">${brand.replace('<small>门店巡检','<small>'+roleName)}<div class="group">业务菜单</div><div id="nav"></div>
<div class="bottom"><div class="sidecard"><h3>${e(me.name)}</h3><p id="aiStatus">${e(state.aiStatus)}</p><small id="conn">数据同步中</small></div><button class="nav" onclick="logout()">${ic('logout')}退出登录</button></div></aside>
<div><div class="top row"><div class="flex"><button class="mobile flat" aria-label="菜单" onclick="menu()">${ic('menu')}</button><span class="crumb sub">${roleName}　/　</span><b id="crumb"></b></div><div class="flex">
<button class="flat" onclick="manual()">刷新</button><button class="flat" aria-label="站内消息" onclick="inbox()">${ic('bell')}<b id="counter"></b></button><div class="user flex"><div class="avatar">${e(me.name[0])}</div><span>${e(me.name)}<br><small>${e(me.login)}</small></span></div></div></div>
<main id="content" class="content"></main><div id="dock"></div></div></div>`;badge()
}
function menu(){popup(roleName,'<p>'+e(me.name)+'</p>'+nav()+'<button class="nav" onclick="logout()">退出登录</button>')}
async function logout(){await api('logout');delete sessionStorage[tokenKey];location.reload()}
async function manual(){if(!normal())return tell('请先完成当前编辑');await sync();render();tell('已同步')}
function go(n,id){
 if((dirty||$('createForm'))&&!confirm('离开将放弃未保存的输入，继续吗？'))return
 dirty=false;modal.close();page=n;if(id)selected=id
 if(role==='admin')shot=''
 render();window.scrollTo(0,0)
}
function render(){
 $('nav').innerHTML=nav();$('dock').innerHTML=role==='admin'?'':nav();$('crumb').textContent=pages[page][0];pages[page][2]()
}
async function inbox(){
 await sync()
 popup('站内消息',state.messages.map(m=>`<button class="msg" onclick="openNotice(${m.id})"><span>${m.seen?'':'● '}${e(m.title)}<br><small>${fmt(m.at)}</small></span></button>`).join('')||'<p class="empty">还没有消息</p>')
 await api('read',{id:state.messages[0]?.id||0})
 state.messages.forEach(m=>m.seen=1);badge()
}
function openNotice(id){let m=state.messages.find(v=>v.id===id);if(m.item!=null)inspect(m.task,m.store,m.item);else taskDetail(m.task)}
function busy(button,fn){
 if(button.disabled)return
 let old=button.textContent;button.disabled=true;button.textContent='处理中…'
 return Promise.resolve().then(fn).finally(()=>{button.disabled=false;button.textContent=old})
}

