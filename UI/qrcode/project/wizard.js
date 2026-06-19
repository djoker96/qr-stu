/* ===== QR Wizard — 3 steps ===== */
(function(){
  const $=s=>document.querySelector(s);
  const L=(vi,en)=>window.App.lang==='en'?en:vi;

  const state={
    step:1, type:'url',
    name:'Menu quán Q3', url:'https://maycoffee.vn/menu',
    folder:'restaurant', tags:'menu, q3',
    expiry:false, password:false, limit:false,
    fg:'#1a1a1a', bg:'#ffffff', pattern:0, logo:true, cta:true, gradient:false,
    fmt:'png', size:'1024'
  };

  const STEPS=[
    {k:'01', vi:'Nội dung', en:'Content', icon:'link'},
    {k:'02', vi:'Thiết kế', en:'Design', icon:'palette'},
    {k:'03', vi:'Xuất file', en:'Export', icon:'download'}
  ];

  const TYPES=[
    {id:'url', icon:'link', vi:'Liên kết', en:'URL'},
    {id:'text', icon:'type', vi:'Văn bản', en:'Text'},
    {id:'phone', icon:'phone', vi:'Điện thoại', en:'Phone'},
    {id:'email', icon:'mail', vi:'Email', en:'Email'},
    {id:'wifi', icon:'wifi', vi:'WiFi', en:'WiFi'},
    {id:'vcard', icon:'contact', vi:'vCard', en:'vCard'},
    {id:'app', icon:'smartphone', vi:'Tải app', en:'App'},
    {id:'file', icon:'file', vi:'Tệp tin', en:'File'},
    {id:'event', icon:'calendar', vi:'Sự kiện', en:'Event'},
    {id:'social', icon:'share-2', vi:'Mạng XH', en:'Social'},
    {id:'form', icon:'clipboard-list', vi:'Biểu mẫu', en:'Form'},
    {id:'landing', icon:'layout-template', vi:'Landing', en:'Landing'}
  ];
  const FG=['#1a1a1a','#3a5a40','#1d4ed8','#7c2d12','#581c87','#be123c'];
  const PATTERNS=['square','rounded','dots','classy'];
  const FORMATS=[
    {id:'png', ext:'PNG', vi:'Ảnh raster', en:'Raster image'},
    {id:'svg', ext:'SVG', vi:'Vector co giãn', en:'Scalable vector'},
    {id:'pdf', ext:'PDF', vi:'In ấn', en:'Print-ready'},
    {id:'jpg', ext:'JPG', vi:'Ảnh nén', en:'Compressed'},
    {id:'eps', ext:'EPS', vi:'In chuyên nghiệp', en:'Pro print'},
    {id:'webp', ext:'WebP', vi:'Web tối ưu', en:'Web-optimized'}
  ];

  /* ---- stepper ---- */
  function renderStepper(){
    let h='';
    STEPS.forEach((s,i)=>{
      const n=i+1;
      const cls=n===state.step?'active':n<state.step?'done':'';
      h+=`<div class="step ${cls}" data-step="${n}">
        <div class="dot">${n<state.step?'<i data-lucide="check"></i>':s.k}</div>
        <div class="lab"><span class="k">${L('Bước','Step')} ${s.k}</span><span class="v">${L(s.vi,s.en)}</span></div>
      </div>`;
      if(i<STEPS.length-1) h+=`<div class="line ${n<state.step?'done':''}"></div>`;
    });
    $('#stepper').innerHTML=h;
    document.querySelectorAll('#stepper .step').forEach(st=>st.onclick=()=>{const n=+st.dataset.step; if(n<state.step){state.step=n;render();}});
  }

  /* ---- step bodies ---- */
  function stepContent(){
    const t=TYPES.map(ty=>`
      <div class="typetile ${ty.id===state.type?'on':''}" data-type="${ty.id}">
        <div class="chk"><i data-lucide="check"></i></div>
        <i data-lucide="${ty.icon}"></i><span class="nm">${L(ty.vi,ty.en)}</span>
      </div>`).join('');
    return `
    <div class="card cardp" style="margin-bottom:16px">
      <div class="sectitle"><span class="n">1</span>${L('Chọn loại QR','Choose QR type')}<span style="margin-left:auto;font-weight:400;color:var(--muted-foreground);font-size:12px">${L('12 loại','12 types')}</span></div>
      <div class="typegrid" id="typegrid">${t}</div>
    </div>
    <div class="card cardp">
      <div class="sectitle"><span class="n">2</span>${L('Nội dung & chuyển hướng','Content & redirect')}<span class="badge2 primary" style="margin-left:auto">Dynamic</span></div>
      <div class="field"><label>${L('Tên QR (nội bộ)','QR name (internal)')}</label><div class="input"><input id="f-name" value="${state.name}"></div></div>
      <div class="field"><label>${L('Link đích','Destination URL')}</label><div class="input">${App.ic('link')}<input id="f-url" value="${state.url}"></div><span class="hint">${L('Có thể đổi link bất cứ lúc nào mà không tạo lại mã.','Change this link anytime without regenerating the code.')}</span></div>
      <div class="row2">
        <div class="field"><label>${L('Thư mục','Folder')}</label><div class="input sel">${L('Nhà hàng','Restaurant')}${App.ic('chevron-down')}</div></div>
        <div class="field"><label>Tags</label><div class="input"><input value="${state.tags}"></div></div>
      </div>
      <div style="border-top:1px solid var(--border);margin-top:6px;padding-top:4px">
        ${optRow('expiry', L('Hết hạn','Expiry date'), L('Vô hiệu hoá sau ngày đã chọn','Disable after a chosen date'))}
        ${optRow('password', L('Bảo vệ mật khẩu','Password protect'), L('Yêu cầu nhập mật khẩu trước khi mở','Require a password before opening'))}
        ${optRow('limit', L('Giới hạn lượt quét','Scan limit'), L('Dừng sau số lượt quét nhất định','Stop after N scans'))}
      </div>
    </div>`;
  }

  function optRow(key,title,sub){
    return `<div class="optrow"><div class="l">${title}<small>${sub}</small></div><div class="switch ${state[key]?'on':''}" data-opt="${key}"></div></div>`;
  }

  function stepDesign(){
    return `
    <div class="card cardp" style="margin-bottom:16px">
      <div class="sectitle"><span class="n">1</span>${L('Màu sắc','Colors')}</div>
      <div class="row2">
        <div class="field"><label>${L('Màu nền trước','Foreground')}</label>
          <div class="swatches" id="fgsw">${FG.map(c=>`<span class="sw ${c===state.fg?'on':''}" data-fg="${c}" style="background:${c}"></span>`).join('')}</div>
        </div>
        <div class="field"><label>${L('Màu nền','Background')}</label>
          <div class="swatches" id="bgsw">${['#ffffff','#f4f4f5','#ecfccb','#fef9c3'].map(c=>`<span class="sw ${c===state.bg?'on':''}" data-bg="${c}" style="background:${c}"></span>`).join('')}</div>
        </div>
      </div>
      <div class="optrow"><div class="l">${L('Chuyển sắc (gradient)','Gradient fill')}<small>${L('Phối 2 màu cho mã','Blend two colors')}</small></div><div class="switch ${state.gradient?'on':''}" data-opt="gradient"></div></div>
    </div>
    <div class="card cardp" style="margin-bottom:16px">
      <div class="sectitle"><span class="n">2</span>${L('Hoa văn & mắt QR','Pattern & eyes')}</div>
      <div class="patt" id="patt">${PATTERNS.map((p,i)=>`<div class="pattbox ${i===state.pattern?'on':''}" data-patt="${i}">${pattGlyph(i)}</div>`).join('')}</div>
    </div>
    <div class="card cardp">
      <div class="sectitle"><span class="n">3</span>${L('Logo & khung','Logo & frame')}</div>
      <div class="optrow"><div class="l">${L('Chèn logo giữa mã','Center logo')}<small>${L('PNG/SVG nền trong suốt','Transparent PNG/SVG')}</small></div><div class="switch ${state.logo?'on':''}" data-opt="logo"></div></div>
      <div class="optrow"><div class="l">${L('Khung + nhãn CTA','Frame + CTA label')}<small>${L('Thêm chữ “SCAN ME” quanh mã','Add a “SCAN ME” call-to-action')}</small></div><div class="switch ${state.cta?'on':''}" data-opt="cta"></div></div>
      <div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap">
        <button class="fbtn"><i data-lucide="upload"></i>${L('Tải logo','Upload logo')}</button>
        <button class="fbtn"><i data-lucide="layout-grid"></i>${L('Mẫu theo ngành','Industry templates')}</button>
      </div>
    </div>`;
  }

  function stepExport(){
    return `
    <div class="card cardp" style="margin-bottom:16px">
      <div class="sectitle"><span class="n">1</span>${L('Định dạng xuất','Export format')}</div>
      <div class="exportgrid" id="fmtgrid">${FORMATS.map(f=>`
        <div class="exptile ${f.id===state.fmt?'on':''}" data-fmt="${f.id}">
          <div class="ext">${f.ext}</div><div class="ds">${L(f.vi,f.en)}</div>
        </div>`).join('')}</div>
    </div>
    <div class="card cardp" style="margin-bottom:16px">
      <div class="sectitle"><span class="n">2</span>${L('Kích thước & chất lượng','Size & quality')}</div>
      <div class="row2">
        <div class="field"><label>${L('Kích thước (px)','Size (px)')}</label>
          <div class="tabs" id="sizeTabs" style="width:100%">${['512','1024','2048'].map(s=>`<button data-size="${s}" class="${s===state.size?'active':''}" style="flex:1;justify-content:center">${s}</button>`).join('')}</div>
        </div>
        <div class="field"><label>${L('Lề trắng (margin)','Quiet zone')}</label><div class="input sel">${L('Tiêu chuẩn (4 ô)','Standard (4 modules)')}${App.ic('chevron-down')}</div></div>
      </div>
      <div class="optrow"><div class="l">${L('Nền trong suốt','Transparent background')}<small>${L('Chỉ áp dụng cho PNG / SVG','PNG / SVG only')}</small></div><div class="switch" data-opt="transparent"></div></div>
    </div>
    <div class="card cardp">
      <div class="sectitle"><span class="n">3</span>${L('Tóm tắt','Summary')}</div>
      <div class="summ">
        ${sumRow(L('Loại','Type'),'Dynamic · '+(TYPES.find(t=>t.id===state.type)?L(TYPES.find(t=>t.id===state.type).vi,TYPES.find(t=>t.id===state.type).en):'URL'))}
        ${sumRow(L('Tên','Name'),state.name)}
        ${sumRow(L('Link đích','Destination'),state.url.replace('https://',''))}
        ${sumRow(L('Định dạng','Format'),state.fmt.toUpperCase()+' · '+state.size+'px')}
      </div>
    </div>`;
  }
  function sumRow(k,v){return `<div class="r"><span class="k">${k}</span><span class="v">${v}</span></div>`;}

  function pattGlyph(kind){
    const r=kind===1?'2px':kind===2?'50%':'0';
    const cells=[1,1,1,0,1, 1,0,1,1,0, 1,1,0,0,1, 0,1,0,1,1, 1,0,1,0,1];
    return `<div style="display:grid;grid-template-columns:repeat(5,4px);gap:1.5px">${cells.map(c=>`<i style="width:4px;height:4px;border-radius:${r};background:${c?'var(--foreground)':'transparent'}"></i>`).join('')}</div>`;
  }

  /* ---- preview ---- */
  function bigGlyph(){
    const base=[1,1,1,0,1,0,1, 1,0,1,1,0,1,1, 1,1,0,0,1,0,1, 0,0,1,0,1,1,0, 1,0,1,1,0,1,1, 1,1,0,0,1,0,0, 1,0,1,0,1,1,1];
    const r=state.pattern===1?'2px':state.pattern===2?'50%':state.pattern===3?'1px':'0';
    const cell=15;
    return `<div style="display:grid;grid-template-columns:repeat(7,${cell}px);gap:2px">${base.map(c=>`<i style="width:${cell}px;height:${cell}px;border-radius:${r};background:${c?state.fg:'transparent'}"></i>`).join('')}</div>`;
  }
  function renderPreview(){
    $('#pvqr').style.background=state.bg;
    $('#pvglyph').innerHTML=bigGlyph();
    const logo=$('#pvlogo'), cta=$('#pvcta');
    logo.style.display=state.logo?'grid':'none';
    logo.innerHTML=`<i data-lucide="coffee" style="width:22px;height:22px;color:${state.fg}"></i>`;
    cta.style.display=state.cta?'block':'none';
    cta.style.color=state.fg;
    cta.textContent=L('QUÉT MÃ','SCAN ME');
    // summary in preview card
    const ty=TYPES.find(t=>t.id===state.type);
    $('#pvsumm').innerHTML=`
      ${sumRow(L('Loại','Type'), ty?L(ty.vi,ty.en):'URL')}
      ${sumRow(L('Tên','Name'), state.name)}
      ${sumRow(L('Bước','Step'), state.step+' / 3')}`;
  }

  /* ---- main render ---- */
  function render(){
    renderStepper();
    const body=$('#stepBody');
    if(state.step===1) body.innerHTML=stepContent();
    else if(state.step===2) body.innerHTML=stepDesign();
    else body.innerHTML=stepExport();
    bindStep();
    renderPreview();
    // nav buttons
    $('#prevBtn').disabled = state.step===1;
    const nb=$('#nextBtn');
    if(state.step===3){ nb.querySelector('span').textContent=L('Tạo QR','Create QR'); nb.querySelector('[data-lucide]').setAttribute('data-lucide','check'); }
    else { nb.querySelector('span').textContent=L('Tiếp tục','Continue'); nb.querySelector('[data-lucide]').setAttribute('data-lucide','arrow-right'); }
    if(window.lucide) lucide.createIcons();
  }

  function bindStep(){
    // type tiles
    document.querySelectorAll('.typetile').forEach(t=>t.onclick=()=>{state.type=t.dataset.type;render();});
    // option switches
    document.querySelectorAll('[data-opt]').forEach(sw=>sw.onclick=()=>{const k=sw.dataset.opt; if(state[k]!==undefined){state[k]=!state[k];} sw.classList.toggle('on'); renderPreview(); if(window.lucide)lucide.createIcons();});
    // fg/bg swatches
    document.querySelectorAll('[data-fg]').forEach(s=>s.onclick=()=>{state.fg=s.dataset.fg;document.querySelectorAll('[data-fg]').forEach(x=>x.classList.remove('on'));s.classList.add('on');renderPreview();if(window.lucide)lucide.createIcons();});
    document.querySelectorAll('[data-bg]').forEach(s=>s.onclick=()=>{state.bg=s.dataset.bg;document.querySelectorAll('[data-bg]').forEach(x=>x.classList.remove('on'));s.classList.add('on');renderPreview();});
    document.querySelectorAll('[data-patt]').forEach(p=>p.onclick=()=>{state.pattern=+p.dataset.patt;document.querySelectorAll('[data-patt]').forEach(x=>x.classList.remove('on'));p.classList.add('on');renderPreview();});
    document.querySelectorAll('[data-fmt]').forEach(f=>f.onclick=()=>{state.fmt=f.dataset.fmt;document.querySelectorAll('[data-fmt]').forEach(x=>x.classList.remove('on'));f.classList.add('on');renderPreview();});
    document.querySelectorAll('[data-size]').forEach(b=>b.onclick=()=>{state.size=b.dataset.size;document.querySelectorAll('[data-size]').forEach(x=>x.classList.remove('active'));b.classList.add('active');renderPreview();});
    // text inputs
    const nm=$('#f-name'), url=$('#f-url');
    if(nm) nm.oninput=()=>{state.name=nm.value;renderPreview();};
    if(url) url.oninput=()=>{state.url=url.value;};
  }

  $('#nextBtn').onclick=()=>{ if(state.step<3){state.step++;render();window.scrollTo({top:0,behavior:'smooth'});} };
  $('#prevBtn').onclick=()=>{ if(state.step>1){state.step--;render();window.scrollTo({top:0,behavior:'smooth'});} };

  window.App.onLang=function(){ render(); };
  window.App.init('qr');
  render();
})();
