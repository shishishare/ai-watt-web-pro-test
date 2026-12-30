"use strict";
// 腾讯 IMA：只读取“自己创建”的知识库；API Key 仅存在内存
(()=>{
const $=id=>document.getElementById(id);
const box=document.createElement("details");
box.innerHTML=`<summary>从腾讯 IMA 读取（仅限自己创建的知识库）</summary>
<div class="voiceTools"><label>Client ID<input id="imaId"></label><label>API Key<input id="imaKey" type="password" autocomplete="off"></label><button id="imaList" type="button">连接</button></div>
<div class="voiceTools"><label>知识库<select id="imaBase"></select></label><button id="imaRead" type="button">读取到知识库</button></div><p id="imaStatus" role="status"></p>`;
$("kbList").after(box);
try{$("imaId").value=localStorage.getItem("watt_ima_id")||""}catch{}
const say=t=>{$("imaStatus").textContent=t};
async function post(data){
  const payload={...data,cid:$("imaId").value.trim(),key:$("imaKey").value.trim()};
  const r=await(window.wattImaFetch?window.wattImaFetch(payload):fetch("/ima",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)}));
  if(!r.ok)throw Error((await r.json()).error);
  return r;
}
async function call(path,body){
  const d=await(await post({path,body})).json();
  if(d.code??d.retcode)throw Error(d.msg||d.errmsg);
  return d.data;
}
let busy=false,imaBar;
async function run(fn){
  if(busy)return;busy=true;imaBar=window.wattBar.start(()=>$("imaStatus").textContent||"连接 IMA…");let ok=false;
  try{say("连接 IMA…");say(await fn());ok=true}catch(e){say("失败："+e.message)}finally{busy=false;imaBar.done(ok)}
}
$("imaList").onclick=()=>run(async()=>{
  const d=await call("wiki/v1/search_knowledge_base",{query:"",cursor:"",limit:20});
  const mine=(d.info_list||[]).filter(k=>k.role_type==="创建者");
  if(!mine.length)throw Error("没有找到自己创建的知识库");
  $("imaBase").replaceChildren(...mine.map(k=>new Option(`${k.kb_name}（${k.content_count}）`,k.kb_id)));
  try{localStorage.setItem("watt_ima_id",$("imaId").value.trim())}catch{}
  return "连接成功，请选择知识库";
});
async function read(item){
  const info=await call("wiki/v1/get_media_info",{media_id:item.media_id});
  if(info.url_info?.url){
    const ext=(info.url_info.url.split("?")[0].match(/\.(pdf|docx|txt|md)$/i)||item.title.match(/\.(pdf|docx|txt|md)$/i)||[])[1];
    if(!ext)throw Error("音视频、图片等暂不读取");
    const blob=await(await post({download:info.url_info})).blob();
    return window.wattKB.read(new File([blob],"a."+ext));
  }
  const ext=info.notebook_ext_info||{},id=ext.note_id||ext.notebook_id||ext.doc_id;
  if(!id)throw Error("笔记返回格式未识别："+JSON.stringify(info).slice(0,200));
  return (await call("note/v1/get_doc_content",{note_id:id,doc_id:id,target_content_format:0})).content;
}
$("imaRead").onclick=()=>run(async()=>{
  const kb=$("imaBase").value;if(!kb)throw Error("请先连接并选择知识库");
  const queue=[""],items=[];
  while(queue.length&&items.length<100){
    const folder=queue.shift();let cursor="";
    do{
      const d=await call("wiki/v1/get_knowledge_list",{knowledge_base_id:kb,cursor,limit:20,...(folder&&{folder_id:folder})});
      for(const x of d.knowledge_list||[])(x.media_type===99?queue:items).push(x.media_type===99?x.media_id:x);
      cursor=d.is_end===false?d.next_cursor:"";
    }while(cursor&&items.length<100);
  }
  const found=[],bad=[];
  for(const [i,x] of items.slice(0,100).entries()){
    say(`正在读取 ${i+1}/${Math.min(items.length,100)}：${x.title}`);imaBar.set(i/items.length*100);
    try{const text=(await read(x)||"").trim();if(!text)throw Error("没有文字");found.push({name:"IMA/"+x.title,text,ima:true})}
    catch(e){bad.push(x.title+"（"+e.message+"）")}
  }
  if(found.length)window.wattKB.replaceIma(found);
  return `读取成功 ${found.length} 份`+(bad.length?`；跳过 ${bad.length} 份：${bad.slice(0,3).join("；")}`:"");
});
})();
