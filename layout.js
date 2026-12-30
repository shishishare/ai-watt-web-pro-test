"use strict";
// 版面整理：把现有控件归到四个分页，只移动元素，不改功能
(()=>{
const $=id=>document.getElementById(id),panel=$("ideaPanel");
const row=id=>$(id).closest(".voiceTools");
const style=document.createElement("style");
style.textContent=`#ideaPanel .tabs{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:12px 0}
@media(max-width:700px){#ideaPanel .tabs{grid-template-columns:repeat(2,1fr)}}
#ideaPanel .tabs button{padding:10px;text-align:left}#ideaPanel .tabs button[aria-selected=true]{background:linear-gradient(90deg,#3b6cff,#8b5cf6)!important;color:#fff!important;border-color:#fff!important}
#ideaPanel .tabs small{display:block;opacity:.75}
#ideaPanel .card{border:1px solid #ffffff1f;border-radius:14px;padding:14px;margin:12px 0}
#ideaPanel .card h4{margin:0 0 10px;font-size:16px}
#ideaPanel .voiceTools{display:flex;flex-wrap:wrap;gap:12px;align-items:end}
#ideaPanel textarea{width:100%}#ideaRows textarea{min-width:150px}
#ipList,#kbList{max-height:72px;overflow:auto;opacity:.75;font-size:13px}
#ideaPanel .next{margin-top:8px;font-weight:700}`;
document.head.append(style);
const el=(tag,cls,html="")=>{const e=document.createElement(tag);e.className=cls;e.innerHTML=html;return e};
const card=(title,...nodes)=>{const c=el("div","card",`<h4>${title}</h4>`);c.append(...nodes.filter(Boolean));return c};

const settings=$("ideaAI").closest("details");
settings.querySelector("summary").textContent="⚙ 大模型设置（首次使用请填写 API Key）";
settings.open=!$("aiKey").value;
const kb=$("kbList").closest("details"),ipBox=$("ipName").closest("details"),ima=$("imaId").closest("details");
const backup=el("details","","<summary>备份与换电脑</summary>");
backup.append(row("ipExport").previousElementSibling,row("ipExport"));
const refs=el("details","","<summary>查看本次引用了哪些知识库内容</summary>");refs.append($("kbRefs"));
const next=(text,i)=>{const b=el("button","next");b.type="button";b.textContent=text;b.onclick=()=>show(i);return b};
kb.querySelector("summary").remove();

const pages=[
 ["① 我的定位","上传资料 · 诊断报告",[
   card("上传资料",row("ipName"),$("ipPaste"),$("ipList")),
   card("诊断报告",row("ipDiag"),$("ipReport")),
   next("下一步：知识库 →",1)]],
 ["② 知识库","本地文件 · IMA",[
   card("本地文件（电脑用）",$("kbFolder"),$("kbFiles").closest("label"),$("kbList")),
   card("腾讯 IMA（电脑、手机都可用）",ima),backup,
   next("下一步：这条视频讲什么 →",2)]],
 ["③ 本条视频","选题 · 口述想法",[
   card("给谁看、什么风格",row("ipType")),
   card("找选题（也可以跳过）",row("ipTopics")),
   card("说出或写下想法",row("ideaRec"),$("ideaText"),row("ideaGen"))]],
 ["④ 文案分镜","修改 · 拆分 · 导出",[
   card("口播文案",$("ideaCopy"),refs),
   card("分镜",row("ideaSplit"),panel.querySelector(".cueScroll"),row("ideaExport"))]]
];
const tabs=el("div","tabs"),views=[];
pages.forEach(([title,sub,nodes],i)=>{
  const b=el("button","",`${title}<small>${sub}</small>`);b.type="button";b.onclick=()=>show(i);tabs.append(b);
  const v=el("div","");v.append(...nodes);views.push(v);
});
panel.querySelector("h3").remove();ima.open=false;
panel.append(settings,tabs,$("ipStatus"),$("ideaStatus"),...views);
ipBox.remove();kb.remove();
function show(i){
  views.forEach((v,j)=>{v.hidden=i!==j;tabs.children[j].setAttribute("aria-selected",String(i===j))});
  tabs.scrollIntoView({block:"nearest"});
}
$("ideaGen").addEventListener("click",()=>{if($("ideaText").value.trim())show(3)});
show($("ipReport").value?2:0);
})();
