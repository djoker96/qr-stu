/* ===== app wiring: tabs, render, language, legend ===== */
(function(){
  const TABS = [
    {id:'sitemap', icon:'grid',   vi:'Sitemap',   en:'Sitemap',   cnt:'1'},
    {id:'public',  icon:'globe',  vi:'Public Web',en:'Public Web',cnt:'4'},
    {id:'app',     icon:'qr',     vi:'User App',  en:'User App',  cnt:'13'},
    {id:'admin',   icon:'shield', vi:'Admin',     en:'Admin',     cnt:'6'},
    {id:'flows',   icon:'flag',   vi:'Flows',     en:'Flows',     cnt:'5'},
  ];
  const HEAD = {
    sitemap:{vi:['Bản đồ sản phẩm','Cấu trúc tổng thể: Public Website · User App · Admin Panel — ánh xạ trực tiếp tới PRD.'],
             en:['Product map','Overall structure: Public Website · User App · Admin Panel — mapped to the PRD.']},
    public: {vi:['Public Website','Trang công khai để thu hút & chuyển đổi: Home, Pricing, Features, Đăng nhập/Đăng ký.'],
             en:['Public Website','Public pages to attract & convert: Home, Pricing, Features, Auth.']},
    app:    {vi:['User App','Không gian làm việc: tạo, quản lý, phân tích & thanh toán QR. Trọng tâm: Dashboard, Danh sách QR, Tạo QR, Analytics.'],
             en:['User App','Workspace: create, manage, analyze & bill QR. Focus: Dashboard, QR list, Create QR, Analytics.']},
    admin:  {vi:['Admin Panel','Vận hành nội bộ: doanh thu, người dùng, thanh toán, gói, kiểm duyệt, hỗ trợ & logs.'],
             en:['Admin Panel','Internal ops: revenue, users, payments, plans, moderation, support & logs.']},
    flows:  {vi:['User Flows','5 luồng quan trọng nhất theo PRD §10 — từ đăng ký tới gia hạn thất bại.'],
             en:['User Flows','The 5 most critical flows per PRD §10 — signup to renewal failure.']},
  };

  function renderTabs(){
    document.getElementById('tabs').innerHTML = TABS.map(t=>
      `<button class="tab ${t.id===WF.tab?'active':''}" data-tab="${t.id}">${ic(t.icon,15)}<span>${L(t.vi,t.en)}</span><span class="cnt">${t.cnt}</span></button>`
    ).join('');
  }

  function renderStage(){
    const h = HEAD[WF.tab][WF.lang];
    let screens='';
    if(WF.tab==='sitemap') screens = WF.sitemapScreens();
    else if(WF.tab==='public') screens = WF.publicScreens();
    else if(WF.tab==='app') screens = WF.appScreens();
    else if(WF.tab==='admin') screens = WF.adminScreens();
    else if(WF.tab==='flows') screens = WF.flowScreens();

    document.getElementById('stage').innerHTML = `
      <div class="tab-head">
        <div><h1>${h[0]}</h1></div>
        <p>${h[1]}</p>
        <div class="meta">QR SaaS Platform<br>${L('Wireframes · Mid-fi','Wireframes · Mid-fi')}<br>${L('1 phương án / màn','1 option / screen')}</div>
      </div>
      ${screens}`;
    window.scrollTo({top:0,behavior:'instant'});
  }

  function renderLang(){
    document.documentElement.lang = WF.lang;
    document.querySelectorAll('#lang button').forEach(b=>b.classList.toggle('active', b.dataset.lang===WF.lang));
    // legend text
    const lg = {
      vi:['Chú thích','Khối nội dung / ảnh placeholder','Vùng chờ / trống / kéo-thả','Hành động chính / dữ liệu','Trạng thái OK / hoàn tất','Cảnh báo / nhánh phụ','ghi chú thiết kế'],
      en:['Legend','Content block / image placeholder','Empty / drop zone','Primary action / data','OK / completed state','Warning / alt branch','design note']
    }[WF.lang];
    const ids=['legendTitle','lg1','lg2','lg3','lg4','lg5','lg6'];
    ids.forEach((id,i)=>{const el=document.getElementById(id); if(el) el.textContent=lg[i];});
  }

  function renderAll(){ renderTabs(); renderStage(); renderLang(); }

  // events
  document.getElementById('tabs').addEventListener('click', e=>{
    const t = e.target.closest('.tab'); if(!t) return;
    WF.tab = t.dataset.tab; localStorage.setItem('wf-tab', WF.tab);
    renderAll();
  });
  document.getElementById('lang').addEventListener('click', e=>{
    const b = e.target.closest('button'); if(!b) return;
    WF.lang = b.dataset.lang; localStorage.setItem('wf-lang', WF.lang);
    renderAll();
  });
  document.getElementById('legendToggle').addEventListener('click', ()=>{
    document.getElementById('legend').classList.toggle('show');
  });

  renderAll();
})();
