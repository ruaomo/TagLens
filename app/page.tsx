"use client";
import { useEffect, useRef } from "react";
import { FilesButton, ImageInput } from "./image-picker";
import { Views } from "./Views";
import { initialize } from "./workbench";

export default function Home() {
  const bridge = useRef<Record<string,any>>({});
  const handle = useRef<((file: File) => void) | null>(null);
  const queued = useRef<File | null>(null);
  function onFile(file: File) {
    if (handle.current) handle.current(file);
    else queued.current = file;
  }
  useEffect(() => {
    const studio=initialize(bridge.current);
    handle.current=studio.accept;
    if (queued.current) { studio.accept(queued.current); queued.current=null; }
    return () => { handle.current=null; studio.dispose(); };
  },[]);
  return <>
<header><div className="wrap row">
  <a className="brand" href="/"><img src="/favicon.svg" width="34" height="34" alt=""/>TagLens</a>
  <nav className="row">
    <button id="history"><i data-i="history"></i>历史记录</button>
    <button id="help"><i data-i="help"></i>使用说明</button>
    <button id="settings" aria-label="识别设置" title="识别设置"><i data-i="settings"></i><span>设置</span></button>
  </nav>
</div></header>
<main className="wrap" id="top">
  <div className="hero">
    <div className="art" aria-hidden="true"><img src="/illustrations/cover.webp" fetchPriority="high" alt=""/><span className="target a">white hair</span><span className="target b">headphones</span></div>
    <div className="intro"><h1>图片与文字转 <em>Tag</em><b>✦</b></h1><p>提取角色、穿搭和背景细节，生成提示词和中英文描述。</p></div>
  </div>
  <div className="mobile-tabs" aria-label="选择输入方式">
      <button data-pane="image" aria-pressed="true"><i data-i="photo"></i>图片识别</button>
      <button data-pane="writing" aria-pressed="false"><i data-i="type"></i>文字转 Tag</button>
      <button data-pane="manual" aria-pressed="false"><i data-i="tag"></i>手填 Tag</button>
    </div>
    <Views bridge={bridge}/>
    <div className="layout" id="layout" data-pane="image">
    <div className="inputs">
      <section className="panel image">
        <div className="row heading"><h2><i data-i="photo"></i>图片识别</h2><button id="paste" className="quiet"><i data-i="paste"></i>粘贴图片</button></div>
        <div className="vOpen">
          <button id="comicOpen"><i data-i="panels"></i>漫画分格</button>
          <button id="styleOpen"><i data-i="palette"></i>反推画师串</button>
        </div>
        <div id="dropArea">
          <div id="drop" className="drop">
            <svg className="uploader" viewBox="0 0 108 84" aria-hidden="true">
              <defs><linearGradient id="p" x2=".95" y2=".9"><stop stopColor="#ff9dc6"/><stop offset="1" stopColor="#e15b98"/></linearGradient><linearGradient id="l" x2=".7" y2=".9"><stop stopColor="#dfd1ff"/><stop offset="1" stopColor="#8e6ed6"/></linearGradient></defs>
              <g transform="rotate(-13 53 42)"><rect x="17" y="10" width="62" height="53" rx="10" fill="url(#l)"/></g>
              <g transform="rotate(9 55 50)"><rect x="27" y="19" width="64" height="52" rx="10" fill="url(#p)" stroke="#ffb7d6"/><circle cx="45" cy="35" r="6" fill="#fff2fa"/><path d="M34 55l10-8q3-3 6 0l6 5 12-13q3-3 6 0l10 10v10q0 5-5 5H39q-5 0-5-5Z" fill="#fff2fb"/></g>
              <circle cx="83" cy="64" r="15" fill="#fceaf7" stroke="#2b2034" strokeWidth="3"/><path d="M83 57v14m-7-7h14" stroke="#c53d81" strokeWidth="3" strokeLinecap="round"/>
              <path fill="#ff9ecc" d="M93 1l2 7 7 2-7 2-2 7-2-7-7-2 7-2zM10 54l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/>
            </svg>
            <strong className="drag-label">拖放图片到这里</strong><strong className="touch-label">从手机选择图片</strong>
            <small>支持 JPG、PNG、WebP 等格式，最大 45 MB</small>
            <ImageInput label="选择图片" onFile={onFile} />
            <div className="picker-actions"><span className="primary" aria-hidden="true"><i data-i="upload"></i>选择图片</span>
              <FilesButton onFile={onFile}/>
            </div>
            <button className="picker-trouble" id="uploadHelp">相册打不开？</button>
          </div>
          <div id="photo" hidden><button id="zoom" aria-label="放大原图"><img id="preview" alt="待识别图片"/></button>
            <div className="row file"><span id="filename"></span><button id="retry" title="重新识别" aria-label="重新识别"><i data-i="refresh"></i></button><span className="file-pick">更换<ImageInput label="更换图片" onFile={onFile}/></span><button id="remove" aria-label="移除图片" title="移除图片"><i data-i="x"></i></button></div>
          </div>
        </div>
        <div className="photoActions">
          <button id="enlarge" aria-haspopup="dialog"><i data-i="enlarge"></i>图像超分</button>
          <button id="sanitize" aria-haspopup="dialog"><i data-i="erase"></i>清除元数据</button>
        </div>
        <div className="row inspection">
          <label className="row toggle"><input type="checkbox" id="deep" defaultChecked/><span></span>精细识别</label>
          <button id="inspectRegion" hidden className="quiet"><i data-i="crop"></i>框选精查</button>
          <small id="deepHint">自动放大局部复核</small>
        </div>
        <div className="row rememberLine">
          <label className="row toggle"><input type="checkbox" id="rememberImages" defaultChecked/><span></span>保存图片历史</label>
          <button id="openShelf" className="quiet"><i data-i="history"></i>查看历史</button>
        </div>
        <div id="saveNotice"><span id="archiveStatus" role="status">原图和结果仅存在此浏览器</span><button id="retrySave" hidden>重试保存</button></div>
        <div className="row samples"><span>试试示例</span><div className="row" id="samples"></div></div>
        <div className="row small privacy"><i data-i="shield"></i>本机识别 · 首次加载约 218 MB，建议用 Wi-Fi</div>
      </section>
      <section className="panel writing">
        <div className="row heading"><h2><i data-i="type"></i>文字转 Tag</h2><button id="exampleText" className="quiet">填入示例</button></div>
        <div className="textarea"><textarea id="description" maxLength={5000} placeholder="用中文或英文描述画面，例如：白发金瞳的女孩，穿黑色百褶裙，站在夕阳下的海边…" aria-label="画面描述"></textarea><small id="counter">0 / 5000</small></div>
        <div className="row parsebar"><button id="clearText" className="quiet">清空文字</button><button id="parse" className="secondary"><i data-i="magic"></i>识别文字</button></div>
        <div id="textStatus" className="small" aria-live="polite"></div><details id="explainText" hidden><summary>查看识别依据</summary><div id="extracted"></div></details><div id="textHold" hidden></div>
      </section>
    </div>
    <section className="panel result" id="result">
      <div className="row heading"><h2><i data-i="tag"></i>Tag 工作台</h2><button id="network" className="quiet" title="查询状态与联网设置"><span className="dot"></span><span id="netLabel">D 站核对</span><i data-i="chevron"></i></button></div>
      <div className="modules">
        <button id="proseOpen" aria-expanded="false" aria-controls="prosePanel"><i data-i="magic"></i>自然语言生成<i data-i="down"></i></button>
        <button id="artistOpen" aria-haspopup="dialog"><i data-i="palette"></i>画师 Tag 搜索</button>
      </div>
      <div id="prosePanel" hidden>
        <div className="row draftControls">
          <select id="language" aria-label="描述语言"><option value="zh">中文</option><option value="en">English</option></select>
          <select id="length" aria-label="描述长度"><option value="long">详细</option><option value="short">精简</option></select>
          <button className="quiet" id="copyProse"><i data-i="copy"></i>复制描述</button>
        </div>
        <textarea id="draft" aria-label="自然语言描述" readOnly placeholder="上传图片、识别文字或添加 Tag，即可生成画面描述。"></textarea>
        <div className="small" id="proseHint">根据已选画面词在本机生成，随勾选同步更新。画师、元数据和负权重词不会写入。</div>
      </div>
      <div className="row entry">
        <div className="searchbox"><i data-i="search"></i><input id="manual" type="text" autoComplete="off" placeholder="搜索或填写 Tag，逗号分隔" aria-label="手动填写或搜索 Tag" maxLength={8192}/><button id="emptyInput" hidden aria-label="清除搜索"><i data-i="x"></i></button></div>
        <button className="secondary" id="add"><i data-i="plus"></i>添加</button>
        <div className="popup" id="suggest" hidden></div>
      </div>
      <div id="progress" hidden><div className="row"><strong id="task"></strong><button className="quiet" id="stop">停止</button></div><progress id="meter" max="100"></progress><div id="detail" className="small"></div></div>
      <div id="warning" role="alert" hidden></div>
      <div className="toolRow">
        <button id="localOpen"><i data-i="shield"></i>本地转换</button>
        <button id="weightsOpen"><i data-i="sliders"></i>自定义权重</button>
        <button id="reverseOpen"><i data-i="refresh"></i>二次反推</button>
      </div>
      <div className="row toolbar">
        <button id="level" className="quiet"><i data-i="sliders"></i><span id="levelName">更多细节</span><i data-i="down"></i></button>
        <div className="row"><button className="quiet" id="verify"><i data-i="refresh"></i>联网核对</button><button id="clear" className="quiet"><i data-i="trash"></i>清空内容</button></div>
      </div>
      <div id="notice" className="small" hidden></div>
      <div id="quick" hidden>
        <button id="toChain" title="查看已选提示词"><span id="pickedCount" aria-live="polite">已选 0</span><i data-i="down"></i></button>
        <div className="pickActions"><button id="pickAll">全选</button><button id="pickNone">全不选</button>
        <button className="primary" id="quickCopy"><i data-i="copy"></i>复制所选</button></div>
      </div>
      <div id="pickHelp" hidden>点击标签切换选中，点「⋯」修改分组和权重。<button id="undoTool" hidden>撤销上次调整</button></div>
      <div id="groups"></div>
      <div id="output">
        <div className="row"><h3>单行提示词 <span id="count">0</span></h3><button id="edit" className="quiet"><i data-i="pen"></i>编辑</button></div>
        <div id="chain" tabIndex={0} aria-label="单行提示词"></div>
        <div className="row actions"><label className="row toggle"><input type="checkbox" id="spaces" defaultChecked/><span></span>下划线转空格</label>
        <div className="row"><button id="download" className="secondary" aria-label="导出 TXT" title="导出 TXT"><i data-i="download"></i></button><button className="primary" id="copy"><i data-i="copy"></i>复制所选</button></div></div>
      </div>
    </section>
  </div>
  <footer className="row"><span>TagLens <b>3.2</b>　·　WD EVA02 Large v3</span><button id="license">数据与许可 <i data-i="external"></i></button></footer>
</main>
<dialog id="dialog" aria-labelledby="dialogTitle"><div className="row heading"><h2 id="dialogTitle"></h2><button id="close" aria-label="关闭"><i data-i="x"></i></button></div><div id="content"></div></dialog>
<div id="toast" role="status" hidden></div>

  </>;
}
