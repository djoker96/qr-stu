/* ===== wireframe component primitives ===== */

function gbar(w='100%', h){ return `<span class="gbar" style="width:${w};${h?`height:${h};`:''}"></span>`; }
function glines(n=3, last='62%', tight=false){
  let s='';
  for(let i=0;i<n;i++) s += gbar(i===n-1? last : (i%2? '92%':'100%'));
  return `<div class="glines ${tight?'tight':''}">${s}</div>`;
}
function gbox(label='', {h, w, dashed, cls=''}={}){
  return `<div class="gbox ${dashed?'dashed':''} ${cls}" style="${h?`height:${h};`:''}${w?`width:${w};`:''}">${label?`<span>${label}</span>`:''}</div>`;
}
/* a stylised QR glyph */
function qrGlyph(size=62){
  const cells = [
    1,1,1,0,1,1,1, 1,0,1,0,0,0,1, 1,1,0,1,1,0,1,
    0,0,1,0,1,1,0, 1,1,0,1,0,1,1, 1,0,1,0,1,0,0,
    1,1,1,0,0,1,1];
  return `<div class="qrglyph" style="width:${size}px;height:${size}px">${cells.map(c=>`<i class="${c?'':'off'}"></i>`).join('')}</div>`;
}
function qrMini(){ return `<span class="qrmini">${qrGlyph(20)}</span>`; }

function btn(text, variant='', icon){ return `<button class="wbtn ${variant}">${icon?ic(icon,14):''}${text}</button>`; }
function chip(text, {active, accent, ic:icn}={}){ return `<span class="chip ${active?'active':''} ${accent?'accent':''}">${icn?ic(icn,12):''}${text}</span>`; }
function badge(text, kind='mut', nodot=false){ return `<span class="badge ${kind} ${nodot?'nopt':''}">${text}</span>`; }
function field(label, ph='', {area, val, icon, toggle}={}){
  if(toggle!==undefined) return `<label class="field"><span class="flabel">${label}</span><div style="display:flex;align-items:center;gap:9px"><span class="toggle ${toggle?'on':''}"></span><span class="small muted">${ph}</span></div></label>`;
  return `<label class="field"><span class="flabel">${label}</span><span class="finput ${area?'area':''}">${icon?ic(icon,13):''}${val?`<span class="val">${val}</span>`:`<span class="ph">${ph}</span>`}</span></label>`;
}
function statCard(label, value, delta, {deltaDir='up', icon}={}){
  return `<div class="stat"><div class="lbl">${icon?ic(icon,13):''}${label}</div><div class="big">${value}</div>${delta?`<div class="delta ${deltaDir}">${delta}</div>`:''}</div>`;
}
function barChart(n=14, h='180px'){
  const hs=[40,62,48,75,55,82,68,90,72,60,85,78,95,70];
  let bars='';
  for(let i=0;i<n;i++) bars+=`<i style="height:${hs[i%hs.length]}%"></i>`;
  return `<div class="chart" style="height:${h}"><div class="bars">${bars}</div></div>`;
}
function lineChart(h='180px'){
  return `<div class="chart line" style="height:${h}"><svg viewBox="0 0 300 100" preserveAspectRatio="none"><polyline fill="none" stroke="var(--accent)" stroke-width="2" points="0,80 25,70 50,74 75,55 100,60 125,42 150,48 175,30 200,38 225,22 250,28 275,14 300,20"/><polyline fill="var(--accent-soft)" stroke="none" opacity=".5" points="0,80 25,70 50,74 75,55 100,60 125,42 150,48 175,30 200,38 225,22 250,28 275,14 300,20 300,100 0,100"/></svg></div>`;
}
function donut(label='Devices'){
  return `<div style="display:grid;place-items:center;height:180px"><svg width="120" height="120" viewBox="0 0 42 42"><circle cx="21" cy="21" r="15.9" fill="none" stroke="var(--fill)" stroke-width="6"/><circle cx="21" cy="21" r="15.9" fill="none" stroke="var(--accent)" stroke-width="6" stroke-dasharray="58 42" stroke-dashoffset="25"/><circle cx="21" cy="21" r="15.9" fill="none" stroke="var(--line-strong)" stroke-width="6" stroke-dasharray="27 73" stroke-dashoffset="-33"/><text x="21" y="22.5" text-anchor="middle" font-size="6" font-family="var(--mono)" fill="var(--ink-soft)">${label}</text></svg></div>`;
}
function ckRow(on){ return `<span class="ck ${on?'on':''}"></span>`; }

/* ---- app shell ---- */
function userNav(){
  return [
    {sec:L('Làm việc','Workspace')},
    {id:'dashboard', icon:'grid', vi:'Tổng quan', en:'Dashboard'},
    {id:'qr',        icon:'qr',   vi:'Mã QR', en:'QR Codes', pill:'128'},
    {id:'campaigns', icon:'flag', vi:'Chiến dịch', en:'Campaigns'},
    {id:'bulk',      icon:'layers', vi:'Tạo hàng loạt', en:'Bulk Generate'},
    {id:'analytics', icon:'chart', vi:'Phân tích', en:'Analytics'},
    {sec:L('Nội dung','Content')},
    {id:'landing',   icon:'window', vi:'Landing Page', en:'Landing Pages'},
    {id:'files',     icon:'doc', vi:'Tệp tin', en:'Files'},
    {id:'forms',     icon:'list', vi:'Biểu mẫu', en:'Forms'},
    {sec:L('Tài khoản','Account')},
    {id:'team',      icon:'users', vi:'Nhóm', en:'Team'},
    {id:'billing',   icon:'card', vi:'Thanh toán', en:'Billing'},
    {id:'api',       icon:'code', vi:'API', en:'API'},
    {id:'settings',  icon:'gear', vi:'Cài đặt', en:'Settings'},
  ];
}
function appShell(active, content, {ws=L('Cà phê Mây','Mây Coffee'), plan='Business'}={}){
  const nav = userNav().map(n=>{
    if(n.sec) return `<div class="nav-sec">${n.sec}</div>`;
    return `<div class="nav-item ${n.id===active?'active':''}">${ic(n.icon,16)}<span>${L(n.vi,n.en)}</span>${n.pill?`<span class="pill">${n.pill}</span>`:''}</div>`;
  }).join('');
  return `<div class="app">
    <aside class="sidebar">
      <div class="brand" style="padding:2px 4px 6px"><span class="mark" style="width:26px;height:26px">${ic('qr',13)}</span><b style="font-size:21px">QRStudio</b></div>
      <div class="ws-switch"><span class="ava">${ws[0]}</span><div style="flex:1"><div class="nm">${ws}</div><div class="sub">${L('chuyển workspace','switch workspace')}</div></div>${ic('menu',14)}</div>
      <nav class="nav">${nav}</nav>
      <div class="plan-card">
        <div class="h">${L('Gói hiện tại','Current plan')}</div>
        <div class="nm">${plan}</div>
        <div class="small muted" style="margin-bottom:6px">${L('Dynamic QR','Dynamic QR')} 64/100</div>
        <div class="progress"><i style="width:64%"></i></div>
        <button class="wbtn primary sm" style="width:100%;margin-top:10px;justify-content:center">${L('Nâng cấp','Upgrade')}</button>
      </div>
    </aside>
    <div class="main" style="display:flex;flex-direction:column">
      <header class="topbar">
        <div class="searchbar">${ic('search',14)}<span>${L('Tìm QR, chiến dịch, link…','Search QR, campaigns, links…')}</span></div>
        <div class="right">
          ${btn(L('Tạo QR','Create QR'),'primary','plus')}
          <div class="iconbtn">${ic('bell',16)}<span class="dot"></span></div>
          <div class="avatar">A</div>
        </div>
      </header>
      <div class="content" style="flex:1">${content}</div>
    </div>
  </div>`;
}
function pageH(title, crumb, actions=''){
  return `<div class="page-h"><div><div class="crumb">${crumb||''}</div><h3>${title}</h3></div>${actions?`<div class="actions">${actions}</div>`:''}</div>`;
}

/* ---- browser frame for public site ---- */
function browserFrame(url, content){
  return `<div>
    <div style="display:flex;align-items:center;gap:8px;padding:9px 13px;background:var(--paper-2);border-bottom:1.5px solid var(--line)">
      <span style="display:flex;gap:6px"><i style="width:11px;height:11px;border-radius:50%;background:var(--line-strong);display:block"></i><i style="width:11px;height:11px;border-radius:50%;background:var(--line);display:block"></i><i style="width:11px;height:11px;border-radius:50%;background:var(--line);display:block"></i></span>
      <span style="flex:1;background:var(--white);border:1.5px solid var(--line);border-radius:6px;height:28px;display:flex;align-items:center;gap:8px;padding:0 11px;font-family:var(--mono);font-size:11.5px;color:var(--ink-soft)">${ic('shield',12)}${url}</span>
    </div>
    ${content}
  </div>`;
}
function publicNav(active){
  const items=[['features',L('Tính năng','Features')],['pricing',L('Bảng giá','Pricing')],['usecases',L('Ứng dụng','Use cases')],['blog','Blog'],['faq','FAQ']];
  return `<div style="display:flex;align-items:center;gap:26px;padding:16px 30px;border-bottom:1.5px solid var(--line)">
    <div class="brand"><span class="mark" style="width:26px;height:26px">${ic('qr',13)}</span><b style="font-size:21px">QRStudio</b></div>
    <nav style="display:flex;gap:20px;font-size:13px;font-weight:600;color:var(--ink-soft)">${items.map(i=>`<span style="${i[0]===active?'color:var(--ink);border-bottom:2px solid var(--accent);padding-bottom:2px':''}">${i[1]}</span>`).join('')}</nav>
    <div style="margin-left:auto;display:flex;gap:10px;align-items:center">${btn(L('Đăng nhập','Log in'),'ghost')}${btn(L('Dùng thử miễn phí','Start free'),'primary')}</div>
  </div>`;
}

/* ---- screen wrapper ---- */
function screen(num, title, sub, body, ref, {flush}={}){
  return `<section class="screen">
    <div class="cap"><span class="num">${num}</span><h2>${title}</h2>${sub?`<span class="sub">${sub}</span>`:''}${ref?`<span class="ref">${ref}</span>`:''}</div>
    <div class="frame ${flush?'flush':''}">${body}</div>
  </section>`;
}
