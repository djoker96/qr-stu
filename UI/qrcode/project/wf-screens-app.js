/* ===== USER APP SCREENS ===== */
WF.appScreens = function(){
  const S = [];

  /* A1 — Dashboard */
  S.push(screen('APP·01', L('Dashboard — Tổng quan','Dashboard — Overview'),
    L('Điểm hạ cánh sau đăng nhập','Landing after login'),
    appShell('dashboard', `
      ${pageH(L('Chào lại, An 👋','Welcome back, An 👋'), L('Workspace · Cà phê Mây','Workspace · Mây Coffee'),
        btn(L('Báo cáo','Reports'),'ghost','download')+btn(L('Tạo QR','Create QR'),'primary','plus'))}
      <div class="cols-4" style="margin-bottom:16px">
        ${statCard(L('Tổng QR','Total QR'),'128','+12 '+L('tháng này','this month'),{icon:'qr'})}
        ${statCard(L('Tổng lượt quét','Total scans'),'46.2K','+18%',{icon:'chart'})}
        ${statCard(L('Quét hôm nay','Scans today'),'1,204','+6%',{icon:'clock'})}
        ${statCard(L('QR đang chạy','Active QR'),'112','8 '+L('tạm dừng','paused'),{deltaDir:'down',icon:'eye'})}
      </div>
      <div class="grid" style="grid-template-columns:1.7fr 1fr">
        <div class="card"><div class="ch"><span class="t">${L('Lượt quét theo thời gian','Scans over time')}</span><div style="margin-left:auto;display:flex;gap:6px">${chip(L('7 ngày','7d'))}${chip(L('30 ngày','30d'),{active:true})}${chip(L('Quý','90d'))}</div></div>${lineChart('200px')}</div>
        <div class="card"><div class="ch"><span class="t">${L('Hạn mức (quota)','Quota usage')}</span></div>
          ${['Dynamic QR · 64/100','Scan/tháng · 46K/100K',L('Lưu trữ','Storage')+' · 2.1/5 GB',L('Thành viên','Seats')+' · 4/10'].map((q,i)=>`
            <div style="margin-bottom:13px"><div class="small muted" style="display:flex;justify-content:space-between;margin-bottom:5px"><span>${q.split('·')[0]}</span><span class="mono">${q.split('·')[1]}</span></div><div class="progress"><i style="width:${[64,46,42,40][i]}%"></i></div></div>`).join('')}
        </div>
      </div>
      <div class="cols-3" style="margin-top:16px">
        <div class="card" style="grid-column:span 2"><div class="ch"><span class="t">${L('Top QR theo lượt quét','Top QR by scans')}</span><span class="more">${ic('external',14)}</span></div>
          <table class="tbl"><thead><tr><th>QR</th><th>${L('Loại','Type')}</th><th>${L('Trạng thái','Status')}</th><th>${L('Quét','Scans')}</th><th></th></tr></thead><tbody>
          ${[[L('Menu quán Q3','Q3 Menu'),'Dynamic',L('Chạy','Active'),'12.4K','ok'],[L('Khuyến mãi Tết','Tet promo'),'URL',L('Chạy','Active'),'8.1K','ok'],['vCard CEO','vCard',L('Chạy','Active'),'5.6K','ok'],[L('Poster sự kiện','Event poster'),'Dynamic',L('Hết hạn','Expired'),'4.2K','danger']].map(r=>`
            <tr><td><div class="cellname">${qrMini()}<b>${r[0]}</b></div></td><td>${badge(r[1],'accent')}</td><td>${badge(r[2],r[4])}</td><td class="mono"><b style="font-family:var(--mono)">${r[3]}</b></td><td>${ic('external',13)}</td></tr>`).join('')}
          </tbody></table>
        </div>
        <div class="card"><div class="ch"><span class="t">${L('Cần chú ý','Needs attention')}</span></div>
          <div style="display:flex;flex-direction:column;gap:11px">
            ${[['warn','alert',L('3 QR sắp hết hạn trong 7 ngày','3 QR expiring in 7 days')],['danger','card',L('Thanh toán đến hạn 28/06','Payment due Jun 28')],['accent','users',L('2 lời mời nhóm đang chờ','2 team invites pending')],['warn','chart',L('Quota scan đạt 90%','Scan quota at 90%')]].map(a=>`
              <div style="display:flex;gap:10px;align-items:flex-start;padding-bottom:11px;border-bottom:1px solid var(--line)"><span class="badge ${a[0]} nopt" style="padding:6px">${ic(a[1],13)}</span><span class="small" style="line-height:1.3">${a[2]}</span></div>`).join('')}
          </div>
        </div>
      </div>
    `),
    'PRD 8C.1'));

  /* A2 — QR list */
  S.push(screen('APP·02', L('Danh sách QR','QR Codes list'),
    L('Tìm kiếm · lọc · sắp xếp · thao tác hàng loạt','Search · filter · sort · bulk actions'),
    appShell('qr', `
      ${pageH(L('Mã QR','QR Codes'), L('128 mã · 112 đang chạy','128 codes · 112 active'),
        chip(L('Lưới','Grid'),{ic:'grid'})+chip(L('Bảng','Table'),{active:true,ic:'list'})+btn(L('Tạo QR','Create QR'),'primary','plus'))}
      <div class="filterbar">
        <span class="searchbar" style="max-width:260px">${ic('search',14)}<span>${L('Tìm theo tên, link…','Search name, link…')}</span></span>
        ${chip(L('Loại: Tất cả','Type: All'),{ic:'filter'})}
        ${chip(L('Trạng thái','Status'),{ic:'filter'})}
        ${chip(L('Thư mục','Folder'),{ic:'folder'})}
        ${chip('Tags',{ic:'tag'})}
        ${chip(L('Chiến dịch','Campaign'),{ic:'flag'})}
        ${chip(L('Khoảng ngày','Date range'),{ic:'clock'})}
        <span style="margin-left:auto" class="small muted">${L('Sắp xếp','Sort')}:</span>${chip(L('Lượt quét ↓','Scans ↓'),{active:true})}
      </div>
      <div class="bulkbar">${ckRow(true)} ${L('Đã chọn 3','3 selected')} <span style="width:1px;height:18px;background:var(--accent);opacity:.4"></span>
        ${btn('Tag','sm ghost','tag')}${btn(L('Đổi thư mục','Move'),'sm ghost','folder')}${btn(L('Tạm dừng','Pause'),'sm ghost','pause')}${btn('Export','sm ghost','download')}${btn(L('Xoá','Delete'),'sm ghost danger')}</div>
      <div class="card" style="padding:0">
        <table class="tbl">
          <thead><tr><th style="width:34px">${ckRow(false)}</th><th>QR</th><th>${L('Loại','Type')}</th><th>Short link</th><th>${L('Trạng thái','Status')}</th><th>${L('Quét','Scans')}</th><th>${L('Hết hạn','Expires')}</th><th></th></tr></thead>
          <tbody>
          ${[[1,L('Menu quán Q3','Q3 Menu'),'Dynamic','qrs.io/mq3',L('Chạy','Active'),'ok','12,402','—'],
             [1,L('Khuyến mãi Tết','Tet promo'),'URL','qrs.io/tet',L('Chạy','Active'),'ok','8,140','30/06'],
             [1,'vCard CEO','vCard','qrs.io/ceo',L('Chạy','Active'),'ok','5,610','—'],
             [0,'WiFi Store 2','WiFi','—',L('Nháp','Draft'),'mut','0','—'],
             [0,L('Poster sự kiện','Event poster'),'Dynamic','qrs.io/evt',L('Hết hạn','Expired'),'danger','4,233','01/06'],
             [0,L('Tải app iOS','iOS app'),'App','qrs.io/ios',L('Tạm dừng','Paused'),'warn','2,901','—']].map(r=>`
            <tr><td>${ckRow(r[0])}</td><td><div class="cellname">${qrMini()}<div><b>${r[1]}</b><div class="mono small muted">#QR-${1040+Math.floor(Math.random()*900)}</div></div></div></td><td>${badge(r[2],'accent')}</td><td class="mono"><span style="display:inline-flex;align-items:center;gap:5px">${ic('link',12)}${r[3]}</span></td><td>${badge(r[4],r[5])}</td><td class="mono"><b style="font-family:var(--mono)">${r[6]}</b></td><td class="mono">${r[7]}</td><td style="white-space:nowrap">${ic('eye',14)} ${ic('menu',14)}</td></tr>`).join('')}
          </tbody>
        </table>
        <div style="display:flex;align-items:center;justify-content:space-between;padding:12px 14px;border-top:1.5px solid var(--line)"><span class="small muted">${L('Hiển thị 1–6 / 128','Showing 1–6 of 128')}</span><div style="display:flex;gap:6px">${chip('‹')}${chip('1',{active:true})}${chip('2')}${chip('3')}${chip('…')}${chip('22')}${chip('›')}</div></div>
      </div>
    `),
    'PRD 8D.4 / 8D.8'));

  /* A3 — Create QR wizard */
  S.push(screen('APP·03', L('Tạo QR — Trình hướng dẫn','Create QR — Wizard'),
    L('Chọn loại → Nội dung → Thiết kế → Xuất file','Type → Content → Design → Export'),
    appShell('qr', `
      ${pageH(L('Tạo mã QR mới','Create new QR'), L('QR · Tạo mới','QR · New'),
        btn(L('Huỷ','Cancel'),'ghost')+btn(L('Lưu nháp','Save draft'),'ghost'))}
      <div class="steps">
        <div class="step done"><span class="dot">${ic('check',13)}</span><span class="nm">${L('Loại','Type')}</span></div><span class="bar"></span>
        <div class="step done"><span class="dot">${ic('check',13)}</span><span class="nm">${L('Nội dung','Content')}</span></div><span class="bar"></span>
        <div class="step active"><span class="dot">3</span><span class="nm">${L('Thiết kế','Design')}</span></div><span class="bar"></span>
        <div class="step"><span class="dot">4</span><span class="nm">${L('Xuất file','Export')}</span></div>
      </div>
      <div class="cols-2" style="grid-template-columns:1.25fr 1fr;align-items:start">
        <div style="display:flex;flex-direction:column;gap:16px">
          <div class="card"><div class="ch"><span class="t">① ${L('Loại QR','QR type')}</span><span class="small muted" style="margin-left:auto">${L('13 loại','13 types')}</span></div>
            <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:9px">
              ${[['link','URL',1],['doc','Text'],['device','Phone'],['mail','Email'],['globe','WiFi'],['users','vCard'],['download','App'],['doc','File'],['clock','Event'],['flagsm','Social'],['list','Form'],['window','Landing']].map(t=>`
                <div class="gbox ${t[2]?'':'dashed'}" style="height:64px;flex-direction:column;gap:6px;${t[2]?'background:var(--accent-soft);border-color:var(--accent);color:var(--accent)':''}">${ic(t[0],18)}<span style="font-size:10.5px">${t[1]}</span></div>`).join('')}
            </div>
          </div>
          <div class="card"><div class="ch"><span class="t">② ${L('Nội dung & Redirect','Content & redirect')}</span>${badge('Dynamic','accent')}</div>
            <div style="display:flex;flex-direction:column;gap:13px">
              ${field(L('Tên QR (nội bộ)','QR name (internal)'),'Menu quán Q3',{val:'Menu quán Q3'})}
              ${field(L('Link đích','Destination URL'),'https://maycoffee.vn/menu',{icon:'link',val:'https://maycoffee.vn/menu'})}
              <div class="cols-2">${field(L('Thư mục','Folder'),L('Nhà hàng','Restaurant'))}${field('Tags','menu, q3')}</div>
              <div style="display:flex;gap:14px;flex-wrap:wrap;padding-top:4px;border-top:1px dashed var(--line)">
                ${field(L('Hết hạn','Expiry'),'31/12/2026',{toggle:true})}
                ${field(L('Mật khẩu','Password'),L('Tắt','Off'),{toggle:false})}
                ${field(L('Giới hạn quét','Scan limit'),L('Tắt','Off'),{toggle:false})}
              </div>
            </div>
          </div>
        </div>
        <div class="card" style="position:sticky;top:84px"><div class="ch"><span class="t">③ ${L('Thiết kế','Design')} · ${L('Xem trước','Preview')}</span></div>
          <div class="gbox qr" style="height:230px;border-style:solid;margin-bottom:14px;position:relative">
            ${qrGlyph(120)}
            <span style="position:absolute;bottom:14px;font-family:var(--sketch);font-size:18px;color:var(--ink-soft)">SCAN ME →</span>
          </div>
          <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:10px">
            ${field(L('Màu nền trước','Foreground'),'#2B2B27',{icon:'tag'})}
            ${field(L('Màu nền','Background'),'#FFFFFF',{icon:'tag'})}
          </div>
          <div class="ch" style="margin:14px 0 9px"><span class="small muted" style="font-weight:600">${L('Mẫu hoa văn & mắt QR','Pattern & eyes')}</span></div>
          <div style="display:flex;gap:8px;margin-bottom:12px">${[1,0,0,0].map(a=>gbox('',{h:'40px',w:'40px',cls:a?'':'dashed'})).join('')}</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">${chip(L('Chèn logo','Add logo'),{ic:'plus'})}${chip(L('Khung + CTA','Frame + CTA'),{ic:'plus'})}${chip(L('Gradient','Gradient'),{accent:true,ic:'plus'})}${chip(L('Mẫu ngành','Templates'),{ic:'layers'})}</div>
          <hr class="wf">
          <div class="small muted" style="display:flex;align-items:center;gap:7px;margin-bottom:12px">${ic('shield',13)}${L('Mức sửa lỗi','Error correction')}: H · ${L('Tương phản tốt ✓','Contrast OK ✓')}</div>
          <div style="display:flex;gap:8px">${btn('PNG','ghost sm','download')}${btn('SVG','ghost sm','download')}${btn('PDF','ghost sm','download')}${btn(L('Tạo QR','Create QR'),'primary','check')}</div>
        </div>
      </div>
    `),
    'PRD 8D.1 / 8E'));

  /* A4 — QR detail */
  S.push(screen('APP·04', L('Chi tiết QR','QR detail'),
    L('Thông tin · short link · mini analytics','Info · short link · mini analytics'),
    appShell('qr', `
      ${pageH(L('Menu quán Q3','Q3 Menu'), L('QR · Chi tiết · #QR-1042','QR · Detail · #QR-1042'),
        badge(L('Đang chạy','Active'),'ok')+btn(L('Nhân bản','Duplicate'),'ghost')+btn(L('Sửa','Edit'),'primary'))}
      <div class="cols-2" style="grid-template-columns:300px 1fr;align-items:start">
        <div class="card"><div class="gbox qr" style="height:210px;border-style:solid;margin-bottom:13px">${qrGlyph(118)}</div>
          <div style="display:flex;gap:7px;margin-bottom:13px">${btn('PNG','ghost sm','download')}${btn('SVG','ghost sm','download')}${btn('PDF','ghost sm','download')}</div>
          <div class="finput mono" style="justify-content:space-between">${ic('link',13)}qrs.io/mq3 ${ic('external',13)}</div>
          <div style="display:flex;gap:7px;margin-top:11px">${btn(L('Tạm dừng','Pause'),'ghost sm','pause')}${btn(L('Lưu trữ','Archive'),'ghost sm')}</div>
        </div>
        <div style="display:flex;flex-direction:column;gap:16px">
          <div class="cols-4">
            ${statCard(L('Tổng quét','Total scans'),'12,402','+18%')}
            ${statCard(L('Quét duy nhất','Unique'),'9,810')}
            ${statCard(L('Hôm nay','Today'),'214')}
            ${statCard(L('Quét lại','Repeat'),'2,592')}
          </div>
          <div class="card"><div class="ch"><span class="t">${L('Thông tin','Details')}</span><span class="more">${ic('eye',14)}</span></div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:13px 26px">
              ${[[L('Loại','Type'),'Dynamic · URL'],[L('Link đích','Destination'),'maycoffee.vn/menu'],[L('Chiến dịch','Campaign'),'Tet 2026'],[L('Thư mục','Folder'),L('Nhà hàng','Restaurant')],['Tags','menu, q3'],[L('Người tạo','Owner'),'An Nguyen'],[L('Tạo lúc','Created'),'12/01/2026'],[L('Cập nhật','Updated'),'02/06/2026']].map(d=>`<div><div class="small muted" style="margin-bottom:3px">${d[0]}</div><div style="font-weight:600;font-size:13px" class="${d[1].includes('.vn')?'mono':''}">${d[1]}</div></div>`).join('')}
            </div>
          </div>
          <div class="card"><div class="ch"><span class="t">${L('Lượt quét 30 ngày','Scans · 30d')}</span><span class="more">${ic('chart',14)}</span></div>${barChart(20,'150px')}</div>
        </div>
      </div>
    `),
    'PRD 8D.5 / 8D.3'));

  /* A5 — Analytics detail */
  S.push(screen('APP·05', L('Phân tích chi tiết','Analytics — detail'),
    L('Timeline · thiết bị · địa lý · realtime','Timeline · device · geo · realtime'),
    appShell('analytics', `
      ${pageH(L('Phân tích','Analytics'), L('Tất cả QR','All QR'),
        chip(L('QR: Menu quán Q3','QR: Q3 Menu'),{ic:'qr'})+chip(L('30 ngày','30d'),{active:true,ic:'clock'})+btn(L('Xuất báo cáo','Export'),'ghost','download'))}
      <div class="cols-4" style="margin-bottom:16px">
        ${statCard(L('Tổng quét','Total scans'),'46,231','+18%',{icon:'chart'})}
        ${statCard(L('Quét duy nhất','Unique scans'),'31,402','+12%',{icon:'users'})}
        ${statCard(L('Quét lại','Repeat scans'),'14,829','+6%',{icon:'refresh'})}
        ${statCard(L('TB / ngày','Avg / day'),'1,541',null,{icon:'clock'})}
      </div>
      <div class="grid" style="grid-template-columns:1.6fr 1fr;margin-bottom:16px">
        <div class="card"><div class="ch"><span class="t">${L('Quét theo ngày','Scans by day')}</span><div style="margin-left:auto;display:flex;gap:6px">${chip(L('Ngày','Day'),{active:true})}${chip(L('Tuần','Week'))}${chip(L('Tháng','Month'))}</div></div>${lineChart('210px')}</div>
        <div class="card"><div class="ch"><span class="t">${ic('clock',14)} ${L('Realtime — quét gần nhất','Realtime — latest scans')}</span><span class="badge ok">live</span></div>
          <div style="display:flex;flex-direction:column;gap:9px">
            ${[['Hà Nội','iPhone · iOS','2s'],['TP.HCM','Samsung · Android','11s'],['Đà Nẵng','Chrome · Win','34s'],['Cần Thơ','iPhone · iOS','1m'],['Hải Phòng','Xiaomi · Android','2m']].map(r=>`
              <div style="display:flex;align-items:center;gap:10px;font-size:12px;padding-bottom:8px;border-bottom:1px solid var(--line)"><span style="width:7px;height:7px;border-radius:50%;background:var(--ok)"></span><b>${r[0]}</b><span class="muted">${r[1]}</span><span class="mono muted" style="margin-left:auto">${r[2]}</span></div>`).join('')}
          </div>
        </div>
      </div>
      <div class="cols-3" style="margin-bottom:16px">
        <div class="card"><div class="ch"><span class="t">${ic('device',14)} ${L('Thiết bị','Device')}</span></div>${donut('60/40')}<div style="display:flex;justify-content:center;gap:14px"><span class="tagdot">Mobile 60%</span><span class="tagdot">Desktop 40%</span></div></div>
        <div class="card"><div class="ch"><span class="t">${ic('grid',14)} OS / Browser</span></div>
          <div style="display:flex;flex-direction:column;gap:12px;padding-top:6px">
          ${[['iOS','52%',52],['Android','34%',34],['Windows','9%',9],['macOS','5%',5]].map(r=>`<div><div class="small" style="display:flex;justify-content:space-between;margin-bottom:5px"><span>${r[0]}</span><span class="mono muted">${r[1]}</span></div><div class="progress"><i style="width:${r[2]}%"></i></div></div>`).join('')}
          </div>
        </div>
        <div class="card"><div class="ch"><span class="t">${ic('clock',14)} ${L('Theo giờ trong ngày','Time of day')}</span></div>${barChart(12,'168px')}</div>
      </div>
      <div class="cols-2" style="grid-template-columns:1fr 1.1fr">
        <div class="card"><div class="ch"><span class="t">${ic('globe',14)} ${L('Quốc gia / Thành phố','Country / City')}</span></div>
          <table class="tbl"><tbody>
          ${[['🇻🇳 '+L('Việt Nam','Vietnam'),'38,201','82%'],['🇸🇬 Singapore','3,120','7%'],['🇺🇸 US','2,410','5%'],['🇯🇵 '+L('Nhật','Japan'),'1,200','3%'],['🇰🇷 '+L('Hàn','Korea'),'1,300','3%']].map(r=>`<tr><td style="font-weight:600">${r[0]}</td><td class="mono">${r[1]}</td><td><div class="progress" style="width:80px;display:inline-block;vertical-align:middle"><i style="width:${r[2]}"></i></div> <span class="mono small muted">${r[2]}</span></td></tr>`).join('')}
          </tbody></table>
        </div>
        <div class="card"><div class="ch"><span class="t">${ic('globe',14)} ${L('Bản đồ nhiệt lượt quét','Scan heatmap')}</span></div>${gbox(L('Bản đồ thế giới (heatmap) — placeholder','World map heatmap — placeholder'),{h:'230px',dashed:true})}</div>
      </div>
    `),
    'PRD 8G'));

  /* A6 — Campaigns */
  S.push(screen('APP·06', L('Chiến dịch','Campaigns'),
    L('Gom nhiều QR · so sánh hiệu suất','Group QR · compare performance'),
    appShell('campaigns', `
      ${pageH(L('Chiến dịch','Campaigns'), L('6 chiến dịch','6 campaigns'), btn(L('Tạo chiến dịch','New campaign'),'primary','plus'))}
      <div class="cols-3" style="margin-bottom:16px">
        ${[[L('Tết 2026','Tet 2026'),'ok',L('Đang chạy','Active'),'18.4K','12 QR','01/01 – 28/02'],[L('Khai trương Q7','Q7 Launch'),'ok',L('Đang chạy','Active'),'9.1K','8 QR','15/05 – 30/06'],[L('Hè giảm giá','Summer sale'),'warn',L('Sắp tới','Upcoming'),'0','5 QR','01/07 – 31/07']].map(c=>`
          <div class="card"><div class="ch"><span class="badge ${c[1]}">${c[2]}</span><span class="more">${ic('menu',14)}</span></div>
            <div style="font-family:var(--sketch);font-size:23px;line-height:1;margin-bottom:4px">${c[0]}</div>
            <div class="mono small muted" style="margin-bottom:12px">${c[5]}</div>
            <div style="display:flex;gap:18px"><div><div class="small muted">${L('Lượt quét','Scans')}</div><b style="font-family:var(--mono);font-size:19px">${c[3]}</b></div><div><div class="small muted">QR</div><b style="font-family:var(--mono);font-size:19px">${c[4]}</b></div></div>
            <div class="progress" style="margin-top:12px"><i style="width:${c[1]==='ok'?70:2}%"></i></div>
          </div>`).join('')}
      </div>
      <div class="card"><div class="ch"><span class="t">${L('Tết 2026 — So sánh QR trong chiến dịch','Tet 2026 — compare QR')}</span><span class="more">${ic('download',14)}</span></div>
        <table class="tbl"><thead><tr><th>QR</th><th>${L('Kênh','Asset')}</th><th>${L('Quét','Scans')}</th><th>${L('Tỉ trọng','Share')}</th><th>CTR</th></tr></thead><tbody>
        ${[[L('Poster cửa hàng','Store poster'),L('Poster','Poster'),'8,200','45%','—'],[L('Bao bì sản phẩm','Packaging'),L('Bao bì','Packaging'),'5,100','28%','—'],['Facebook post','Social','3,400','18%','3.2%'],[L('Standee sự kiện','Event standee'),'Event','1,700','9%','—']].map(r=>`<tr><td><div class="cellname">${qrMini()}<b>${r[0]}</b></div></td><td>${badge(r[1],'mut')}</td><td class="mono"><b style="font-family:var(--mono)">${r[2]}</b></td><td><div class="progress" style="width:90px;display:inline-block;vertical-align:middle"><i style="width:${r[3]}"></i></div> <span class="mono small">${r[3]}</span></td><td class="mono">${r[4]}</td></tr>`).join('')}
        </tbody></table>
      </div>
    `),
    'PRD 8H'));

  /* A7 — Bulk generate */
  S.push(screen('APP·07', L('Tạo QR hàng loạt','Bulk generate'),
    L('Upload CSV → map cột → xử lý queue → xuất ZIP','Upload CSV → map → queue → export'),
    appShell('bulk', `
      ${pageH(L('Tạo hàng loạt','Bulk generate'), L('Bulk · Công việc mới','Bulk · New job'),'')}
      <div class="steps">
        <div class="step done"><span class="dot">${ic('check',13)}</span><span class="nm">${L('Tải lên','Upload')}</span></div><span class="bar"></span>
        <div class="step active"><span class="dot">2</span><span class="nm">${L('Ghép cột','Map columns')}</span></div><span class="bar"></span>
        <div class="step"><span class="dot">3</span><span class="nm">${L('Kiểm tra','Validate')}</span></div><span class="bar"></span>
        <div class="step"><span class="dot">4</span><span class="nm">${L('Xử lý & Xuất','Process & export')}</span></div>
      </div>
      <div class="cols-2" style="grid-template-columns:1fr 320px;align-items:start">
        <div class="card"><div class="ch"><span class="t">${L('Ghép cột dữ liệu','Map data columns')}</span><span class="small muted" style="margin-left:auto">products.csv · 240 ${L('dòng','rows')}</span></div>
          <table class="tbl"><thead><tr><th>${L('Cột CSV','CSV column')}</th><th>→</th><th>${L('Trường QR','QR field')}</th><th>${L('Mẫu','Sample')}</th></tr></thead><tbody>
          ${[['name','→',L('Tên QR','QR name'),'Cà phê sữa'],['url','→',L('Link đích','Destination'),'maycoffee.vn/01'],['folder','→',L('Thư mục','Folder'),'Menu'],['tag','→','Tags','drink'],['','—',L('(bỏ qua)','(skip)'),'sku-001']].map(r=>`<tr><td class="mono">${r[0]||'<span class="muted">price</span>'}</td><td class="muted">${r[1]}</td><td>${r[2]==='(bỏ qua)'||r[2]==='(skip)'?`<span class="muted">${r[2]}</span>`:badge(r[2],'accent')}</td><td class="mono muted">${r[3]}</td></tr>`).join('')}
          </tbody></table>
          <hr class="wf">
          <div class="ch"><span class="t">${L('Thiết kế áp cho cả lô','Design applied to batch')}</span></div>
          <div style="display:flex;gap:10px;align-items:center">${gbox(qrGlyph(40),{h:'58px',w:'58px',cls:'qr'})}<div class="small muted" style="flex:1">${L('Dùng template "Menu" · logo Mây · khung CTA "SCAN"','Using "Menu" template · Mây logo · CTA frame "SCAN"')}</div>${btn(L('Đổi','Change'),'ghost sm')}</div>
        </div>
        <div style="display:flex;flex-direction:column;gap:16px">
          <div class="card"><div class="ch"><span class="t">${L('Kiểm tra','Validation')}</span></div>
            <div style="display:flex;flex-direction:column;gap:10px">
              <div class="small" style="display:flex;gap:8px;align-items:center;color:var(--ok)">${ic('check',14)} 232 ${L('dòng hợp lệ','valid rows')}</div>
              <div class="small" style="display:flex;gap:8px;align-items:center;color:var(--warn)">${ic('alert',14)} 6 ${L('URL nghi ngờ','suspicious URLs')}</div>
              <div class="small" style="display:flex;gap:8px;align-items:center;color:var(--danger)">${ic('alert',14)} 2 ${L('thiếu link đích','missing destination')}</div>
            </div>
            <button class="wbtn ghost sm" style="width:100%;justify-content:center;margin-top:12px">${L('Xem 8 lỗi theo dòng','View 8 row errors')}</button>
          </div>
          <div class="card"><div class="ch"><span class="t">${L('Tiến độ xử lý','Processing')}</span><span class="badge accent nopt">queue</span></div>
            <div class="progress" style="height:10px;margin-bottom:8px"><i style="width:46%"></i></div>
            <div class="mono small muted">110 / 240 · ~40s ${L('còn lại','left')}</div>
            <hr class="wf">
            <div class="small muted" style="margin-bottom:9px">${L('Kết quả khi hoàn tất','Output when done')}</div>
            <div style="display:flex;flex-direction:column;gap:8px">${btn(L('Tải ZIP ảnh QR','Download ZIP'),'ghost sm','download')}${btn(L('CSV kết quả','Result CSV'),'ghost sm','download')}${btn(L('PDF in hàng loạt','Print PDF'),'ghost sm','download')}</div>
          </div>
        </div>
      </div>
    `),
    'PRD 8I'));

  /* A8 — Landing page builder */
  S.push(screen('APP·08', L('Trình tạo Landing Page','Landing Page builder'),
    L('Block kéo-thả · QR trỏ tới trang','Drag blocks · QR points here'),
    appShell('landing', `
      ${pageH(L('Landing — Menu Mây Coffee','Landing — Mây Coffee Menu'), L('Landing · Sửa','Landing · Edit'),
        chip(L('Mobile','Mobile'),{active:true,ic:'device'})+chip('Desktop',{ic:'window'})+btn(L('Xuất bản','Publish'),'primary','external'))}
      <div class="cols-2" style="grid-template-columns:200px 1fr 240px;display:grid;align-items:start">
        <div class="card" style="padding:13px"><div class="small muted" style="font-weight:600;margin-bottom:10px">${L('Khối nội dung','Blocks')}</div>
          <div style="display:flex;flex-direction:column;gap:8px">${[['doc','Text'],['grid','Image'],['link','Button'],['globe','Map'],['flagsm','Social'],['eye','Video'],['list','Form'],['card',L('Sản phẩm','Product')]].map(b=>`<div class="gbox dashed" style="height:38px;justify-content:flex-start;padding:0 11px;flex-direction:row;gap:9px;color:var(--ink-soft)">${ic(b[0],14)}<span style="font-size:11.5px">${b[1]}</span></div>`).join('')}</div>
        </div>
        <div style="display:grid;place-items:center"><div style="width:260px;border:1.5px solid var(--line-strong);border-radius:22px;padding:9px;background:var(--paper-2)">
          <div style="background:var(--white);border-radius:15px;overflow:hidden;border:1px solid var(--line)">
            ${gbox(L('Ảnh bìa','Cover image'),{h:'90px',dashed:true})}
            <div style="padding:14px">
              <div style="font-family:var(--sketch);font-size:22px;text-align:center">Mây Coffee</div>
              ${glines(2,'70%')}
              <div style="margin:12px 0">${['Cà phê','Trà','Bánh ngọt'].map((x,i)=>`<div style="border:1.5px solid var(--line);border-radius:8px;padding:9px 11px;margin-bottom:8px;display:flex;justify-content:space-between;font-size:11px"><span>${L(['Cà phê','Trà','Bánh ngọt'][i],['Coffee','Tea','Pastry'][i])}</span><span class="mono muted">${gbar('38px')}</span></div>`).join('')}</div>
              <button class="wbtn primary" style="width:100%;justify-content:center">${L('Đặt bàn','Book a table')}</button>
              <div style="display:flex;justify-content:center;gap:10px;margin-top:12px;color:var(--ink-faint)">${ic('globe',16)}${ic('mail',16)}${ic('flagsm',16)}</div>
            </div>
          </div>
        </div></div>
        <div class="card" style="padding:14px"><div class="small muted" style="font-weight:600;margin-bottom:11px">${L('Chia sẻ & SEO','Share & SEO')}</div>
          <div style="display:flex;flex-direction:column;gap:11px">
            ${field(L('Tiêu đề','Title'),'Mây Coffee Menu',{val:'Mây Coffee Menu'})}
            ${field(L('Mô tả','Description'),'…',{area:true})}
            ${field('Slug','qrs.io/p/may-coffee',{icon:'link',val:'/p/may-coffee'})}
            ${field('OG image','og-cover.png',{icon:'grid'})}
          </div>
          <hr class="wf">
          <div class="small muted">${L('Mẫu landing','Templates')}</div>
          <div style="display:flex;gap:7px;flex-wrap:wrap;margin-top:9px">${[L('Menu','Menu'),L('Sản phẩm','Product'),L('Sự kiện','Event'),'Link-in-bio'].map(t=>chip(t)).join('')}</div>
        </div>
      </div>
    `),
    'PRD 8J / 8K'));

  /* A9 — Team */
  S.push(screen('APP·09', L('Nhóm & Phân quyền','Team & roles'),
    L('Mời thành viên · vai trò · audit log','Invite · roles · audit log'),
    appShell('team', `
      ${pageH(L('Nhóm','Team'), L('Workspace · Cà phê Mây · 4/10 ghế','Workspace · Mây Coffee · 4/10 seats'), btn(L('Mời thành viên','Invite'),'primary','plus'))}
      <div class="cols-2" style="grid-template-columns:1.4fr 1fr;align-items:start">
        <div class="card" style="padding:0"><div class="ch" style="padding:16px 16px 0"><span class="t">${L('Thành viên','Members')}</span></div>
          <table class="tbl"><thead><tr><th>${L('Người dùng','User')}</th><th>${L('Vai trò','Role')}</th><th>${L('Trạng thái','Status')}</th><th></th></tr></thead><tbody>
          ${[['An Nguyen','an@may.vn','Owner','ok',L('Hoạt động','Active')],['Bình Trần','binh@may.vn','Admin','ok',L('Hoạt động','Active')],['Chi Lê','chi@may.vn','Editor','ok',L('Hoạt động','Active')],['Dũng Phạm','dung@may.vn','Analyst','warn',L('Chờ duyệt','Invited')],['—','linh@ag.vn','Billing','warn',L('Chờ duyệt','Invited')]].map(r=>`
            <tr><td><div class="cellname"><span class="avatar" style="width:30px;height:30px;font-size:14px">${r[0][0]}</span><div><b>${r[0]}</b><div class="mono small muted">${r[1]}</div></div></div></td><td>${badge(r[2],r[2]==='Owner'?'accent':'mut')}</td><td>${badge(r[4],r[3])}</td><td>${ic('menu',14)}</td></tr>`).join('')}
          </tbody></table>
        </div>
        <div style="display:flex;flex-direction:column;gap:16px">
          <div class="card"><div class="ch"><span class="t">${L('Vai trò & quyền','Roles & permissions')}</span></div>
            <div style="display:flex;flex-direction:column;gap:9px">
            ${[['Owner',L('Toàn quyền','Full access')],['Admin',L('Quản lý team, QR, chiến dịch','Manage team, QR, campaigns')],['Editor',L('Tạo/sửa QR','Create/edit QR')],['Analyst',L('Chỉ xem phân tích','Analytics only')],['Billing',L('Chỉ thanh toán','Billing only')]].map(r=>`<div style="display:flex;gap:10px;align-items:flex-start;padding-bottom:9px;border-bottom:1px solid var(--line)"><b style="width:64px;font-size:12.5px">${r[0]}</b><span class="small muted">${r[1]}</span></div>`).join('')}
            </div>
          </div>
          <div class="card"><div class="ch"><span class="t">${ic('list',14)} Audit log</span><span class="more">${ic('external',14)}</span></div>
            <div style="display:flex;flex-direction:column;gap:9px">
            ${[['Bình','sửa link QR #1042','2m'],['An','đổi vai trò Chi → Editor','1h'],['Chi','tạo 12 QR (bulk)','3h'],['An','nâng gói Business','1d']].map(r=>`<div class="small" style="display:flex;gap:8px;padding-bottom:8px;border-bottom:1px solid var(--line)"><b>${r[0]}</b><span class="muted">${L(r[1],r[1])}</span><span class="mono muted" style="margin-left:auto">${r[2]}</span></div>`).join('')}
            </div>
          </div>
        </div>
      </div>
    `),
    'PRD 8B'));

  /* A10 — Billing */
  S.push(screen('APP·10', L('Thanh toán & Gói','Billing & subscription'),
    L('Gói hiện tại · usage · hoá đơn · phương thức','Plan · usage · invoices · methods'),
    appShell('billing', `
      ${pageH(L('Thanh toán','Billing'), L('Tài khoản · Thanh toán','Account · Billing'), btn(L('Đổi gói','Change plan'),'ghost')+btn(L('Quản lý gói','Manage plan'),'primary'))}
      <div class="cols-2" style="grid-template-columns:1fr 1fr;margin-bottom:16px;align-items:start">
        <div class="card" style="background:var(--accent-soft);border-color:var(--accent)"><div class="ch"><span class="t">${L('Gói Business','Business plan')}</span><span class="badge ok" style="margin-left:auto">${L('Đang hoạt động','Active')}</span></div>
          <div style="font-family:var(--mono);font-size:30px;font-weight:600">990.000đ<span style="font-size:14px;color:var(--ink-soft)">/${L('tháng','mo')}</span></div>
          <div class="small muted" style="margin:7px 0 14px">${L('Gia hạn tự động · 28/06/2026 · Visa ••42','Auto-renew · Jun 28 · Visa ••42')}</div>
          <div style="display:flex;gap:8px">${btn(L('Huỷ tự động gia hạn','Cancel renewal'),'ghost sm')}${btn(L('Đổi thẻ','Change card'),'ghost sm','card')}</div>
        </div>
        <div class="card"><div class="ch"><span class="t">${L('Mức sử dụng kỳ này','Usage this cycle')}</span></div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:13px 20px">
          ${[['QR','128 / 500',26],['Dynamic QR','64 / 100',64],[L('Lượt quét','Scans'),'46K / 100K',46],['API calls','12K / 50K',24],[L('Lưu trữ','Storage'),'2.1 / 5 GB',42],[L('Ghế nhóm','Seats'),'4 / 10',40]].map(u=>`<div><div class="small" style="display:flex;justify-content:space-between;margin-bottom:5px"><span class="muted">${u[0]}</span><span class="mono">${u[1]}</span></div><div class="progress"><i style="width:${u[2]}%"></i></div></div>`).join('')}
          </div>
        </div>
      </div>
      <div class="card" style="padding:0"><div class="ch" style="padding:16px 16px 0"><span class="t">${L('Lịch sử thanh toán','Payment history')}</span><span class="more" style="margin-right:16px">${ic('download',14)}</span></div>
        <table class="tbl"><thead><tr><th>${L('Hoá đơn','Invoice')}</th><th>${L('Ngày','Date')}</th><th>${L('Gói','Plan')}</th><th>${L('Số tiền','Amount')}</th><th>${L('Phương thức','Method')}</th><th>${L('Trạng thái','Status')}</th><th></th></tr></thead><tbody>
        ${[['INV-2026-006','28/05/2026','Business','990.000đ','Visa ••42',L('Đã trả','Paid'),'ok'],['INV-2026-005','28/04/2026','Business','990.000đ','Visa ••42',L('Đã trả','Paid'),'ok'],['INV-2026-004','28/03/2026','Pro','290.000đ','MoMo',L('Đã trả','Paid'),'ok'],['INV-2026-003','28/02/2026','Pro','290.000đ','VNPAY',L('Hoàn tiền','Refunded'),'warn']].map(r=>`<tr><td class="mono">${r[0]}</td><td class="mono">${r[1]}</td><td>${r[2]}</td><td class="mono"><b style="font-family:var(--mono)">${r[3]}</b></td><td class="small">${r[4]}</td><td>${badge(r[5],r[6])}</td><td>${ic('download',14)} PDF</td></tr>`).join('')}
        </tbody></table>
      </div>
    `),
    'PRD 8N.5 / 8N.6'));

  /* A11 — Checkout / paywall */
  S.push(screen('APP·11', L('Checkout & Paywall','Checkout & paywall'),
    L('Chọn gói → chu kỳ → coupon → thanh toán (VN gateways)','Plan → cycle → coupon → pay'),
    `<div style="display:grid;grid-template-columns:1.1fr 380px;background:var(--white)">
      <div style="padding:30px 34px;border-right:1.5px solid var(--line)">
        <div style="font-family:var(--sketch);font-size:30px;margin-bottom:4px">${L('Nâng cấp lên Business','Upgrade to Business')}</div>
        <p class="muted small" style="margin:0 0 22px">${L('Mở khoá Dynamic QR không giới hạn, phân tích nâng cao, nhóm & API.','Unlock unlimited Dynamic QR, advanced analytics, team & API.')}</p>
        <div class="steps"><div class="step active"><span class="dot">1</span><span class="nm">${L('Gói & chu kỳ','Plan & cycle')}</span></div><span class="bar"></span><div class="step"><span class="dot">2</span><span class="nm">${L('Thanh toán','Payment')}</span></div><span class="bar"></span><div class="step"><span class="dot">3</span><span class="nm">${L('Hoàn tất','Done')}</span></div></div>
        <div style="display:flex;gap:10px;margin-bottom:18px">${chip(L('Tháng','Monthly'))}${chip(L('Năm — tiết kiệm 20%','Yearly — save 20%'),{active:true})}</div>
        <div class="cols-2" style="gap:12px;margin-bottom:22px">
          ${[['Pro','290.000đ',0],['Business','990.000đ',1],['Enterprise',L('Liên hệ','Contact'),0]].map(p=>`<div class="card" style="${p[2]?'border-color:var(--accent);box-shadow:3px 3px 0 var(--accent-soft)':''}"><div style="display:flex;justify-content:space-between;align-items:center"><b>${p[0]}</b>${p[2]?badge(L('Đang chọn','Selected'),'accent'):''}</div><div style="font-family:var(--mono);font-size:18px;margin-top:6px">${p[1]}</div></div>`).join('')}
        </div>
        <div class="ch"><span class="t">${L('Phương thức thanh toán','Payment method')}</span></div>
        <div class="cols-2" style="gap:10px">${[['Visa / Mastercard',1],['MoMo',0],['VNPAY',0],['ZaloPay',0]].map(m=>`<div class="gbox ${m[1]?'':'dashed'}" style="height:50px;flex-direction:row;gap:10px;justify-content:flex-start;padding:0 14px;${m[1]?'border-color:var(--accent);background:var(--accent-soft);color:var(--accent)':''}">${ckRow(m[1])}${ic('card',16)}<b style="font-size:12.5px">${m[0]}</b></div>`).join('')}</div>
        <div class="small muted" style="margin-top:14px;display:flex;align-items:center;gap:7px">${ic('shield',13)}${L('Hỗ trợ chuyển khoản / hoá đơn cho Enterprise','Manual invoice available for Enterprise')}</div>
      </div>
      <div style="padding:30px 28px;background:var(--paper-2)">
        <div class="ch"><span class="t">${L('Tóm tắt đơn','Order summary')}</span></div>
        <div style="display:flex;flex-direction:column;gap:11px;font-size:13px">
          <div style="display:flex;justify-content:space-between"><span class="muted">Business · ${L('năm','yearly')}</span><span class="mono">11.880.000đ</span></div>
          <div style="display:flex;justify-content:space-between;color:var(--ok)"><span>${L('Giảm 20% (năm)','20% off (yearly)')}</span><span class="mono">−2.376.000đ</span></div>
          <div style="display:flex;gap:8px"><span class="finput mono" style="flex:1">TET2026</span>${btn(L('Áp dụng','Apply'),'ghost sm')}</div>
          <div style="display:flex;justify-content:space-between;color:var(--ok)"><span>${L('Coupon TET2026','Coupon TET2026')}</span><span class="mono">−500.000đ</span></div>
          <hr class="wf">
          <div style="display:flex;justify-content:space-between;font-size:15px"><b>${L('Tổng (VAT)','Total (incl. VAT)')}</b><b class="mono">9.004.000đ</b></div>
        </div>
        ${field(L('Thông tin xuất hoá đơn','Invoice info'),L('Tên công ty · MST · địa chỉ','Company · Tax ID · address'),{area:true})}
        <button class="wbtn primary" style="width:100%;justify-content:center;margin-top:16px;padding:12px">${L('Thanh toán an toàn','Pay securely')} →</button>
        <div class="small muted" style="text-align:center;margin-top:10px">${L('Có thể huỷ bất cứ lúc nào','Cancel anytime')}</div>
      </div>
    </div>`,
    'PRD 8N.2 / 10.2'));

  /* A12 — Settings */
  S.push(screen('APP·12', L('Cài đặt','Settings'),
    L('Chung · thương hiệu · bảo mật · dữ liệu','General · branding · security · data'),
    appShell('settings', `
      ${pageH(L('Cài đặt','Settings'), L('Workspace','Workspace'),'')}
      <div style="display:flex;gap:8px;margin-bottom:18px;flex-wrap:wrap">${[L('Chung','General'),L('Thương hiệu','Branding'),L('Bảo mật','Security'),L('Dữ liệu','Data'),L('Hồ sơ','Profile')].map((t,i)=>chip(t,{active:i===1})).join('')}</div>
      <div class="cols-2" style="align-items:start">
        <div class="card"><div class="ch"><span class="t">${L('Thương hiệu','Branding')}</span></div>
          <div style="display:flex;flex-direction:column;gap:13px">
            <div style="display:flex;gap:14px;align-items:center">${gbox('Logo',{h:'58px',w:'58px',dashed:true})}<div class="small muted">${L('Logo workspace · PNG/SVG · hiện trên trang redirect & landing','Workspace logo · shown on redirect & landing')}</div>${btn(L('Tải lên','Upload'),'ghost sm','upload')}</div>
            ${field(L('Màu thương hiệu','Brand color'),'#3A64B8',{icon:'tag',val:'#3A64B8'})}
            ${field(L('Tên miền riêng','Custom domain'),'qr.maycoffee.vn',{icon:'globe',val:'qr.maycoffee.vn'})}
            ${field(L('White-label (ẩn QRStudio)','White-label'),L('Bật cho gói Enterprise','Enterprise only'),{toggle:false})}
          </div>
        </div>
        <div style="display:flex;flex-direction:column;gap:16px">
          <div class="card"><div class="ch"><span class="t">${ic('shield',14)} ${L('Bảo mật','Security')}</span></div>
            <div style="display:flex;flex-direction:column;gap:12px">
              ${field('2FA',L('Bật xác thực 2 lớp','Enable 2-factor'),{toggle:true})}
              ${field(L('Allowlist tên miền','Domain allowlist'),'maycoffee.vn',{toggle:true})}
              ${field(L('Giới hạn IP','IP restriction'),L('Tắt','Off'),{toggle:false})}
              <div class="small muted" style="display:flex;align-items:center;gap:7px">${ic('clock',13)}${L('Quản lý phiên & lịch sử đăng nhập','Sessions & login history')} →</div>
            </div>
          </div>
          <div class="card"><div class="ch"><span class="t">${ic('doc',14)} ${L('Dữ liệu','Data')}</span></div>
            <div style="display:flex;gap:9px;flex-wrap:wrap">${btn(L('Xuất toàn bộ dữ liệu','Export all data'),'ghost sm','download')}${btn(L('Chính sách lưu trữ','Retention'),'ghost sm')}${btn(L('Xoá workspace','Delete workspace'),'ghost sm danger')}</div>
          </div>
        </div>
      </div>
    `),
    'PRD 8Q'));

  /* A13 — API */
  S.push(screen('APP·13', L('API & Webhooks','API & Webhooks'),
    L('API keys · scope · webhook events','Keys · scopes · webhook events'),
    appShell('api', `
      ${pageH('API', L('Tài khoản · API','Account · API'), btn(L('Tạo API key','Create key'),'primary','plus'))}
      <div class="cols-2" style="align-items:start">
        <div class="card" style="padding:0"><div class="ch" style="padding:16px 16px 0"><span class="t">API keys</span></div>
          <table class="tbl"><thead><tr><th>${L('Tên','Name')}</th><th>Key</th><th>Scope</th><th>${L('Trạng thái','Status')}</th><th></th></tr></thead><tbody>
          ${[['Production','sk_live_••••a91f','read,write',L('Hoạt động','Active'),'ok'],['Zapier','sk_live_••••77c2','read',L('Hoạt động','Active'),'ok'],['Old test','sk_test_••••12de','read,write',L('Thu hồi','Revoked'),'danger']].map(r=>`<tr><td><b>${r[0]}</b></td><td class="mono">${r[1]}</td><td>${badge(r[2],'accent')}</td><td>${badge(r[3],r[4])}</td><td>${ic('menu',14)}</td></tr>`).join('')}
          </tbody></table>
          <div style="padding:13px 16px;border-top:1.5px solid var(--line)" class="small muted">${L('Rate limit: 600 req/phút · ghi log mọi gọi API','Rate limit: 600 req/min · all calls logged')}</div>
        </div>
        <div class="card"><div class="ch"><span class="t">Webhooks</span><span class="more">${ic('plus',14)}</span></div>
          <div class="finput mono" style="margin-bottom:13px">${ic('link',13)}https://maycoffee.vn/hooks/qr</div>
          <div class="small muted" style="font-weight:600;margin-bottom:9px">${L('Sự kiện đã bật','Events enabled')}</div>
          <div style="display:flex;flex-direction:column;gap:8px">
          ${[['qr.created',1],['qr.updated',1],['qr.scanned',1],['payment.success',1],['payment.failed',1],['subscription.renewed',0]].map(e=>`<div style="display:flex;align-items:center;gap:10px;font-size:12px"><span class="toggle ${e[1]?'on':''}"></span><span class="mono">${e[0]}</span></div>`).join('')}
          </div>
          <hr class="wf">
          <div class="small muted">${L('Tích hợp','Integrations')}: ${L('Google Sheets · Slack · Zapier','Google Sheets · Slack · Zapier')}</div>
        </div>
      </div>
    `),
    'PRD 8M'));

  return S.join('');
};
