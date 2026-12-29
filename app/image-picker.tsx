import React, { useEffect, useRef, useState } from "react";
import { Check, ClipboardPaste, Copy, FolderOpen, Globe, Images, Upload } from "lucide-react";
import {Modal} from "./overlay";
import {copyToClipboard} from "./tagging";

type Pick = (file: File) => void;

// The file control itself receives the pointer event. This works even when
// the browser does not allow synthetic clicks on a hidden file input.
export function ImageInput({label, onFile, browse=false}:{
  label:string; onFile:Pick; browse?:boolean;
}) {
  const field = useRef<HTMLInputElement>(null);
  const seen = useRef<File|null>(null);
  const receive = (el: HTMLInputElement) => {
    const file = el.files?.[0];
    if (!file || file===seen.current) return;
    seen.current=file;
    onFile(file);
  };
  useEffect(()=>{
    // The visitor can pick an image before the app has hydrated.
    if (field.current?.files?.length) receive(field.current);
  },[]);
  return <input type="file" ref={field} className="image-input"
    aria-label={label} accept={browse?undefined:"image/*"}
    onClick={e=>{seen.current=null; e.currentTarget.value=""}}
    onInput={e=>receive(e.currentTarget)} onChange={e=>receive(e.currentTarget)}/>;
}

export function FilesButton({onFile,label="从文件选择"}:{onFile:Pick;label?:string}){
  return <span className="secondary file-pick">
    <FolderOpen/>{label}<ImageInput label={label} browse onFile={onFile}/>
  </span>
}

export function UploadHelp({onFile,close}:{onFile:Pick;close:()=>void}) {
  const [copied,setCopied]=useState(false);
  const [message,setMessage]=useState("");
  const field=useRef<HTMLInputElement>(null);
  const address=window.location.origin+"/";
  const android=/Android/i.test(navigator.userAgent);
  const chromeUrl="intent://"+window.location.host+"/#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url="+encodeURIComponent(address)+";end";
  async function copyLink(){
    try {await copyToClipboard(address);setCopied(true);setMessage("")}
    catch {field.current?.select();setMessage("请长按选中的网址复制。")}
  }
  return <Modal title="手机上传帮助" icon={<Images/>} close={close}>
    <div className="picker-help">
      <h3>没有弹出相册？</h3>
      <p>试试手机的文件管理器，或在相册里复制图片后长按下方输入框粘贴。</p>
      <div className="picker-actions">
        <FilesButton onFile={onFile}/>
        <span className="primary file-pick"><Upload/>选择图片<ImageInput label="选择图片" onFile={onFile}/></span>
      </div>
      <label className="paste-target"><ClipboardPaste/>
        <textarea aria-label="长按粘贴图片" placeholder="长按此处粘贴图片" value="" rows={1}
          autoComplete="off" onChange={()=>{}}
          onPaste={e=>{
            e.preventDefault();
            const file=Array.from(e.clipboardData.files).find(f=>f.type.startsWith("image/")) ||
              Array.from(e.clipboardData.items).find(i=>i.kind==="file"&&i.type.startsWith("image/"))?.getAsFile();
            if(file) onFile(file);
            else setMessage("未读到图片，请复制图片本身或使用手机浏览器。");
          }}/>
      </label>
      <h3>在手机浏览器里打开</h3>
      <p>部分应用内页面无法调用相册。复制下方网址，在 Chrome、Safari 或手机自带浏览器中打开，直接选择图片，无需登录。</p>
      <input ref={field} type="text" className="site-url" readOnly aria-label="网站地址" value={address} onClick={e=>e.currentTarget.select()}/>
      <div className="picker-actions">
        <button className="primary" onClick={copyLink}>{copied?<Check/>:<Copy/>}{copied?"已复制网址":"复制网址"}</button>
        {android&&window.location.protocol==="https:"&&<a className="secondary" href={chromeUrl}><Globe/>用 Chrome 打开</a>}
      </div>
      <p role="status">{message}</p>
    </div>
  </Modal>
}

