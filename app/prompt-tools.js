import Lex from './lexicon.js';
import {topics,byId} from './taxonomy.js';
import {textReview,weightChanges,compareViews,reviseChain} from './refinement.js';

// Crop evidence is restricted to the relevant concepts. Framing, count and
// point-of-view judgements always use the entire image.
const maskFor=topic=>({
  hair:1,eyes:1,face:1,traits:3,body:3,clothes:2,trim:2,accessory:3,prop:2,pose:2,
  place:4,nature:4,objects:4,time:4,light:4,gaze:8,camera:8,people:8,style:8,other:8
})[topic]||0;
export function reviewFrames(image,targets,labels,lex){
  const frames=[],kinds=new Set(targets.map(t=>t.topic));
  const groups=Uint8Array.from(labels,([name,type])=>{
    if(type!==0)return 0;
    const topic=lex.db.get(name)?.topic;
    return kinds.has(topic)?maskFor(topic):0;
  });
  const mask=groups.reduce((v,m)=>v|m,0);
  const w=image.naturalWidth,h=image.naturalHeight;
  function frame(label,x,y,sx,sy,filter,full=false){
    if(!(mask&filter))return;
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=448;
    const c=canvas.getContext('2d'),sw=w*sx,sh=h*sy,k=448/Math.max(sw,sh);
    c.fillStyle='#fff';c.fillRect(0,0,448,448);
    c.imageSmoothingQuality='high';
    if(full){c.translate(448,0);c.scale(-1,1)}
    c.drawImage(image,w*x,h*y,sw,sh,(448-k*sw)/2,(448-k*sh)/2,k*sw,k*sh);
    frames.push({label,mask:filter,full,pixels:c.getImageData(0,0,448,448).data});
  }
  frame('镜像全图',0,0,1,1,15,true);
  frame('左上细节',0,0,.64,.62,1);
  frame('右上细节',.36,0,.64,.62,1);
  frame('中部细节',.1,.2,.8,.62,2);
  frame('下部细节',0,.47,1,.53,2);
  frame('左侧环境',0,0,.54,1,4);
  frame('右侧环境',.46,0,.54,1,4);
  return {type:'review',frames,groups};
}
export function promptTools(ctx){
  const {$,esc,modal,close,notify,savePref,loadPref,print,applyWeights,applyReview,analyze}=ctx;
  const label=t=>Lex.printTag({name:t.name},true);
  const pct=n=>Math.round(n*100)+'%';
  function build(kind,items,lex,parsed,hasImage){
    const weighting=kind==='weight';
    if(!items.length){notify('请先勾选需要处理的 Tag');return}
    const options=topics.filter(topic=>items.some(t=>t.topic===topic.id)).map(topic=>'<option value="'+topic.id+'">'+esc(topic.label)+'</option>').join('');
    let list=items.map(t=>({...t,weight:t.weight??1}));
    const scope=new Set(list.map(t=>t.name));
    const textOnly=!hasImage||!items.some(t=>maskFor(t.topic)&&lex.db.get(t.name)?.type===0);
    const action=weighting?
      '<div class="controlLine"><select id="method" aria-label="批量方式"><option value="set">设为</option><option value="add">增减</option></select><input type="number" id="weightValue" aria-label="批量权重" inputmode="decimal" step="0.05" value="1.2"><button id="batchWeight" class="secondary">批量修改</button><button id="unitWeight" class="quiet">重置为 1</button></div>'+
      '<div class="controlLine presetLine"><select id="profiles" aria-label="已存权重预设"></select><button id="loadProfile">套用</button><button id="deleteProfile">删除</button></div>'+
      '<div class="controlLine"><input id="profileName" maxlength="32" aria-label="预设名称" placeholder="预设名称，例如 日常穿搭"><button id="saveProfile">保存预设</button></div>':
      '<div class="controlLine"><select id="reviewMode" aria-label="反推方式">'+(textOnly?'':'<option value="image">原图二次反推</option>')+'<option value="words">本地词库反推</option></select><button class="primary" id="runReview">开始反推</button></div>';
    modal(weighting?'自定义权重':'二次反推',
      '<div class="toolbox"><p>'+(weighting?'筛选后只修改当前勾选的词。可逐词填写或批量调整，预设仅套用到同名词。':(textOnly?'没有可复核的原图词。':'原图会在本机按所选分类重新取景分析。')+'词库模式检查拼写、近义词与细分词。只有勾选的建议会写入。')+'</p>'+
      '<div class="controlLine"><select id="scopeGroup" aria-label="限定分类"><option value="">全部分类</option>'+options+'</select><input id="scopeQuery" aria-label="筛选已选标签" placeholder="筛选已选词"></div>'+
      '<div class="row selectLine"><b id="scoped"></b><button id="scopeAll">全选当前</button><button id="scopeNone">全不选</button></div>'+
      '<div id="scopeList"></div>'+action+
      '<div role="status" id="toolStatus"></div><div id="reviewItems"></div>'+
      '<div id="after" hidden><small>应用后预览</small><div id="previewChain"></div></div>'+
      '<div class="row toolFoot"><button id="cancelTool" class="quiet">取消</button><button id="commitTool" class="primary" disabled>'+(weighting?'应用权重':'应用勾选建议')+'</button></div></div>',()=>{
      const box=$('scopeList'),note=$('toolStatus'),commit=$('commitTool'),review=$('reviewItems');
      const scopeGroup=$('scopeGroup'),query=$('scopeQuery');
      const valid=()=>box.isConnected&&$('dialog').open;
      const visible=t=>(!scopeGroup.value||scopeGroup.value===t.topic)&&(!query.value.trim()||(t.name+' '+(t.cn||'')).includes(Lex.normalize(query.value)));
      let results=[],pending=false;
      const chosen=new Set();
      const changes=()=>results.filter((_,i)=>chosen.has(i));
      const preview=()=>{
        const actual=weighting?list.map((t,i)=>scope.has(t.name)?t:items[i]):reviseChain(items,changes());
        const changed=weighting?actual.filter((t,i)=>t.weight!==(items[i].weight??1)&&scope.has(t.name)).length:chosen.size;
        $('after').hidden=!changed;
        $('previewChain').textContent=print(actual);
        $('scoped').textContent='已勾选 '+scope.size+' / '+list.length;
        commit.disabled=!changed||pending||!!box.querySelector('input:invalid');
        commit.textContent=(weighting?'应用权重':'应用建议')+(changed?' · '+changed:'');
        if(!weighting)$('runReview').disabled=!scope.size||pending;
      };
      function clear(){
        chosen.clear();results=[];review.replaceChildren();note.textContent='';preview();
      }
      function draw(){
        box.innerHTML=list.map((t,i)=>!visible(t)?'':'<div class="scopeRow"><label><input type="checkbox" data-scope="'+i+'" '+(scope.has(t.name)?'checked':'')+'><span>'+esc(label(t))+'<small>'+esc([t.cn,byId.get(t.topic)?.label].filter(Boolean).join(' · '))+'</small></span></label>'+
          (weighting?'<input type="number" aria-label="'+esc(label(t))+' 的权重" data-value="'+i+'" step="any" required value="'+t.weight+'" '+(scope.has(t.name)?'':'disabled')+'>':'')+'</div>').join('')||'<small>没有符合条件的词</small>';
        if(pending)box.querySelectorAll('input').forEach(el=>el.disabled=true);
        preview();
      }
      function filter(){
        if(pending)return;
        scope.clear();list.filter(visible).forEach(t=>scope.add(t.name));clear();draw();
      }
      query.oninput=scopeGroup.onchange=$('scopeAll').onclick=filter;
      $('scopeNone').onclick=()=>{if(!pending){scope.clear();clear();draw()}};
      $('cancelTool').onclick=close;
      box.onchange=e=>{
        const el=e.target;if(el.dataset.scope==null)return;
        const i=+el.dataset.scope,t=list[i];
        if(el.checked)scope.add(t.name);else scope.delete(t.name);
        if(weighting){
          const field=box.querySelector('[data-value="'+i+'"]');
          field.disabled=!el.checked;
          if(!el.checked)field.value=t.weight;
        }
        clear();
      };
      box.oninput=e=>{
        const el=e.target;
        if(el.dataset.value==null)return;
        if(Number.isFinite(el.valueAsNumber))list[+el.dataset.value].weight=el.valueAsNumber;
        preview();
      };
      draw();
      if(weighting){
        const saved=loadPref('weightProfiles',[]);
        let profiles=Array.isArray(saved)?saved.filter(p=>typeof p?.name==='string'&&Array.isArray(p.values)):[];
        const presets=$('profiles');
        function updatePresets(){
          presets.replaceChildren(...profiles.map((p,i)=>new Option(p.name+' · '+p.values.length+' 词',String(i))));
          if(!profiles.length)presets.add(new Option('暂无预设',''));
          presets.disabled=$('loadProfile').disabled=$('deleteProfile').disabled=!profiles.length;
        }
        updatePresets();
        function batch(mode,value){
          if(!scope.size){note.textContent='请先勾选要修改的词';return}
          try{list=weightChanges(list,scope,mode,value);note.textContent='已修改预览，应用后写入提示词。';draw()}catch(e){note.textContent=e.message}
        }
        $('batchWeight').onclick=()=>batch($('method').value,$('weightValue').valueAsNumber);
        $('unitWeight').onclick=()=>batch('set',1);
        $('saveProfile').onclick=()=>{
          const name=$('profileName').value.trim();
          if(!name||!scope.size||box.querySelector('input:invalid')){note.textContent='请填写预设名称、勾选词条并检查权重';return}
          if(profiles.some(p=>p.name===name)){note.textContent='已有同名预设，请改名或先删除原预设';return}
          const next=[{name,values:list.filter(t=>scope.has(t.name)).map(t=>[t.name,t.weight])},...profiles];
          if(!savePref('weightProfiles',next)){note.textContent='浏览器无法保存预设';return}
          profiles=next;updatePresets();note.textContent='已保存在本机，可用于后续图片。';$('profileName').value='';
        };
        $('loadProfile').onclick=()=>{
          const preset=new Map(profiles[+presets.value].values);let count=0;
          for(const t of list)if(scope.has(t.name)&&Number.isFinite(preset.get(t.name))){t.weight=preset.get(t.name);count++}
          draw();note.textContent='匹配到 '+count+' 个同名词，其他词保持原样。';
        };
        $('deleteProfile').onclick=()=>{
          const next=profiles.filter((_,i)=>i!==+presets.value);
          if(savePref('weightProfiles',next)){profiles=next;updatePresets();note.textContent='已删除预设，不影响当前权重。'}
        };
        commit.onclick=()=>{applyWeights(list.filter(t=>scope.has(t.name)));close()};
        return;
      }
      $('reviewMode').onchange=clear;
      const busy=value=>{
        pending=value;
        for(const el of [scopeGroup,query,$('scopeAll'),$('scopeNone'),$('reviewMode')])el.disabled=value;
        draw();
      };
      $('runReview').onclick=async()=>{
        clear();busy(true);
        const targets=list.filter(t=>scope.has(t.name));
        let comparison='';
        try{
          if($('reviewMode').value==='image'){
            const data=await analyze(targets,msg=>{if(valid())note.textContent=msg},valid);
            if(!valid())return;
            const {evidence,suggestions}=compareViews(targets,items,lex,parsed,data);
            results=suggestions;
            comparison='<details open><summary>原词复核 · '+data.length+' 个视图</summary>'+targets.map(t=>{
              const score=evidence.get(t.name);
              const first=t.prob!=null?'原分数 '+pct(t.prob)+' · ':'';
              return '<div class="evidence">'+esc(label(t))+'<small>'+esc(score?first+score.label+' 最高 '+pct(score.best)+' · '+score.views+' 处达到 15%':'不在图像模型词表中，保留原词')+'</small></div>';
            }).join('')+'</details>';
          }else results=textReview(targets,items,lex,parsed);
          note.textContent=results.length?'找到 '+results.length+' 项建议。细分词和模型分数仅供参考。':'没有额外建议，已保留原词。';
          review.innerHTML=comparison+results.map((r,i)=>{
            const cn=lex.db.get(r.name)?.cn;
            return '<label class="suggestReview"><input type="checkbox" data-suggestion="'+i+'"><span>'+esc((r.replace?'替换为 ':'补充 ')+label(r)+(cn?' · '+cn:''))+
              '<small>'+esc([r.from,r.reason,r.label,r.best?pct(r.best):''].filter(Boolean).join(' · '))+'</small></span></label>';
          }).join('');
        }catch(e){if(valid())note.textContent=e.message}
        finally{if(valid()){busy(false);note.scrollIntoView({block:'nearest'})}}
      };
      review.onchange=e=>{
        const i=+e.target.dataset.suggestion;if(!results[i])return;
        if(e.target.checked){
          if(results[i].replace)for(const j of chosen)if(results[j].replace&&results[j].from===results[i].from){
            review.querySelector('[data-suggestion="'+j+'"]').checked=false;chosen.delete(j);
          }
          chosen.add(i);
        }else chosen.delete(i);
        preview();
      };
      commit.onclick=()=>{applyReview(changes(),items);close()};
    });
  }
  return build;
}
