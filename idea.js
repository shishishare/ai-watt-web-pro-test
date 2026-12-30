"use strict";
(()=>{
const $=id=>document.getElementById(id);
const panel=document.createElement("div");
panel.id="ideaPanel";panel.hidden=true;
panel.innerHTML=`<style>#ideaPanel textarea{width:100%;box-sizing:border-box}#ideaPanel .voiceTools{margin:8px 0}#ideaRows textarea{min-width:180px}</style>
<details open><summary>大模型设置（与字幕优化共用）</summary><div id="ideaAI"></div></details>
<h3>① 描述你的想法</h3>
<div class="voiceTools"><button id="ideaRec" type="button">🎙 开始录音</button><label>或导入语音 / 视频文件（提取其中的话）<input id="ideaFile" type="file" accept="audio/*,video/*,.m4a,.mp3,.wav,.mp4,.mov"></label></div>
<textarea id="ideaText" rows="5" placeholder="可直接打字，或录音/导入语音后自动转成文字。例：想做一条招聘短视频，面向应届生，突出高薪和晋升快"></textarea>
<div class="voiceTools"><label>风格<select id="ideaStyle"><option>口播种草</option><option>知识科普</option><option>故事剧情</option><option>招聘招募</option><option>产品推广</option></select></label><label>时长（秒）<input id="ideaSecs" type="number" min="10" max="300" value="45"></label><button id="ideaGen" type="button">② 生成文案</button></div>
<textarea id="ideaCopy" rows="8" placeholder="生成的文案，可手动修改"></textarea>
<div class="voiceTools"><label>分镜数量<input id="ideaCount" type="number" min="1" max="30" value="6"></label><button id="ideaSplit" type="button">③ 生成分镜</button></div>
<p id="ideaStatus" role="status" aria-live="polite"></p>
<div class="cueScroll"><table><thead><tr><th>镜</th><th>口播文案</th><th>画面内容</th><th>景别/运镜</th><th>秒</th></tr></thead><tbody id="ideaRows"></tbody></table></div>
<div class="voiceTools"><button id="ideaExport" type="button">导出分镜表 CSV</button><button id="ideaApply" type="button">送入字幕与分镜数量 →</button></div>`;
$("voicePanel").before(panel);

let shots=[],busy=false,asr,recorder;
const say=t=>{$("ideaStatus").textContent=t};
async function run(fn){
  if(busy)return say("请等待当前任务完成");
  busy=true;const bar=window.wattBar?.start(()=>$("ideaStatus").textContent||"处理中…");let ok=false;
  try{await fn();ok=true}catch(e){say("失败："+e.message)}finally{busy=false;bar?.done(ok)}
}

async function transcribe(blob){
  say("正在读取语音…");
  const ctx=new AudioContext();let audio;
  try{audio=await ctx.decodeAudioData(await blob.arrayBuffer())}finally{ctx.close()}
  const off=new OfflineAudioContext(1,Math.ceil(audio.duration*16000),16000),src=off.createBufferSource();
  src.buffer=audio;src.connect(off.destination);src.start();
  const pcm=(await off.startRendering()).getChannelData(0);
  if(!asr){
    say("首次识别需下载语音模型，请稍候…");
    const {pipeline}=await import("https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2");
    asr=await pipeline("automatic-speech-recognition","onnx-community/whisper-base",{device:"wasm",dtype:"q8"});
  }
  say("正在语音转文字…");
  const out=await asr(pcm,{language:"chinese",task:"transcribe",chunk_length_s:30,stride_length_s:5});
  const text=window.wattSimplify?wattSimplify(out.text):out.text;
  $("ideaText").value=($("ideaText").value+"\n"+text).trim();
  say("转写完成，请检查文字后生成文案");
}
$("ideaFile").onchange=e=>{const f=e.target.files[0];if(f)run(()=>transcribe(f));e.target.value=""};
$("ideaRec").onclick=async()=>{
  const btn=$("ideaRec");
  if(recorder)return recorder.stop();
  if(busy)return say("请等待当前任务完成");
  try{
    const stream=await navigator.mediaDevices.getUserMedia({audio:true}),chunks=[];
    recorder=new MediaRecorder(stream);
    recorder.ondataavailable=e=>chunks.push(e.data);
    recorder.onstop=()=>{stream.getTracks().forEach(t=>t.stop());recorder=null;btn.textContent="🎙 开始录音";run(()=>transcribe(new Blob(chunks)))};
    recorder.start();btn.textContent="⏹ 停止录音";say("录音中…");
  }catch(e){say("无法录音："+e.message)}
};

$("ideaGen").onclick=()=>run(async()=>{
  const idea=$("ideaText").value.trim();if(!idea)throw Error("请先描述想法");
  say("正在生成文案…");
  const text=await WattEnhance.call((window.wattIP?.context(idea)||"")+`你是短视频文案策划。按“开头钩子—我为什么有资格说—给对方的价值—行动号召”组织。根据用户想法写一篇简体中文短视频口播文案，约${$("ideaSecs").value}秒（每秒约4字）。开头3秒要抓人，结尾有行动号召。不编造价格、数据或承诺。先输出口播正文（如下文要求列引用，则列在正文之后）。用户想法：${idea}`);
  if(!text.trim())throw Error("模型返回为空");
  $("ideaCopy").value=window.wattIP?.showRefs(text)??text.trim();shots=[];render();say("文案已生成，修改满意后选择分镜数量");
});

$("ideaSplit").onclick=()=>run(async()=>{
  const copy=$("ideaCopy").value.trim(),n=Number($("ideaCount").value);
  if(!copy)throw Error("请先生成或填写文案");
  if(!Number.isInteger(n)||n<1||n>30)throw Error("分镜数量请填 1–30");
  say("正在拆分分镜…");
  const text=await WattEnhance.call((window.wattIP?.context()||"")+`把下面的短视频文案按顺序拆成恰好${n}个分镜，口播不改写、不遗漏。总时长约${$("ideaSecs").value}秒。仅返回JSON数组，每项格式 {"line":"口播","visual":"画面内容","camera":"景别/运镜","seconds":数字}。文案：${copy}`);
  const list=JSON.parse(text.slice(text.indexOf("["),text.lastIndexOf("]")+1));
  if(!Array.isArray(list)||!list.length)throw Error("分镜格式错误，请重试");
  shots=list.map(s=>({line:String(s.line||""),visual:String(s.visual||""),camera:String(s.camera||""),seconds:Number(s.seconds)>0?Number(s.seconds):3}));
  render();say(shots.length===n?"已生成 "+n+" 个分镜，可直接修改":"模型返回了 "+shots.length+" 个分镜（目标 "+n+"），可重新生成");
});

function render(){
  $("ideaRows").replaceChildren(...shots.map((s,i)=>{
    const tr=document.createElement("tr");
    tr.insertCell().textContent=i+1;
    for(const k of ["line","visual","camera","seconds"]){
      const el=document.createElement(k==="seconds"?"input":"textarea");
      if(k==="seconds"){el.type="number";el.min="0.5";el.step="0.5";el.style.width="70px"}
      el.value=s[k];el.oninput=()=>s[k]=k==="seconds"?Number(el.value)||0:el.value;
      tr.insertCell().append(el);
    }
    return tr;
  }));
}

$("ideaExport").onclick=()=>{
  if(!shots.length)return say("请先生成分镜");
  const q=v=>'"'+String(v).replace(/^[=+\-@]/,"'$&").replace(/"/g,'""')+'"';
  const csv="\ufeff"+[["分镜","口播文案","画面内容","景别运镜","秒"],...shots.map((s,i)=>[i+1,s.line,s.visual,s.camera,s.seconds])].map(r=>r.map(q).join(",")).join("\r\n");
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));a.download="分镜表.csv";a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};

$("ideaApply").onclick=()=>{
  if(!shots.length)return say("请先生成分镜");
  let t=0;
  const stamp=x=>new Date(Math.round(x*1000)).toISOString().slice(11,23).replace(".",",");
  const srt=shots.filter(s=>s.line.trim()).map((s,i)=>{const a=t;t+=s.seconds||3;return `${i+1}\n${stamp(a)} --> ${stamp(t)}\n${s.line.replace(/\s+/g," ").trim()}\n`}).join("\n");
  const dt=new DataTransfer();dt.items.add(new File([srt],"分镜字幕.srt"));
  $("srtFile").files=dt.files;$("srtFile").dispatchEvent(new Event("change"));
  $("shotCount").value=shots.length;
  say("已送入。请到 02 查看字幕（时间为估算，配音后需校准）；分镜数量已填到 03 音乐节拍");
};

// 导航：在原流程前插入 01，并借用原有的大模型设置区
const grids=[...$("provider").closest("details").querySelectorAll(":scope>.aiGrid")].filter(g=>g.querySelector("#provider")).concat($("aiStatus"));
const marks=grids.map(g=>{const m=document.createComment("ai");g.before(m);return m});
const nav=document.createElement("button");nav.type="button";nav.id="ideaNav";
nav.textContent="01 / 创意文案分镜";
const small=document.createElement("small"),bar=document.createElement("progress");bar.max=100;bar.value=0;nav.append(small,bar);
$("pipeline").prepend(nav);
function toggle(on){
  panel.hidden=!on;
  grids.forEach((g,i)=>on?$("ideaAI").append(g):marks[i].after(g));
}
$("pipeline").addEventListener("click",e=>{const b=e.target.closest("button");if(b&&b!==nav)toggle(false)});
nav.onclick=()=>{
  document.querySelectorAll("nav button").forEach(b=>b.setAttribute("aria-current",String(b===nav)));
  for(const id of ["voicePanel","musicPanel","matrixPanel","designPanel","producePanel"])$(id).hidden=true;
  toggle(true);$("heading").textContent="创意文案分镜";$("description").textContent="说出或写下想法，AI 生成文案并拆成分镜。可跳过。";
};
window.wattIdea={get done(){return !!shots.length}};
setInterval(()=>{bar.value=shots.length?100:$("ideaCopy").value?50:0;small.textContent=shots.length?shots.length+" 个分镜 · 已就绪":"可选 · 想法转文案"},300);
nav.click();
})();
