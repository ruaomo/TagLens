import React, {useEffect, useRef} from "react";
import {Check, X, ChevronRight, SlidersHorizontal, ScanSearch, Fingerprint, ShieldCheck, Database, BookOpenText, RotateCcw} from "lucide-react";
import {Preferences,defaults} from "./tagging";

export function Switch({value,onChange,label,info}:{value:boolean;onChange:(v:boolean)=>void;label:string;info?:string}){
 return <button type="button" className="switch-row" role="switch" aria-checked={value} aria-label={label} onClick={()=>onChange(!value)}>
   <span>{label}{info&&<small>{info}</small>}</span>
   <span className="track"><i/></span>
 </button>;
}
export function Modal({title,icon,close,children}:{title:string;icon:React.ReactNode;close:()=>void;children:React.ReactNode}){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const el=ref.current!;el.showModal();return()=>el.close()},[]);
 return <dialog ref={ref} aria-labelledby="modalTitle" onCancel={e=>{e.preventDefault();close()}}
    onMouseDown={e=>{if(e.target===ref.current)close()}}>
    <div className="modal-box">
    <div className="modal-head"><h2 id="modalTitle">{icon}{title}</h2><button className="icon" aria-label="关闭" onClick={close}><X/></button></div>
    <section className="modal-body">{children}</section>
    </div>
  </dialog>
}
export function Options({settings,update,close}:{settings:Preferences;update:(value:Preferences)=>void;close:()=>void}){
 const [p,change]=React.useState(settings);
 const edit=(patch:Partial<Preferences>)=>change({...p,...patch});
 return <Modal title="识别设置" icon={<SlidersHorizontal/>} close={close}>
    <div className="range">
      <label htmlFor="general">普通标签阈值 <b>{p.cutoff}%</b></label>
      <input id="general" type="range" min="5" max="95" step="5" value={p.cutoff} onChange={e=>edit({cutoff:+e.target.value})}/>
      <p>调低可保留更多细节，调高可减少不确定的标签。</p>
    </div>
    <div className="range">
      <label htmlFor="character">角色自动选用阈值 <b>{p.charCutoff}%</b></label>
      <input id="character" type="range" min="10" max="95" step="5" value={p.charCutoff} onChange={e=>edit({charCutoff:+e.target.value})}/>
      <p>只适用于模型分数。原帖角色会保留，外观相似的候选需手动选用。</p>
    </div>
    <div className="setting-list">
      <Switch label="包含作品标签" value={p.copyright} onChange={v=>edit({copyright:v})}/>
      <Switch label="显示中文释义" value={p.chinese} onChange={v=>edit({chinese:v})}/>
      <Switch label="显示模型分数" value={p.confidence} onChange={v=>edit({confidence:v})}/>
    </div>
    <p className="muted">中文和分数仅用于查看，不会写入提示词。</p>
    <div className="modal-foot"><button className="quiet" onClick={()=>change(defaults)}><RotateCcw/>恢复默认</button>
    <button className="primary" onClick={()=>{update(p);close()}}><Check/>应用设置</button></div>
 </Modal>
}
export function Guide({close}:{close:()=>void}){
 return <Modal title="使用说明" icon={<BookOpenText/>} close={close}>
 <div className="guide">
  <h3><Fingerprint/>图片如何识别</h3>
  <p>选择、拖入或粘贴一张图片即可开始。先用文件指纹查找 Danbooru 原帖，命中后直接提取原帖标签。动图仅分析首帧。</p>
  <p>手机上可点“选择图片”打开相册，或点“从文件选择”。应用内打不开相册时，点“相册打不开？”即可复制网址，在手机浏览器中打开。</p>
  <h3><ScanSearch/>如何匹配角色</h3>
  <p>原帖未命中时，WD EVA02 Large v3 在浏览器中识别画面，再根据外貌和服装检索角色资料、联网核对标签。模型分数只反映预测强度。新角色、原创人物和不同画风都可能导致误判。</p>
  <p>点击“选择角色”可按中文名或英文 Tag 搜索并多选。候选标签不会自动写入，除非模型分数达到设置的阈值。</p>
  <h3><SlidersHorizontal/>整理提示词</h3>
  <p>点标签可切换是否选用，点“释义”可查阅中文说明和 Danbooru 词条。“提示词”可直接编辑，支持中英文逗号、换行粘贴。复制与导出统一为一行，用英文逗号和一个空格分隔。</p>
  <h3><ShieldCheck/>图片与历史记录</h3>
  <p>原图仅在本机处理。网站仅用文件指纹、候选标签或搜索词进行查询。启用图片历史后，记录保存在当前浏览器，可在历史记录中清除。首次运行需加载约 221 MB 的模型和词库，建议使用 Wi-Fi。浏览器会尽量保存已下载的分片，下次可以复用。示例使用预先计算的模型分数，仍会实时查询。</p>
  <h3><Database/>数据与许可</h3>
  <p>模型和词库由本站提供，服务器负责联网核对。若 Danbooru 暂时不可用，会尝试第三方在线索引，索引可能滞后。等待核对时可以先复制、编辑本地标签。网络恢复后点“重新核对”即可重试。</p>
  <div className="credits">
   {[["Danbooru 标签","https://danbooru.donmai.us/wiki_pages/help:tags"],["WD EVA02 Large Tagger v3 · Apache 2.0","https://huggingface.co/SmilingWolf/wd-eva02-large-tagger-v3"],["StoryAura 角色与标签资料 · MIT","https://huggingface.co/datasets/StoryAura/Danbooru-Dataset-csv"],["Danbooru 在线标签索引","https://github.com/DominikDoom/a1111-sd-webui-tagcomplete"],["开源软件许可","/licenses/notice.txt"]].map(([label,link])=><a key={label} href={link} target="_blank" rel="noreferrer">{label}<ChevronRight size={16}/></a>)}
  </div>
 </div>
 </Modal>
}
