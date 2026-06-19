/* ===== QR Detail page ===== */
(function(){
  const $=s=>document.querySelector(s);
  const L=(vi,en)=>window.App.lang==='en'?en:vi;

  window.PAGE_I18N={
    vi:{
      crumb_qr:'Mã QR', crumb_id:'#QR-1042',
      det_title:'Thông tin', dest_title:'Link đích (Dynamic)',
      s_total:'Tổng quét', s_unique:'Độc nhất', s_today:'Hôm nay', s_repeat:'Quét lại',
      s_vs:'so kỳ trước', s_today_vs:'so hôm qua',
      tab_ana:'Phân tích', tab_detail:'Chi tiết', tab_rules:'Redirect rules', tab_log:'Scan log',
      dl_png:'PNG', dl_svg:'SVG', dl_pdf:'PDF',
      pause:'Tạm dừng', archive:'Lưu trữ', edit:'Chỉnh sửa', dup:'Nhân bản',
      save:'Lưu thay đổi', cancel:'Huỷ',
      k_type:'Loại', k_dest:'Link đích', k_camp:'Chiến dịch', k_folder:'Thư mục',
      k_tags:'Tags', k_owner:'Người tạo', k_created:'Tạo lúc', k_updated:'Cập nhật',
      rule_add:'Thêm rule',
      rule_h_cond:'Điều kiện', rule_h_dest:'Chuyển tới', rule_h_pct:'% Traffic',
      log_h_time:'Thời gian', log_h_loc:'Vị trí', log_h_dev:'Thiết bị', log_h_os:'OS',
      chart_title:'Lượt quét 30 ngày',
    },
    en:{
      crumb_qr:'QR Codes', crumb_id:'#QR-1042',
      det_title:'Details', dest_title:'Destination (Dynamic)',
      s_total:'Total scans', s_unique:'Unique', s_today:'Today', s_repeat:'Repeat',
      s_vs:'vs last period', s_today_vs:'vs yesterday',
      tab_ana:'Analytics', tab_detail:'Details', tab_rules:'Redirect rules', tab_log:'Scan log',
      dl_png:'PNG', dl_svg:'SVG', dl_pdf:'PDF',
      pause:'Pause', archive:'Archive', edit:'Edit', dup:'Duplicate',
      save:'Save changes', cancel:'Cancel',
      k_type:'Type', k_dest:'Destination', k_camp:'Campaign', k_folder:'Folder',
      k_tags:'Tags', k_owner:'Owner', k_created:'Created', k_updated:'Updated',
      rule_add:'Add rule',
      rule_h_cond:'Condition', rule_h_dest:'Redirect to', rule_h_pct:'% Traffic',
      log_h_time:'Time', log_h_loc:'Location', log_h_dev:'Device', log_h_os:'OS',
      chart_title:'Scans — 30 days',
    }
  };

  /* ---- data ---- */
  const SCANS=[820,910,760,1180,1020,1340,1210,980,1450,1320,1100,1580,1390,1240,1690,1520,1410,1780,1650,1490,1920,1740,1610,2050,1880,1720,2180,1990,2240,2360];
  const DAY_LABELS=['1/5','','','','','8/5','','','','','15/5','','','','','22/5','','','','','29/5','','','','','5/6','','','','14/6'];
  const RULES=[
    {cond:'iOS', dest:'apps.apple.com/vn/maycoffee', pct:'35%'},
    {cond:'Android', dest:'play.google.com/store/maycoffee', pct:'28%'},
    {cond:'Singapore', dest:'maycoffee.sg/menu', pct:'15%'},
    {cond:L('Mặc định','Default'), dest:'maycoffee.vn/menu', pct:'22%'}
  ];
  const SCAN_LOG=[
    {t:'14/06 16:42', loc:'Hà Nội, VN', dev:'iPhone 15', os:'iOS 17', new:true},
    {t:'14/06 16:41', loc:'TP. HCM, VN', dev:'Samsung S24', os:'Android 14', new:true},
    {t:'14/06 16:38', loc:'Đà Nẵng, VN', dev:'Chrome/Win', os:'Windows 11', new:false},
    {t:'14/06 16:30', loc:'Singapore, SG', dev:'iPhone 14', os:'iOS 17', new:true},
    {t:'14/06 16:18', loc:'Cần Thơ, VN', dev:'Xiaomi 13', os:'Android 13', new:false},
    {t:'14/06 15:55', loc:'Hải Phòng, VN', dev:'Safari/Mac', os:'macOS 14', new:true},
    {t:'14/06 15:40', loc:'Hà Nội, VN', dev:'Firefox/Win', os:'Windows 10', new:false},
    {t:'14/06 15:22', loc:'TP. HCM, VN', dev:'iPhone 13', os:'iOS 16', new:true}
  ];

  let activeTab='ana';

  /* ---- QR glyph ---- */
  function qrGlyph(size, fg='var(--foreground)'){
    const cells=[1,1,1,0,1,0,1, 1,0,1,1,0,1,1, 1,1,0,0,1,0,1, 0,0,1,0,1,1,0, 1,0,1,1,0,1,1, 1,1,0,0,1,0,0, 1,0,1,0,1,1,1];
    const cell=(size-6)/7;
    return `<div style="display:grid;grid-template-columns:repeat(7,${cell}px);gap:${cell*.12}px">${cells.map(c=>`<i style="width:${cell}px;height:${cell}px;border-radius:${cell*.08}px;background:${c?fg:'transparent'}"></i>`).join('')}</div>`;
  }

  /* ---- page actions ---- */
  function renderActions(){
    const d=window.PAGE_I18N[window.App.lang];
    $('#pageActions').innerHTML=`
      <span class="badge2 ok dot">${L('Đang chạy','Active')}</span>
      <button class="btn btn-outline"><i data-lucide="copy"></i>${d.dup}</button>
      <button class="btn btn-outline"><i data-lucide="pause"></i>${d.pause}</button>
      <button class="btn btn-primary"><i data-lucide="pencil"></i>${d.edit}</button>`;
  }

  /* ---- QR canvas ---- */
  function renderQRCanvas(){
    $('#qrGlyphBig').innerHTML=qrGlyph(168,'var(--foreground)');
    $('#ctaLabel').style.color='var(--muted-foreground)';
    const d=window.PAGE_I18N[window.App.lang];
    $('#dlRow').innerHTML=['PNG','SVG','PDF'].map(fmt=>`
      <button class="btn btn-outline btn-sm" style="justify-content:center">
        <i data-lucide="download"></i>${fmt}
      </button>`).join('');
    $('#dangerZone').innerHTML=`
      <button class="btn btn-ghost btn-sm" style="flex:1;justify-content:center;color:var(--muted-foreground)"><i data-lucide="archive"></i>${d.archive}</button>
      <button class="btn btn-ghost btn-sm" style="flex:1;justify-content:center;color:var(--destructive)"><i data-lucide="trash-2"></i>${L('Xoá','Delete')}</button>`;
  }

  /* ---- KV grid ---- */
  function renderKV(){
    const d=window.PAGE_I18N[window.App.lang];
    const items=[
      [d.k_type,`<span class="badge2 primary">Dynamic · URL</span>`],
      [d.k_dest,`<span class="tag"><i data-lucide="external-link" style="width:11px;height:11px"></i>maycoffee.vn/menu</span>`],
      [d.k_camp,`<span class="tag"><i data-lucide="flag" style="width:11px;height:11px"></i>${L('Tết 2026','Tet 2026')}</span>`],
      [d.k_folder,`<span class="tag"><i data-lucide="folder" style="width:11px;height:11px"></i>${L('Nhà hàng','Restaurant')}</span>`],
      [d.k_tags,`<span class="tag">menu</span> <span class="tag">q3</span>`],
      [d.k_owner,'An Nguyen'],
      [d.k_created,'12/01/2026'],
      [d.k_updated,'02/06/2026']
    ];
    $('#kvGrid').innerHTML=items.map(([k,v])=>`
      <div class="kv"><span class="k">${k}</span><span class="v">${v}</span></div>`).join('');
  }

  /* ---- dest actions ---- */
  function renderDestActions(){
    const d=window.PAGE_I18N[window.App.lang];
    $('#destActions').innerHTML=`
      <button class="btn btn-primary btn-sm" style="flex:1;justify-content:center"><i data-lucide="check"></i>${d.save}</button>
      <button class="btn btn-ghost btn-sm">${d.cancel}</button>`;
  }

  /* ---- stat cards ---- */
  function renderStats(){
    const d=window.PAGE_I18N[window.App.lang];
    const cards=[
      {k:'s_total', val:'12,402', delta:'+18%', dir:'up', icon:'scan-line', vs:'s_vs'},
      {k:'s_unique', val:'9,810',  delta:'+11%', dir:'up', icon:'fingerprint', vs:'s_vs'},
      {k:'s_today', val:'214',    delta:'+6%',  dir:'up', icon:'clock', vs:'s_today_vs'},
      {k:'s_repeat', val:'2,592',  delta:null,   dir:'up', icon:'repeat-2', vs:null}
    ];
    $('#statCards').innerHTML=cards.map(c=>`
      <div class="card stat">
        <div class="top"><span class="lbl">${d[c.k]}</span><span class="ic"><i data-lucide="${c.icon}"></i></span></div>
        <div class="big">${c.val}</div>
        <div class="foot">${c.delta?`<span class="trend ${c.dir==='up'?'up':'dn'}"><i data-lucide="trending-up"></i>${c.delta}</span><span>${d[c.vs]}</span>`:''}</div>
      </div>`).join('');
  }

  /* ---- page tabs ---- */
  function renderPageTabs(){
    const d=window.PAGE_I18N[window.App.lang];
    const tabs=[['ana',d.tab_ana],['detail',d.tab_detail],['rules',d.tab_rules],['log',d.tab_log]];
    $('#pageTabs').innerHTML=tabs.map(([id,label])=>`
      <div class="page-tab ${id===activeTab?'active':''}" data-tab="${id}">${label}</div>`).join('');
    document.querySelectorAll('.page-tab').forEach(t=>t.onclick=()=>{activeTab=t.dataset.tab;renderPageTabs();renderTabContent();});
  }

  /* ---- tab content ---- */
  function renderTabContent(){
    const d=window.PAGE_I18N[window.App.lang];
    if(activeTab==='ana') renderAnaTab(d);
    else if(activeTab==='detail') renderDetailTab(d);
    else if(activeTab==='rules') renderRulesTab(d);
    else renderLogTab(d);
    if(window.lucide) lucide.createIcons();
  }

  /* analytics tab */
  function renderAnaTab(d){
    const W=680,H=160,pad=6;
    const max=Math.max(...SCANS)*1.1;
    const toX=(i)=>pad+(W-pad*2)*i/(SCANS.length-1);
    const toY=(v)=>H-pad-((v/max)*(H-pad*2));
    const pts=SCANS.map((v,i)=>[toX(i),toY(v)]);
    let path=`M${pts[0]}`;
    for(let i=0;i<pts.length-1;i++){const cx=(pts[i][0]+pts[i+1][0])/2;path+=` C${cx},${pts[i][1]},${cx},${pts[i+1][1]},${pts[i+1]}`;}
    const area=path+` L${toX(SCANS.length-1)},${H} L${toX(0)},${H} Z`;
    let grid='';
    for(let g=0;g<4;g++){const gy=pad+g*((H-pad*2)/3);grid+=`<line x1="${pad}" y1="${gy}" x2="${W-pad}" y2="${gy}" stroke="var(--border)" stroke-width="1"/>`;}

    $('#tabContent').innerHTML=`
      <div style="margin-bottom:8px;font-size:13px;font-weight:600;color:var(--muted-foreground)">${d.chart_title}</div>
      <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" style="width:100%;height:160px;display:block">
        <defs><linearGradient id="dg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="var(--primary)" stop-opacity="0.3"/><stop offset="100%" stop-color="var(--primary)" stop-opacity="0"/></linearGradient></defs>
        ${grid}
        <path d="${area}" fill="url(#dg)"/>
        <path d="${path}" fill="none" stroke="var(--primary)" stroke-width="2.5" stroke-linecap="round"/>
        <circle cx="${pts[pts.length-1][0]}" cy="${pts[pts.length-1][1]}" r="4" fill="var(--primary)" stroke="var(--card)" stroke-width="2.5"/>
      </svg>
      <div style="position:relative;height:20px;margin:4px 4px 0">
        ${DAY_LABELS.map((l,i)=>l?`<span style="position:absolute;left:${(i/(DAY_LABELS.length-1)*100).toFixed(1)}%;transform:translateX(-50%);font-size:10px;color:var(--muted-foreground);font-family:'Geist Mono',monospace;white-space:nowrap">${l}</span>`:'').join('')}
      </div>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:18px;padding-top:16px;border-top:1px solid var(--border)">
        ${[[L('Thiết bị di động','Mobile'),'68%','smartphone'],[L('Từ VN','From VN'),'82%','map-pin'],[L('iOS','iOS'),'52%','tablet']].map(([l,v,ic])=>`
          <div style="display:flex;align-items:center;gap:10px">
            <span style="width:32px;height:32px;border-radius:8px;background:var(--secondary);display:grid;place-items:center;flex:none"><i data-lucide="${ic}" style="width:15px;height:15px;color:var(--muted-foreground)"></i></span>
            <div><div style="font-size:11.5px;color:var(--muted-foreground)">${l}</div><div style="font-family:'Geist Mono',monospace;font-weight:600;font-size:16px">${v}</div></div>
          </div>`).join('')}
      </div>`;
  }

  /* detail tab */
  function renderDetailTab(d){
    $('#tabContent').innerHTML=`
      <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:14px 28px">
        ${[
          [d.k_type,'Dynamic · URL','badge'],
          ['Short link','qrs.io/mq3','mono'],
          [d.k_dest,'https://maycoffee.vn/menu','mono'],
          [d.k_camp,L('Tết 2026','Tet 2026'),'text'],
          [d.k_folder,L('Nhà hàng','Restaurant'),'text'],
          [d.k_tags,'menu, q3','text'],
          [d.k_owner,'An Nguyen','text'],
          [d.k_created,'12/01/2026 · 09:42','mono'],
          [d.k_updated,'02/06/2026 · 14:18','mono'],
          [L('Mức sửa lỗi','Error correction'),'H (30%)','text'],
          [L('Kích thước','Size'),'1024×1024 px','mono'],
          [L('Định dạng','Format'),'PNG · SVG · PDF','text']
        ].map(([k,v,type])=>`
          <div style="padding:12px 0;border-bottom:1px solid var(--border)">
            <div style="font-size:11.5px;color:var(--muted-foreground);margin-bottom:4px">${k}</div>
            <div style="font-size:13px;font-weight:500;${type==='mono'?`font-family:'Geist Mono',monospace;font-size:12px`:''}">
              ${type==='badge'?`<span class="badge2 primary">${v}</span>`:v}
            </div>
          </div>`).join('')}
      </div>`;
  }

  /* redirect rules tab */
  function renderRulesTab(d){
    const rules=RULES.map(r=>({...r, cond:r.cond==='Default'||r.cond==='Mặc định'?L('Mặc định','Default'):r.cond}));
    $('#tabContent').innerHTML=`
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px">
        <div style="font-size:13px;color:var(--muted-foreground)">${L('Chuyển hướng có điều kiện theo OS, vị trí, thiết bị.','Conditional redirect by OS, location, or device.')}</div>
        <button class="btn btn-primary btn-sm"><i data-lucide="plus"></i>${d.rule_add}</button>
      </div>
      <table style="width:100%;border-collapse:collapse">
        <thead><tr>
          <th style="text-align:left;font-size:11.5px;font-weight:500;color:var(--muted-foreground);padding:9px 0;border-bottom:1px solid var(--border)">${d.rule_h_cond}</th>
          <th style="text-align:left;font-size:11.5px;font-weight:500;color:var(--muted-foreground);padding:9px 14px;border-bottom:1px solid var(--border)">${d.rule_h_dest}</th>
          <th style="text-align:right;font-size:11.5px;font-weight:500;color:var(--muted-foreground);padding:9px 0;border-bottom:1px solid var(--border)">${d.rule_h_pct}</th>
          <th style="width:40px;border-bottom:1px solid var(--border)"></th>
        </tr></thead>
        <tbody>${rules.map((r,i)=>`
          <tr>
            <td style="padding:11px 0;border-bottom:1px solid var(--border)"><span class="rule-tag">${r.cond==='Mặc định'||r.cond==='Default'?`<i data-lucide="globe" style="width:12px;height:12px"></i>${r.cond}`:`<i data-lucide="${r.cond==='iOS'?'smartphone':r.cond==='Android'?'tablet':'map-pin'}" style="width:12px;height:12px"></i>${r.cond}`}</span></td>
            <td style="padding:11px 14px;border-bottom:1px solid var(--border);font-family:'Geist Mono',monospace;font-size:12px;color:var(--muted-foreground)">${r.dest}</td>
            <td style="padding:11px 0;border-bottom:1px solid var(--border);text-align:right;font-family:'Geist Mono',monospace;font-weight:600">${r.pct}</td>
            <td style="padding:11px 0;border-bottom:1px solid var(--border);text-align:center;color:var(--muted-foreground)"><i data-lucide="more-horizontal" style="width:15px;height:15px;cursor:pointer"></i></td>
          </tr>`).join('')}
        </tbody>
      </table>
      <div style="margin-top:14px;padding:12px;border-radius:var(--radius);background:color-mix(in oklch,var(--primary) 8%,transparent);border:1px solid color-mix(in oklch,var(--primary) 30%,transparent);font-size:12.5px;color:var(--muted-foreground);display:flex;gap:8px;align-items:flex-start">
        <i data-lucide="info" style="width:15px;height:15px;color:var(--primary);flex:none;margin-top:1px"></i>
        <span>${L('Rules được kiểm tra theo thứ tự. Rule "Mặc định" luôn là fallback cuối cùng.','Rules are checked in order. The "Default" rule is always the final fallback.')}</span>
      </div>`;
  }

  /* scan log tab */
  function renderLogTab(d){
    $('#tabContent').innerHTML=`
      <table style="width:100%;border-collapse:collapse" class="scan-tbl">
        <thead><tr>
          <th style="text-align:left;font-size:11.5px;font-weight:500;color:var(--muted-foreground);padding:9px 14px;border-bottom:1px solid var(--border)">${d.log_h_time}</th>
          <th style="text-align:left;font-size:11.5px;font-weight:500;color:var(--muted-foreground);padding:9px 14px;border-bottom:1px solid var(--border)">${d.log_h_loc}</th>
          <th style="text-align:left;font-size:11.5px;font-weight:500;color:var(--muted-foreground);padding:9px 14px;border-bottom:1px solid var(--border)">${d.log_h_dev}</th>
          <th style="text-align:left;font-size:11.5px;font-weight:500;color:var(--muted-foreground);padding:9px 14px;border-bottom:1px solid var(--border)">${d.log_h_os}</th>
          <th style="padding:9px 14px;border-bottom:1px solid var(--border)"></th>
        </tr></thead>
        <tbody>${SCAN_LOG.map(r=>`
          <tr style="transition:background .1s">
            <td style="padding:10px 14px;border-bottom:1px solid var(--border);font-family:'Geist Mono',monospace;font-size:12px;color:var(--muted-foreground);white-space:nowrap">${r.t}</td>
            <td style="padding:10px 14px;border-bottom:1px solid var(--border);font-size:13px;display:flex;align-items:center;gap:8px"><i data-lucide="map-pin" style="width:13px;height:13px;color:var(--muted-foreground);flex:none"></i>${r.loc}</td>
            <td style="padding:10px 14px;border-bottom:1px solid var(--border);font-size:13px">${r.dev}</td>
            <td style="padding:10px 14px;border-bottom:1px solid var(--border)"><span class="badge2 secondary">${r.os}</span></td>
            <td style="padding:10px 14px;border-bottom:1px solid var(--border)">${r.new?`<span class="badge2 ok dot">${L('Mới','New')}</span>`:''}</td>
          </tr>`).join('')}
        </tbody>
      </table>
      <div style="padding:11px 14px;border-top:1px solid var(--border);font-size:12.5px;color:var(--muted-foreground);display:flex;justify-content:space-between;align-items:center">
        <span>${L('Hiển thị 8 / 12,402 lượt','Showing 8 of 12,402 scans')}</span>
        <button class="btn btn-outline btn-sm"><i data-lucide="download"></i>${L('Xuất CSV','Export CSV')}</button>
      </div>`;
  }

  /* ---- lang hook ---- */
  window.App.onLang=function(){
    renderActions(); renderQRCanvas(); renderKV(); renderDestActions();
    renderStats(); renderPageTabs(); renderTabContent();
    if(window.lucide) lucide.createIcons();
  };
  window.App.onTheme=function(){ renderTabContent(); };

  /* ---- init ---- */
  window.App.init('qr');
  renderActions(); renderQRCanvas(); renderKV(); renderDestActions();
  renderStats(); renderPageTabs(); renderTabContent();
})();
