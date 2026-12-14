const pages=[['我的任务','list',taskPage],['待整改','bell',()=>queuePage('待整改',v=>v.st==='待整改')],['我的成绩','chart',()=>queuePage('我的成绩',v=>v.r)],['消息','team',()=>{page=0;render();inbox()}]]
let photo=''
function submissionForm(t,r){
 photo=''
 return `<div class="notice sp ${r?'warm':''}">${r?'整改原因：'+e(r.review.comment)+'<br>整改截止 '+fmt(r.review.at+t.minutes*60000):'首次截止 '+fmt(t.due)}<br>${state.watermark?'请使用带本轮拍摄日期和时间水印的照片。':'当前只校验服务器提交时间，未启用照片水印识别。'}</div>
 <label>门店实拍 · 限 1 张</label><div id="preview"></div>
 <div class="inline"><button class="drop" onclick="$('camera').click()">${ic('img')}拍照</button><button class="drop" onclick="$('file').click()">从相册选择</button></div>
 <input hidden id="camera" type="file" accept="image/*" capture="environment" onchange="preparePhoto(this)"><input hidden id="file" type="file" accept="image/*" onchange="preparePhoto(this)">
 <button class="main wide" id="send" disabled onclick="busy(this,sendPhoto)">确认回传照片</button><p class="sp">提交后同店员工无法重复提交。督导退回时才可整改。</p>`
}
async function preparePhoto(input){
 const f=input.files[0],button=$('send')
 if(!f)return
 button.disabled=true;photo=''
 try{
  const bitmap=await createImageBitmap(f)
  if(!input.isConnected){bitmap.close();return}
  let canvas=document.createElement('canvas'),scale=Math.min(1,1800/Math.max(bitmap.width,bitmap.height))
  canvas.width=bitmap.width*scale;canvas.height=bitmap.height*scale;canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close()
  photo=canvas.toDataURL('image/jpeg',.87)
  $('preview').innerHTML='<img class="shot" alt="待提交照片" onclick="enlarge(this)" src="'+photo+'">'
  button.disabled=false
 }catch{errorText('无法读取图片，请使用 JPG 或 PNG 照片。')}
}
async function sendPhoto(){
 if(!photo)return
 await api('submit',{task:opened.id,item:opened.item,photo})
 await synced('回传成功，等待督导验收')
}
