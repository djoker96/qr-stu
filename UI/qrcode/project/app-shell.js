/* ===== shared app shell: sidebar + topbar + theme/lang + i18n ===== */
(function(){
  const NAV = [
    {sec:{vi:'Làm việc',en:'Workspace'}},
    {id:'dashboard', href:'QR Dashboard (shadcn).html', icon:'layout-grid', vi:'Tổng quan', en:'Dashboard'},
    {id:'qr',        href:'QR List (shadcn).html',      icon:'qr-code',     vi:'Mã QR', en:'QR Codes', badge:'128'},
    {id:'campaigns', href:'#', icon:'flag',     vi:'Chiến dịch', en:'Campaigns'},
    {id:'bulk',      href:'#', icon:'layers',   vi:'Tạo hàng loạt', en:'Bulk Generate'},
    {id:'analytics', href:'QR Analytics (shadcn).html', icon:'bar-chart-3', vi:'Phân tích', en:'Analytics'},
    {sec:{vi:'Tài khoản',en:'Account'}},
    {id:'team',     href:'#', icon:'users',       vi:'Nhóm', en:'Team'},
    {id:'billing',  href:'#', icon:'credit-card', vi:'Thanh toán', en:'Billing'},
    {id:'settings', href:'#', icon:'settings',    vi:'Cài đặt', en:'Settings'},
  ];
  const SHELL_T = {
    vi:{ws:'Cà phê Mây', wssub:'Workspace · Business', plan_h:'Gói hiện tại', plan_q:'Dynamic QR', upgrade:'Nâng cấp', create:'Tạo QR'},
    en:{ws:'Mây Coffee', wssub:'Workspace · Business', plan_h:'Current plan', plan_q:'Dynamic QR', upgrade:'Upgrade', create:'Create QR'}
  };

  const App = window.App = {
    lang: localStorage.getItem('qr-lang') || 'vi',
    theme: localStorage.getItem('qr-theme') || 'light',
    active: 'dashboard',
    searchPH: {vi:'Tìm QR, chiến dịch, link…', en:'Search QR, campaigns, links…'},
    onLang: null
  };
  const L = (vi,en)=> App.lang==='en'?en:vi;

  function renderSidebar(){
    const t = SHELL_T[App.lang];
    const nav = NAV.map(n=>{
      if(n.sec) return `<div class="navsec">${n.sec[App.lang]}</div>`;
      const active = n.id===App.active ? 'active':'';
      return `<a class="navitem ${active}" href="${n.href}">${ic(n.icon)}<span>${L(n.vi,n.en)}</span>${n.badge?`<span class="badge">${n.badge}</span>`:''}</a>`;
    }).join('');
    return `
      <a class="brand" href="QR Dashboard (shadcn).html"><span class="logo">${ic('qr-code')}</span><b>QRStudio</b></a>
      <div class="wsswitch"><span class="ava">M</span><div style="flex:1;min-width:0"><div class="nm">${t.ws}</div><div class="role">${t.wssub}</div></div>${ic('chevrons-up-down','color:var(--muted-foreground);width:15px;height:15px')}</div>
      <nav style="display:flex;flex-direction:column;gap:2px">${nav}</nav>
      <div class="plancard">
        <div class="h">${ic('sparkles','width:13px;height:13px')}<span>${t.plan_h}</span></div>
        <div class="nm">Business</div>
        <div style="font-size:12px;color:var(--muted-foreground);display:flex;justify-content:space-between;margin-bottom:6px"><span>${t.plan_q}</span><span class="mono">64 / 100</span></div>
        <div class="bar"><i style="width:64%"></i></div>
        <button class="btn btn-primary btn-sm" style="width:100%;justify-content:center;margin-top:12px">${t.upgrade}</button>
      </div>`;
  }

  function renderTopbar(){
    const t = SHELL_T[App.lang];
    return `
      <div class="search">${ic('search','width:15px;height:15px')}<span>${App.searchPH[App.lang]}</span><kbd>⌘K</kbd></div>
      <div class="tbright">
        <a class="btn btn-primary" href="QR Wizard (shadcn).html">${ic('plus')}<span>${t.create}</span></a>
        <button class="iconbtn" id="langBtn" style="width:auto;padding:0 11px;font-size:12px;font-weight:600;font-family:'Geist Mono',monospace">${App.lang.toUpperCase()}</button>
        <button class="iconbtn" id="themeBtn">${ic(App.theme==='dark'?'sun':'moon')}</button>
        <button class="iconbtn">${ic('bell')}<span class="dot"></span></button>
        <div class="avatar">A</div>
      </div>`;
  }

  function ic(name, style=''){ return `<i data-lucide="${name}" ${style?`style="${style}"`:''}></i>`; }
  App.ic = ic;
  App.L = L;

  App.applyTheme = function(){
    document.documentElement.classList.toggle('dark', App.theme==='dark');
  };

  App.applyLang = function(){
    document.documentElement.lang = App.lang;
    const sb = document.getElementById('app-sidebar'); if(sb) sb.innerHTML = renderSidebar();
    const tb = document.getElementById('app-topbar'); if(tb) tb.innerHTML = renderTopbar();
    // translate page content marked [data-i18n]
    if(window.PAGE_I18N){
      const d = window.PAGE_I18N[App.lang]||{};
      document.querySelectorAll('[data-i18n]').forEach(el=>{const k=el.getAttribute('data-i18n'); if(d[k]!==undefined) el.innerHTML=d[k];});
    }
    if(typeof App.onLang==='function') App.onLang(App.lang);
    bindShell();
    if(window.lucide) lucide.createIcons();
  };

  function bindShell(){
    const lb=document.getElementById('langBtn');
    const tbn=document.getElementById('themeBtn');
    if(lb) lb.onclick=()=>{App.lang=App.lang==='vi'?'en':'vi';localStorage.setItem('qr-lang',App.lang);App.applyLang();};
    if(tbn) tbn.onclick=()=>{App.theme=App.theme==='dark'?'light':'dark';localStorage.setItem('qr-theme',App.theme);App.applyTheme();const b=document.getElementById('themeBtn');b.innerHTML=ic(App.theme==='dark'?'sun':'moon');if(window.lucide)lucide.createIcons();if(typeof App.onTheme==='function')App.onTheme();};
  }

  App.init = function(activeId){
    App.active = activeId || 'dashboard';
    App.applyTheme();
    document.getElementById('app-sidebar').innerHTML = renderSidebar();
    document.getElementById('app-topbar').innerHTML = renderTopbar();
    App.applyLang();
  };
})();
