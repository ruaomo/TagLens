import {imageFormat} from './tagging';
const size=b=>b<1048576?Math.ceil(b/1024)+' KB':(b/1048576).toFixed(1)+' MB';
export function imageTools({$,modal,icon,close,accept,current}){
  const open=superRes=>{
    let input,output,worker,src,download,token=0,w=0,h=0;
    const title=superRes?'图像超分':'清除元数据';
    modal(title,`
      <div class="imageLab">
        <div class="row fileHeading"><div id="labName">单独选图，不加入分析历史</div>
          <label class="secondary file-pick">${icon('photo')}选图<input type="file" class="image-input" id="labFile" aria-label="单独选择处理图片" accept="image/*"></label>
        </div>
        <div id="labStage" hidden>
          <div id="splitPreview"><img id="labSource" alt="原图预览"><img id="labResult" hidden alt="导出预览"><span id="splitLine" hidden></span></div>
          <div id="compare" hidden><div class="row"><small>原图</small><button class="quiet" id="detailView">放大细节</button><small>处理后</small></div>
            <input id="splitControl" type="range" aria-label="拖动对比原图与处理后" min="0" max="100" value="50">
          </div>
        </div>
        ${superRes?'<div class="labLine"><span>放大倍率</span><div class="labOptions"><button data-scale="2" aria-pressed="true">2×</button><button data-scale="4" aria-pressed="false">4×</button></div></div>':''}
        <div class="labLine"><span>导出格式</span><div class="labOptions"><button data-format="png" aria-pressed="true">PNG</button><button data-format="jpeg" aria-pressed="false">JPG</button></div></div>
        <div id="labDims" class="small" aria-live="polite"></div>
        <p class="labInfo">${superRes?'本机模型重建插画细节，4× 会连续处理两次。':''}仅从像素生成静态副本，移除 EXIF、GPS、XMP、提示词和注释。动图只保留首帧。画面中的可见文字、水印和原文件不变。</p>
        <div id="labStatus" role="status">单独选图仅在本机处理，不触发 Tag 识别。</div>
        <progress id="labProgress" max="100" hidden></progress>
        <div class="row labActions"><button id="labRun" class="primary" disabled>${superRes?'开始超分':'生成干净副本'}</button>
          <button id="labCancel" class="secondary" hidden>停止处理</button>
          <button id="labUse" class="secondary" hidden>用副本识别</button>
          <a id="labDownload" class="primary" hidden>${icon('download')}下载副本</a>
        </div>
      </div>`,()=>{
      const root=$('labStage'),before=$('labSource'),after=$('labResult'),msg=$('labStatus'),meter=$('labProgress');
      const run=$('labRun'),cancel=$('labCancel'),use=$('labUse'),save=$('labDownload'),select=$('labFile');
      const preview=$('splitPreview'),split=$('splitControl'),zoom=$('detailView');
      let scale=superRes?2:1,format='png',magnified=false;
      const alive=t=>t===token&&root.isConnected&&$('dialog').open;
      const options=[...$('content').querySelectorAll('[data-scale],[data-format]')];
      function release(){
        worker?.terminate();worker=null;
        if(download)URL.revokeObjectURL(download);
        download=output=null;
        if(!root.isConnected)return;
        after.removeAttribute('src');save.removeAttribute('href');
        save.hidden=use.hidden=after.hidden=cancel.hidden=meter.hidden=$('compare').hidden=$('splitLine').hidden=true;
        run.hidden=select.disabled=false;
        for(const el of options)el.disabled=false;
        magnified=false;applyZoom();
      }
      function limits(){
        const width=w*scale,height=h*scale;
        const over=width*height>33554432||Math.max(width,height)>16384;
        run.disabled=!input||over;
        $('labDims').textContent=input?(w+' × '+h+' px  →  '+width+' × '+height+' px  ·  '+(format==='png'?'保留透明度':'白底 · 96% 品质')):'';
        msg.textContent=over?(scale>1?'输出超过 3355 万像素或单边 16384，请降低倍率或选择较小图片。':'原图太大，请选择较小图片。'):input?'准备就绪 · 不会覆盖原图':'单独选图仅在本机处理，不触发 Tag 识别。';
      }
      function applyZoom(){
        preview.classList.toggle('zoomed',magnified);zoom.textContent=magnified?'查看全图':'放大细节';
        preview.style.setProperty('--cx','50%');preview.style.setProperty('--cy','50%');
      }
      zoom.onclick=()=>{magnified=!magnified;applyZoom()};
      preview.onclick=e=>{
        if(!output)return;
        const bounds=preview.getBoundingClientRect();
        if(!magnified){magnified=true;applyZoom()}
        preview.style.setProperty('--cx',(e.clientX-bounds.left)*100/bounds.width+'%');
        preview.style.setProperty('--cy',(e.clientY-bounds.top)*100/bounds.height+'%');
      };
      split.oninput=()=>preview.style.setProperty('--divider',split.value+'%');
      $('dialog').addEventListener('close',()=>{
        token++;release();if(src)URL.revokeObjectURL(src);src=input=null;
      },{once:true});
      async function load(file){
        if(!file)return;
        const seq=++token;release();
        if(src)URL.revokeObjectURL(src);
        src=input=null;w=h=0;
        root.hidden=run.disabled=true;$('labDims').textContent='';
        $('labName').textContent=file.name;msg.textContent='正在读取图片…';
        try{
          if(!file.size||file.size>45*1024*1024)throw Error('请选择 45 MB 以内的图片。');
          const type=imageFormat(await file.slice(0,40).arrayBuffer());
          if(!alive(seq))return;
          if(!type)throw Error('不支持该格式，请选择 PNG、JPG、WebP 等图片。');
          const blob=file.slice(0,file.size,type);
          src=URL.createObjectURL(blob);before.src=src;
          await before.decode();
          if(!alive(seq))return;
          w=before.naturalWidth;h=before.naturalHeight;
          input=blob;
          preview.style.aspectRatio=w+' / '+h;
          preview.style.width='min(100%, '+(32*w/h)+'dvh)';
          root.hidden=false;limits();
        }catch(e){if(alive(seq))msg.textContent=/[\u4e00-\u9fff]/.test(e.message)?e.message:'无法读取图片，请更换文件或格式。'}
      }
      select.onchange=()=>{load(select.files?.[0]);select.value=''};
      for(const el of options)el.onclick=()=>{
        if(el.getAttribute('aria-pressed')==='true')return;
        if(el.dataset.scale)scale=+el.dataset.scale;
        if(el.dataset.format)format=el.dataset.format;
        for(const b of options)b.setAttribute('aria-pressed',String(b.dataset.scale?scale===+b.dataset.scale:format===b.dataset.format));
        release();limits();
      };
      cancel.onclick=()=>{token++;release();limits();msg.textContent='已停止处理'};
      run.onclick=async()=>{
        if(!input||run.disabled||worker)return;
        const seq=++token;
        run.hidden=select.disabled=true;cancel.hidden=meter.hidden=false;
        for(const b of options)b.disabled=true;
        msg.textContent='正在读取原始尺寸…';meter.value=0;
        function fail(message){
          if(!alive(seq))return;
          release();limits();msg.textContent=message;
        }
        try{
          // Canvas decoding honors display orientation and uses the default
          // frame when drawing an animated HTML image.
          const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
          const ctx=canvas.getContext('2d',{willReadFrequently:true});
          ctx.drawImage(before,0,0,w,h);
          const pixels=ctx.getImageData(0,0,w,h).data;
          canvas.width=canvas.height=1;
          worker=new Worker('/engine/export-image.mjs?v=26',{type:'module',name:'TagLens · 本机图像处理'});
          worker.onerror=()=>fail('图像组件未能运行，请刷新页面或更换浏览器。');
          worker.onmessage=({data})=>{
            if(!alive(seq))return;
            if(data.type==='progress'){msg.textContent=data.text+' · '+data.pct+'%';meter.value=data.pct;return}
            if(data.type==='error')return fail(data.message);
            if(data.type!=='done')return;
            worker.terminate();worker=null;
            const name='TagLens-'+(superRes?'x'+scale:'clean')+(format==='png'?'.png':'.jpg');
            output=new File([data.blob],name,{type:data.blob.type});
            download=URL.createObjectURL(output);
            after.src=download;save.href=download;save.download=name;
            select.disabled=false;for(const b of options)b.disabled=false;
            meter.hidden=cancel.hidden=true;
            save.hidden=use.hidden=after.hidden=$('compare').hidden=$('splitLine').hidden=false;
            use.hidden=output.size>45*1024*1024;
            split.value='50';split.oninput();
            msg.textContent='已生成无元数据副本 · '+size(output.size)+(use.hidden?' · 超过识别上限，可直接下载':' · 可拖动滑块对比');
            save.scrollIntoView({block:'nearest'});
          };
          worker.postMessage({pixels,width:w,height:h,scale,format},[pixels.buffer]);
        }catch{fail('图片尺寸超过设备可用空间，请尝试更小的图片。')}
      };
      use.onclick=()=>{const file=output;if(file){close();accept(file)}};
      if(current())load(current());
    });
  };
  $('enlarge').onclick=()=>open(true);
  $('sanitize').onclick=()=>open(false);
}
