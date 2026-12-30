"use strict";
// 进度条显示在当前分页按钮下方；大模型没有真实进度，按耗时估算到 95%，完成后停在 100%
window.wattBar={
  start(text,expect=30){
    let real=null,timer,ui,ended=null;
    const t0=Date.now();
    const draw=()=>{
      if(!ui)return;
      const sec=Math.floor((Date.now()-t0)/1000);
      const p=ended===true?100:real??Math.min(95,Math.round(95*(1-Math.exp(-(Date.now()-t0)/1000/expect*2))));
      ui.fill.style.width=p+"%";ui.fill.style.background=ended===false?"#ff5d5d":"#3fd6d0";
      ui.note.textContent=ended===false?"失败，请看下方提示":p+"% · "+(ended?"完成":sec+" 秒");
    };
    // 稍后再取当前分页：点“生成文案”会先切到第 ④ 页
    setTimeout(()=>{
      const tab=document.querySelector("#ideaPanel .tabs [aria-selected=true]");if(!tab)return;
      let box=tab.querySelector(".prog");
      if(!box){
        box=document.createElement("span");box.className="prog";box.style.cssText="display:block;margin-top:6px;font-size:12px";
        box.innerHTML='<span style="display:block;height:6px;background:#00000055;border-radius:3px;overflow:hidden"><i style="display:block;height:100%;width:0;transition:width .3s"></i></span><span></span>';
        tab.append(box);
      }
      clearInterval(box.timer);
      ui={fill:box.querySelector("i"),note:box.lastElementChild};
      draw();if(ended===null)box.timer=timer=setInterval(draw,300);
    });
    return{
      set(p){real=Math.round(p)},
      done(ok){ended=ok;clearInterval(timer);draw()}
    };
  }
};
