/* ===== SITEMAP · PUBLIC · ADMIN · FLOWS ===== */

/* ---------- SITEMAP ---------- */
WF.sitemapScreens = function(){
  const col = (icon, title, n, desc, lead, nodes) => `
    <div class="map-col">
      <div class="ch"><span class="ic">${ic(icon,18)}</span><div><div class="t">${title}</div><div class="n">${n} ${L('màn hình','screens')}</div></div></div>
      <p class="desc">${desc}</p>
      <div class="maplist">
        <div class="mapnode lead">${ic('check',13)} ${lead}</div>
        ${nodes.map(node=>{
          if(Array.isArray(node)) return `<div class="mapnode">${node[0]}<span class="k">${node[1]}</span></div>`;
          return `<div class="mapnode">${node}</div>`;
        }).join('')}
      </div>
    </div>`;

  const map = `<div class="map">
    ${col('globe', L('Public Website','Public Website'),'9',
      L('Thu hút & chuyển đổi khách truy cập thành người dùng.','Attract & convert visitors into users.'),
      L('Home / Landing','Home / Landing'),
      [[L('Tính năng','Features'),'8'],[L('Bảng giá','Pricing'),'8N.1'],[L('Ứng dụng (Use cases)','Use cases'),'4'],['Blog','—'],['FAQ','8P.1'],[L('Liên hệ Sales','Contact sales'),'8P.3'],[L('Đăng nhập','Log in'),'8A.2'],[L('Đăng ký','Register'),'8A.1']])}
    ${col('grid', L('User App','User App'),'13',
      L('Nơi người dùng tạo, quản lý, theo dõi & thanh toán.','Where users create, manage, track & pay.'),
      L('Dashboard','Dashboard'),
      [[L('Mã QR (list/detail/edit)','QR Codes'),'8D'],[L('Tạo QR + Thiết kế','Create + Design'),'8D/8E'],[L('Chiến dịch','Campaigns'),'8H'],[L('Tạo hàng loạt','Bulk Generate'),'8I'],[L('Phân tích','Analytics'),'8G'],[L('Landing Pages','Landing Pages'),'8J'],[L('Biểu mẫu / Tệp tin','Forms / Files'),'8K/8L'],[L('Nhóm & Phân quyền','Team & Roles'),'8B'],[L('Thanh toán','Billing'),'8N'],['API & Webhooks','8M'],[L('Hỗ trợ / Cài đặt','Support / Settings'),'8P/8Q']])}
    ${col('shield', L('Admin Panel','Admin Panel'),'12',
      L('Vận hành, billing, kiểm duyệt & hỗ trợ thủ công.','Operations, billing, moderation & support.'),
      L('Overview / Revenue','Overview / Revenue'),
      [[L('Người dùng','Users'),'8R.1'],[L('Workspaces','Workspaces'),'8R.2'],[L('Gói (Plans)','Plans'),'8R.5'],[L('Subscriptions','Subscriptions'),'8R.3'],[L('Thanh toán','Payments'),'8R.4'],['Coupons','8N.7'],[L('Kiểm duyệt QR','QR Moderation'),'8R.6'],[L('Ticket hỗ trợ','Tickets'),'8R.7'],[L('Logs & Audit','Logs & Audit'),'8R.8'],['Feature Flags','8R.5'],['CMS','8R.10']])}
  </div>
  <div style="padding:18px 22px;border-top:1.5px dashed var(--line);display:flex;gap:26px;align-items:center;flex-wrap:wrap;background:var(--paper-2)">
    <b class="small" style="font-weight:700">${L('9 vai trò người dùng','9 user roles')}:</b>
    ${['Guest','Registered User','Workspace Owner','Admin','Editor','Analyst','Billing Manager','System Admin','Support Agent'].map(r=>`<span class="mapnode role" style="padding:5px 10px">${r}</span>`).join('')}
  </div>`;

  return screen('MAP', L('Bản đồ kiến trúc sản phẩm','Product architecture map'),
    L('3 khu vực · 34 màn hình · 30+ entity','3 areas · 34 screens'),
    map, 'PRD §7');
};

/* ---------- PUBLIC ---------- */
WF.publicScreens = function(){
  const S=[];

  /* Home */
  S.push(screen('WEB·01', L('Home / Landing','Home / Landing'),
    L('Hero + tạo QR thử + giá trị + giá','Hero + try generator + value + pricing'),
    browserFrame('qrstudio.vn', `
      ${publicNav('')}
      <div style="padding:46px 50px;display:grid;grid-template-columns:1.2fr 1fr;gap:40px;align-items:center;border-bottom:1.5px solid var(--line)">
        <div>
          <span class="badge accent" style="margin-bottom:14px">${L('QR tĩnh & động · Analytics · Team','Static & Dynamic · Analytics · Team')}</span>
          <h1 style="font-family:var(--sketch);font-size:52px;line-height:.95;margin:6px 0 14px">${L('Tạo QR thông minh, đổi link mọi lúc','Smart QR codes you can edit anytime')}</h1>
          <p class="muted" style="font-size:15px;max-width:440px;margin:0 0 22px">${L('Tạo QR đẹp trong 2 phút, theo dõi lượt quét và tối ưu chiến dịch — dành cho cá nhân, SME & agency.','Beautiful QR in 2 minutes, track scans, optimize campaigns.')}</p>
          <div style="display:flex;gap:12px">${btn(L('Tạo QR miễn phí','Create free QR'),'primary','plus')}${btn(L('Xem demo','Watch demo'),'ghost','eye')}</div>
          <div style="display:flex;gap:22px;margin-top:26px">${[[L('người dùng','users'),'24K+'],[L('QR tạo ra','QR made'),'1.2M'],[L('lượt quét','scans'),'80M+']].map(s=>`<div><div style="font-family:var(--mono);font-size:22px;font-weight:600">${s[1]}</div><div class="small muted">${s[0]}</div></div>`).join('')}</div>
        </div>
        <div class="card" style="background:var(--paper-2)"><div class="ch"><span class="t">${L('Thử ngay — không cần đăng ký','Try it now — no signup')}</span></div>
          ${field(L('Dán link của bạn','Paste your link'),'https://…',{icon:'link'})}
          <div style="display:grid;place-items:center;margin:16px 0">${gbox(qrGlyph(96),{h:'150px',w:'150px',cls:'qr'})}</div>
          <div style="display:flex;gap:8px">${btn('PNG','ghost sm','download')}${btn(L('Tuỳ biến','Customize'),'ghost sm','tag')}${btn(L('Lưu QR','Save QR'),'primary sm')}</div>
        </div>
      </div>
      <div style="padding:34px 50px;border-bottom:1.5px solid var(--line)"><div class="muted small" style="text-align:center;margin-bottom:20px">${L('Được tin dùng bởi','Trusted by')}</div><div style="display:flex;justify-content:center;gap:40px;opacity:.6">${[1,2,3,4,5].map(()=>gbox('LOGO',{h:'30px',w:'96px',dashed:true})).join('')}</div></div>
      <div style="padding:40px 50px"><div class="cols-3">${[['qr',L('QR động','Dynamic QR'),L('Đổi link sau khi in mà không tạo lại mã.','Change link after printing.')],['chart',L('Analytics','Analytics'),L('Lượt quét theo thiết bị, khu vực, thời gian.','Scans by device, geo, time.')],['users',L('Team & Agency','Team & Agency'),L('Nhiều workspace, phân quyền, audit log.','Multi-workspace, roles, audit.')]].map(f=>`<div class="card"><span class="badge accent nopt" style="padding:9px;margin-bottom:11px">${ic(f[0],18)}</span><div style="font-weight:700;font-size:15px;margin-bottom:6px">${f[1]}</div><p class="small muted" style="margin:0">${f[2]}</p></div>`).join('')}</div></div>
      <div style="padding:0 50px 44px"><div class="card" style="background:var(--ink);color:#fff;text-align:center;padding:36px"><div style="font-family:var(--sketch);font-size:32px;margin-bottom:14px">${L('Sẵn sàng tạo QR đầu tiên?','Ready to create your first QR?')}</div><div style="display:flex;gap:12px;justify-content:center">${btn(L('Bắt đầu miễn phí','Start free'),'')}${btn(L('Xem bảng giá','See pricing'),'ghost')}</div></div></div>
    `), 'PRD 7.1', {flush:false}));

  /* Pricing */
  S.push(screen('WEB·02', L('Bảng giá','Pricing'),
    L('4 gói + chu kỳ + ma trận tính năng','4 tiers + cycle + feature matrix'),
    browserFrame('qrstudio.vn/pricing', `
      ${publicNav('pricing')}
      <div style="padding:38px 50px 20px;text-align:center">
        <h1 style="font-family:var(--sketch);font-size:42px;margin:0 0 10px">${L('Giá đơn giản, minh bạch','Simple, transparent pricing')}</h1>
        <div style="display:inline-flex;gap:10px;margin-top:6px">${chip(L('Hàng tháng','Monthly'))}${chip(L('Hàng năm — tiết kiệm 20%','Yearly — save 20%'),{active:true})}</div>
      </div>
      <div style="padding:14px 50px 40px"><div class="cols-4">
        ${[['Free','0đ',L('Cá nhân thử nghiệm','For individuals'),['QR tĩnh','PNG export',L('Giới hạn 5 QR','Up to 5 QR'),L('Có watermark','Watermark')],0],
           ['Pro','290.000đ',L('Freelancer & SME','Freelancer & SME'),['Dynamic QR','Analytics cơ bản','SVG/PDF','Password & expiry'],0],
           ['Business','990.000đ',L('Team & Agency','Team & Agency'),['Team & roles','Bulk QR','Campaigns','API & reports'],1],
           ['Enterprise',L('Liên hệ','Contact'),L('Doanh nghiệp','Large orgs'),['White-label','Custom domain','Audit nâng cao','SLA & support'],0]
        ].map(p=>`<div class="card" style="${p[4]?'border:2px solid var(--accent);box-shadow:4px 4px 0 var(--accent-soft);position:relative':''}">${p[4]?`<span class="badge accent" style="position:absolute;top:-11px;left:16px">${L('Phổ biến','Popular')}</span>`:''}
          <div style="font-weight:700;font-size:16px">${p[0]}</div>
          <div style="font-family:var(--mono);font-size:26px;font-weight:600;margin:8px 0 2px">${p[1]}${p[1].includes('đ')&&p[1]!=='0đ'?`<span style="font-size:12px;color:var(--ink-soft)">/${L('thg','mo')}</span>`:''}</div>
          <div class="small muted" style="margin-bottom:14px">${p[2]}</div>
          <button class="wbtn ${p[4]?'primary':'ghost'}" style="width:100%;justify-content:center;margin-bottom:14px">${p[0]==='Enterprise'?L('Liên hệ Sales','Contact sales'):L('Chọn gói','Choose')}</button>
          <div style="display:flex;flex-direction:column;gap:9px">${p[3].map(f=>`<div class="small" style="display:flex;gap:8px;align-items:flex-start;color:var(--ink-soft)">${ic('check',13)}<span>${f}</span></div>`).join('')}</div>
        </div>`).join('')}
      </div></div>
      <div style="padding:0 50px 44px"><div class="card" style="padding:0"><div class="ch" style="padding:16px 16px 0"><span class="t">${L('So sánh chi tiết','Compare features')}</span></div>
        <table class="tbl"><thead><tr><th>${L('Tính năng','Feature')}</th><th>Free</th><th>Pro</th><th>Business</th><th>Enterprise</th></tr></thead><tbody>
        ${[[L('Số QR','QR limit'),'5','100','500','∞'],[L('Dynamic QR','Dynamic QR'),'—','✓','✓','✓'],[L('Scan/tháng','Scans/mo'),'1K','20K','100K','∞'],[L('Thành viên','Seats'),'1','3','10','∞'],['API','—','—','✓','✓'],[L('White-label','White-label'),'—','—','—','✓']].map(r=>`<tr><td style="font-weight:600">${r[0]}</td>${r.slice(1).map(c=>`<td class="mono" style="${c==='✓'?'color:var(--ok)':c==='—'?'color:var(--ink-faint)':''}">${c}</td>`).join('')}</tr>`).join('')}
        </tbody></table>
      </div></div>
    `), 'PRD 8N.1 / 16'));

  /* Features */
  S.push(screen('WEB·03', L('Trang tính năng','Features page'),
    L('Trình bày nhóm tính năng theo giá trị','Value-grouped feature showcase'),
    browserFrame('qrstudio.vn/features', `
      ${publicNav('features')}
      <div style="padding:40px 50px 24px"><h1 style="font-family:var(--sketch);font-size:42px;margin:0 0 8px">${L('Mọi thứ để chạy QR chuyên nghiệp','Everything to run QR like a pro')}</h1><p class="muted" style="max-width:520px;margin:0">${L('Từ tạo & thiết kế đến phân tích, team và API.','From design to analytics, team and API.')}</p></div>
      ${[[L('Tạo & Thiết kế','Create & Design'),'qr',[[L('13 loại QR','13 QR types')],[L('Logo, gradient, khung CTA','Logo, gradient, CTA frames')],[L('Mẫu theo ngành','Industry templates')],[L('Print-safe & contrast check','Print-safe & contrast')]]],
        [L('Theo dõi & Tối ưu','Track & Optimize'),'chart',[[L('Analytics theo thiết bị/khu vực','Device/geo analytics')],[L('Realtime feed','Realtime feed')],[L('A/B testing & redirect rules','A/B & redirect rules')],[L('Báo cáo CSV/PDF định kỳ','Scheduled reports')]]]
      ].map((sec,idx)=>`
        <div style="padding:30px 50px;${idx%2?'background:var(--paper-2)':''};border-top:1.5px solid var(--line);display:grid;grid-template-columns:1fr 1fr;gap:34px;align-items:center">
          <div style="${idx%2?'order:2':''}">
            <span class="badge accent nopt" style="padding:9px;margin-bottom:12px">${ic(sec[1],18)}</span>
            <h2 style="font-family:var(--sketch);font-size:30px;margin:6px 0 14px">${sec[0]}</h2>
            <div style="display:flex;flex-direction:column;gap:10px">${sec[2].map(f=>`<div class="small" style="display:flex;gap:9px;align-items:flex-start">${ic('check',14)}<span style="font-size:13px">${f[0]}</span></div>`).join('')}</div>
          </div>
          ${gbox(L('Ảnh minh hoạ tính năng','Feature screenshot'),{h:'210px',dashed:true})}
        </div>`).join('')}
    `), 'PRD 7.1 / 8'));

  /* Auth */
  S.push(screen('WEB·04', L('Đăng nhập / Đăng ký','Log in / Register'),
    L('Email + Google · verify · magic link · 2FA','Email + Google · verify · magic link'),
    `<div style="display:grid;grid-template-columns:1fr 1fr;background:var(--white)">
      ${['register','login'].map(mode=>`
        <div style="padding:34px 40px;${mode==='register'?'border-right:1.5px solid var(--line)':''}">
          <div class="brand" style="margin-bottom:22px"><span class="mark" style="width:26px;height:26px">${ic('qr',13)}</span><b style="font-size:21px">QRStudio</b></div>
          <h2 style="font-family:var(--sketch);font-size:30px;margin:0 0 4px">${mode==='register'?L('Tạo tài khoản','Create account'):L('Chào mừng trở lại','Welcome back')}</h2>
          <p class="small muted" style="margin:0 0 20px">${mode==='register'?L('Tạo QR đầu tiên trong 2 phút.','First QR in 2 minutes.'):L('Đăng nhập để quản lý QR.','Sign in to manage your QR.')}</p>
          <button class="wbtn ghost" style="width:100%;justify-content:center;margin-bottom:14px">${ic('globe',15)} ${L('Tiếp tục với Google','Continue with Google')}</button>
          <div style="display:flex;align-items:center;gap:12px;margin:6px 0 16px;color:var(--ink-faint)"><span style="flex:1;height:1.5px;background:var(--line)"></span><span class="small">${L('hoặc','or')}</span><span style="flex:1;height:1.5px;background:var(--line)"></span></div>
          <div style="display:flex;flex-direction:column;gap:13px">
            ${mode==='register'?field(L('Họ tên','Full name'),'Nguyễn An'):''}
            ${field('Email','you@email.com',{icon:'mail'})}
            ${field(L('Mật khẩu','Password'),'••••••••',{icon:'shield'})}
            ${mode==='login'?`<div style="display:flex;justify-content:space-between;align-items:center"><span style="display:flex;gap:8px;align-items:center" class="small muted">${ckRow(true)} ${L('Ghi nhớ','Remember me')}</span><span class="small" style="color:var(--accent)">${L('Quên mật khẩu?','Forgot?')}</span></div>`:`<label style="display:flex;gap:9px;align-items:flex-start" class="small muted">${ckRow(false)}<span>${L('Tôi đồng ý Điều khoản & Chính sách bảo mật','I agree to Terms & Privacy')}</span></label>`}
            <button class="wbtn primary" style="width:100%;justify-content:center;padding:11px">${mode==='register'?L('Tạo tài khoản','Create account'):L('Đăng nhập','Log in')}</button>
            ${mode==='login'?`<button class="wbtn ghost sm" style="width:100%;justify-content:center">${ic('link',13)} ${L('Gửi magic link','Send magic link')}</button>`:`<div class="small muted" style="display:flex;align-items:center;gap:7px;justify-content:center">${ic('shield',13)} ${L('Bảo vệ CAPTCHA · xác thực email','CAPTCHA · email verification')}</div>`}
          </div>
        </div>`).join('')}
    </div>`, 'PRD 8A.1 / 8A.2'));

  return S.join('');
};

/* ---------- ADMIN ---------- */
WF.adminScreens = function(){
  const S=[];
  const adminShell = (active, content) => {
    const nav=[['overview','grid',L('Tổng quan','Overview')],['users','users',L('Người dùng','Users')],['ws','building','Workspaces'],['plans','layers',L('Gói & Flags','Plans & Flags')],['subs','refresh','Subscriptions'],['pay','dollar',L('Thanh toán','Payments')],['mod','shield',L('Kiểm duyệt QR','Moderation')],['tickets','chat','Tickets'],['logs','list','Logs & Audit'],['cms','doc','CMS']];
    return `<div class="app"><aside class="sidebar" style="background:var(--ink)">
      <div class="brand" style="padding:2px 4px 8px"><span class="mark" style="width:26px;height:26px;border-color:#fff;background:transparent;color:#fff">${ic('shield',13)}</span><b style="font-size:20px;color:#fff">Admin</b></div>
      <nav class="nav">${nav.map(n=>`<div class="nav-item ${n[0]===active?'active':''}" style="color:${n[0]===active?'var(--ink)':'rgba(255,255,255,.7)'}">${ic(n[1],16)}<span>${n[2]}</span></div>`).join('')}</nav>
      <div class="small" style="color:rgba(255,255,255,.4);font-family:var(--mono);padding:10px 8px">v2.4 · sys-admin</div>
    </aside>
    <div class="main" style="display:flex;flex-direction:column">
      <header class="topbar"><div class="searchbar">${ic('search',14)}<span>${L('Tìm user, giao dịch, workspace…','Search users, transactions…')}</span></div><div class="right"><div class="iconbtn">${ic('bell',16)}<span class="dot"></span></div><div class="avatar" style="background:var(--ink);color:#fff">S</div></div></header>
      <div class="content" style="flex:1">${content}</div>
    </div></div>`;
  };

  /* Overview / revenue */
  S.push(screen('ADM·01', L('Admin — Tổng quan doanh thu','Admin — Revenue overview'),
    L('MRR · ARR · conversion · churn','MRR · ARR · conversion · churn'),
    adminShell('overview', `
      ${pageH(L('Tổng quan hệ thống','System overview'), L('Admin · 12–13/06/2026','Admin · Jun 12–13'), btn(L('Xuất báo cáo','Export'),'ghost','download'))}
      <div class="cols-4" style="margin-bottom:16px">
        ${statCard('MRR','₫428M','+8.2%',{icon:'dollar'})}
        ${statCard('ARR','₫5.1B','+11%',{icon:'chart'})}
        ${statCard(L('Khách trả phí','Paid customers'),'2,841','+124',{icon:'users'})}
        ${statCard('Churn','2.1%','−0.3%',{deltaDir:'up',icon:'refresh'})}
      </div>
      <div class="grid" style="grid-template-columns:1.6fr 1fr;margin-bottom:16px">
        <div class="card"><div class="ch"><span class="t">MRR · 12 ${L('tháng','months')}</span><div style="margin-left:auto;display:flex;gap:6px">${chip('MRR',{active:true})}${chip(L('Khách mới','New'))}${chip('Churn')}</div></div>${lineChart('210px')}</div>
        <div class="card"><div class="ch"><span class="t">${L('Phễu chuyển đổi','Conversion funnel')}</span></div>
          <div style="display:flex;flex-direction:column;gap:11px;padding-top:6px">${[[L('Đăng ký','Signups'),'12,400','100%',100],[L('Tạo QR đầu tiên','First QR'),'9,920','80%',80],[L('Dùng thử trả phí','Trial'),'3,100','25%',25],[L('Chuyển trả phí','Paid'),'1,860','15%',15]].map(f=>`<div><div class="small" style="display:flex;justify-content:space-between;margin-bottom:5px"><span>${f[0]}</span><span class="mono muted">${f[1]} · ${f[2]}</span></div><div class="progress" style="height:9px"><i style="width:${f[3]}%"></i></div></div>`).join('')}</div>
        </div>
      </div>
      <div class="cols-3">
        ${[[L('Tỉ lệ thanh toán thành công','Payment success'),'97.4%','ok'],[L('Giao dịch thất bại 24h','Failed (24h)'),'38','warn'],[L('Ticket mở','Open tickets'),'14','warn']].map(c=>`<div class="card"><div class="small muted" style="font-weight:600;margin-bottom:6px">${c[0]}</div><div style="font-family:var(--mono);font-size:26px;font-weight:600">${c[1]}</div></div>`).join('')}
      </div>
    `), 'PRD 8R.9'));

  /* Users */
  S.push(screen('ADM·02', L('Quản lý người dùng','User management'),
    L('Tìm/lọc · suspend · xem usage','Search/filter · suspend · usage'),
    adminShell('users', `
      ${pageH(L('Người dùng','Users'), L('Admin · 24,180 user','Admin · 24,180 users'),'')}
      <div class="filterbar"><span class="searchbar" style="max-width:240px">${ic('search',14)}<span>email, tên, ID…</span></span>${chip(L('Gói: Tất cả','Plan: All'),{ic:'filter'})}${chip(L('Trạng thái','Status'),{ic:'filter'})}${chip(L('Đăng ký từ','Joined'),{ic:'clock'})}<span style="margin-left:auto" class="small muted">2,841 ${L('trả phí','paid')}</span></div>
      <div class="card" style="padding:0"><table class="tbl"><thead><tr><th>${L('Người dùng','User')}</th><th>${L('Gói','Plan')}</th><th>Workspaces</th><th>QR</th><th>${L('Trạng thái','Status')}</th><th>${L('Đăng ký','Joined')}</th><th></th></tr></thead><tbody>
      ${[['An Nguyen','an@may.vn','Business','2','128',L('Hoạt động','Active'),'ok','12/01/26'],['Linh Agency','linh@ag.vn','Business','6','420',L('Hoạt động','Active'),'ok','03/11/25'],['Test User','spam@x.io','Free','1','3',L('Khoá','Suspended'),'danger','01/06/26'],['Minh Trần','minh@co.vn','Pro','1','42',L('Hoạt động','Active'),'ok','22/03/26'],['Hà Lê','ha@shop.vn','Free','1','5',L('Chưa verify','Unverified'),'warn','11/06/26']].map(r=>`<tr><td><div class="cellname"><span class="avatar" style="width:30px;height:30px;font-size:14px">${r[0][0]}</span><div><b>${r[0]}</b><div class="mono small muted">${r[1]}</div></div></div></td><td>${badge(r[2],r[2]==='Free'?'mut':'accent')}</td><td class="mono">${r[3]}</td><td class="mono">${r[4]}</td><td>${badge(r[5],r[6])}</td><td class="mono">${r[7]}</td><td>${ic('eye',14)} ${ic('menu',14)}</td></tr>`).join('')}
      </tbody></table></div>
    `), 'PRD 8R.1'));

  /* Payments */
  S.push(screen('ADM·03', L('Giao dịch thanh toán','Payments'),
    L('Tra cứu · refund · retry sync · webhook log','Search · refund · retry · webhook log'),
    adminShell('pay', `
      ${pageH(L('Thanh toán','Payments'), L('Admin · Giao dịch','Admin · Transactions'),'')}
      <div class="filterbar"><span class="searchbar" style="max-width:240px">${ic('search',14)}<span>txn id, email…</span></span>${chip('Visa/MC',{ic:'card'})}${chip('MoMo')}${chip('VNPAY')}${chip('ZaloPay')}${chip(L('Thất bại','Failed'),{ic:'alert'})}</div>
      <div class="card" style="padding:0"><table class="tbl"><thead><tr><th>Txn ID</th><th>${L('Khách','Customer')}</th><th>${L('Số tiền','Amount')}</th><th>Gateway</th><th>${L('Trạng thái','Status')}</th><th>${L('Thời gian','Time')}</th><th></th></tr></thead><tbody>
      ${[['txn_9a1f','an@may.vn','990.000đ','Visa',L('Thành công','Success'),'ok','12:04'],['txn_77c2','minh@co.vn','290.000đ','MoMo',L('Thành công','Success'),'ok','11:51'],['txn_55de','ha@shop.vn','990.000đ','VNPAY',L('Thất bại','Failed'),'danger','11:30'],['txn_31ab','linh@ag.vn','11.880.000đ','Visa',L('Hoàn tiền','Refunded'),'warn','10:12'],['txn_22cd','test@x.io','290.000đ','ZaloPay',L('Chờ webhook','Pending'),'mut','09:48']].map(r=>`<tr><td class="mono">${r[0]}</td><td class="small">${r[1]}</td><td class="mono"><b style="font-family:var(--mono)">${r[2]}</b></td><td>${r[3]}</td><td>${badge(r[4],r[5])}</td><td class="mono">${r[6]}</td><td style="white-space:nowrap">${r[5]==='ok'?btn('Refund','sm ghost'):r[5]==='danger'?btn(L('Retry','Retry'),'sm ghost danger'):btn('Sync','sm ghost')}</td></tr>`).join('')}
      </tbody></table>
      <div style="padding:13px 16px;border-top:1.5px solid var(--line);display:flex;gap:14px;align-items:center" class="small muted">${ic('list',13)} ${L('Webhook log: verify chữ ký · cập nhật trạng thái · retry sync','Webhook log: verify signature · update status · retry')}<span style="margin-left:auto;color:var(--accent)">${L('Xem webhook logs','View webhook logs')} →</span></div>
      </div>
    `), 'PRD 8R.4 / 8N.9'));

  /* Plans & flags */
  S.push(screen('ADM·04', L('Gói & Feature Flags','Plans & feature flags'),
    L('Cấu hình quota · bật/tắt tính năng theo gói','Configure quota · toggle features'),
    adminShell('plans', `
      ${pageH(L('Gói & Feature Flags','Plans & flags'), L('Admin · Plans','Admin · Plans'), btn(L('Tạo gói','New plan'),'primary','plus'))}
      <div class="cols-2" style="align-items:start">
        <div class="card" style="padding:0"><div class="ch" style="padding:16px 16px 0"><span class="t">${L('Ma trận quota','Quota matrix')}</span></div>
          <table class="tbl"><thead><tr><th>${L('Giới hạn','Limit')}</th><th>Free</th><th>Pro</th><th>Business</th><th>Ent.</th></tr></thead><tbody>
          ${[[L('QR tối đa','Max QR'),'5','100','500','∞'],['Dynamic QR','0','100','∞','∞'],[L('Scan/tháng','Scans/mo'),'1K','20K','100K','∞'],[L('Lưu trữ','Storage'),'0','1GB','5GB','50GB'],[L('Ghế','Seats'),'1','3','10','∞']].map(r=>`<tr><td style="font-weight:600">${r[0]}</td>${r.slice(1).map(c=>`<td class="mono">${c}</td>`).join('')}</tr>`).join('')}
          </tbody></table>
        </div>
        <div class="card"><div class="ch"><span class="t">${ic('flask',14)} Feature flags</span></div>
          <div style="display:flex;flex-direction:column;gap:11px">
          ${[['landing_builder',1,'Business+'],['ab_testing',1,'Business+'],['geo_targeting',0,'beta'],['white_label',1,'Enterprise'],['ai_qr_gen',0,'off'],['sso',0,'Enterprise']].map(f=>`<div style="display:flex;align-items:center;gap:10px;padding-bottom:10px;border-bottom:1px solid var(--line)"><span class="toggle ${f[1]?'on':''}"></span><span class="mono small" style="flex:1">${f[0]}</span>${badge(f[2],f[2]==='off'?'mut':'accent')}</div>`).join('')}
          </div>
          <button class="wbtn ghost sm" style="width:100%;justify-content:center;margin-top:13px">${L('Bật beta theo workspace','Enable beta per workspace')}</button>
        </div>
      </div>
    `), 'PRD 8R.5'));

  /* Moderation + Tickets */
  S.push(screen('ADM·05', L('Kiểm duyệt QR & Hỗ trợ','QR moderation & support'),
    L('QR bị report · blacklist · ticket','Reported QR · blacklist · tickets'),
    adminShell('mod', `
      ${pageH(L('Kiểm duyệt & Hỗ trợ','Moderation & support'), L('Admin','Admin'),'')}
      <div class="cols-2" style="grid-template-columns:1.1fr 1fr;align-items:start">
        <div class="card" style="padding:0"><div class="ch" style="padding:16px 16px 0"><span class="t">${ic('shield',14)} ${L('QR bị báo cáo','Reported QR')}</span><span class="badge danger" style="margin-right:16px">7 ${L('mới','new')}</span></div>
          <table class="tbl"><thead><tr><th>QR</th><th>${L('Lý do','Reason')}</th><th>${L('Báo cáo','Reports')}</th><th></th></tr></thead><tbody>
          ${[['qrs.io/xz1',L('Lừa đảo','Phishing'),'12','danger'],['qrs.io/ab9',L('Malware','Malware'),'5','danger'],['qrs.io/kk2',L('Spam','Spam'),'3','warn'],['qrs.io/mn4',L('Nội dung NSFW','NSFW'),'2','warn']].map(r=>`<tr><td class="mono">${ic('link',12)} ${r[0]}</td><td>${badge(r[1],r[3])}</td><td class="mono">${r[2]}</td><td style="white-space:nowrap">${btn(L('Khoá','Disable'),'sm ghost danger')}${btn('OK','sm ghost')}</td></tr>`).join('')}
          </tbody></table>
          <div style="padding:13px 16px;border-top:1.5px solid var(--line)" class="small muted">${ic('globe',13)} ${L('Domain blacklist: 142 tên miền bị chặn','Domain blacklist: 142 blocked')}</div>
        </div>
        <div class="card" style="padding:0"><div class="ch" style="padding:16px 16px 0"><span class="t">${ic('chat',14)} ${L('Ticket hỗ trợ','Support tickets')}</span></div>
          <table class="tbl"><thead><tr><th>#</th><th>${L('Chủ đề','Subject')}</th><th>${L('Ưu tiên','Priority')}</th><th>${L('Phụ trách','Agent')}</th></tr></thead><tbody>
          ${[['#3012',L('Không thanh toán được MoMo','MoMo payment fails'),L('Cao','High'),'danger','Mai'],['#3011',L('Xin xuất hoá đơn VAT','VAT invoice request'),L('TB','Med'),'warn','Tú'],['#3009',L('QR không redirect','QR not redirecting'),L('Cao','High'),'danger',L('Chưa gán','—')],['#3007',L('Hỏi về API','API question'),L('Thấp','Low'),'mut','Tú']].map(r=>`<tr><td class="mono">${r[0]}</td><td class="small"><b>${r[1]}</b></td><td>${badge(r[2],r[3])}</td><td class="small muted">${r[4]}</td></tr>`).join('')}
          </tbody></table>
        </div>
      </div>
    `), 'PRD 8R.6 / 8R.7'));

  /* Logs */
  S.push(screen('ADM·06', L('Logs & Audit','Logs & Audit'),
    L('Auth · payment · API · redirect · error · queue','Auth · payment · API · redirect · error'),
    adminShell('logs', `
      ${pageH(L('Logs & Audit','Logs & Audit'), L('Admin · Hệ thống','Admin · System'), btn(L('Tải log','Download'),'ghost','download'))}
      <div style="display:flex;gap:8px;margin-bottom:14px;flex-wrap:wrap">${['Auth','Payment','API','Redirect','Error','Queue','Audit'].map((t,i)=>chip(t,{active:i===3})).join('')}</div>
      <div class="card" style="padding:0;font-family:var(--mono);font-size:11.5px">
        <table class="tbl"><thead><tr><th style="width:140px">${L('Thời gian','Timestamp')}</th><th style="width:80px">${L('Mức','Level')}</th><th>${L('Sự kiện','Event')}</th><th>${L('Chi tiết','Detail')}</th></tr></thead><tbody>
        ${[['12:04:21','ok','redirect.ok','qrs.io/mq3 → maycoffee.vn/menu · 142ms · VN'],['12:04:19','ok','redirect.ok','qrs.io/tet → … · 88ms · SG'],['12:03:55','warn','redirect.slow','qrs.io/ceo · 720ms > 500ms threshold'],['12:03:40','danger','redirect.fail','qrs.io/evt · expired → fallback URL'],['12:02:10','ok','redirect.ok','qrs.io/ios · 96ms · VN'],['12:01:33','danger','redirect.404','qrs.io/zz9 · destination unreachable']].map(r=>`<tr><td>${r[0]}</td><td>${badge(r[1].toUpperCase(),r[1])}</td><td style="color:var(--accent)">${r[2]}</td><td class="muted">${r[3]}</td></tr>`).join('')}
        </tbody></table>
        <div style="padding:12px 16px;border-top:1.5px solid var(--line);display:flex;justify-content:space-between" class="muted">${L('Redirect service · uptime 99.98% · p95 180ms','Redirect service · uptime 99.98% · p95 180ms')}<span style="color:var(--accent)">${L('Theo dõi realtime','Live tail')} →</span></div>
      </div>
    `), 'PRD 8R.8 / 13'));

  return S.join('');
};

/* ---------- FLOWS ---------- */
WF.flowScreens = function(){
  const step=(n,l,kind='')=>`<div class="fstep ${kind}"><span class="n">${n}</span><span class="l">${l}</span></div>`;
  const arrow=`<div class="farrow">${ic('external',16).replace('external','')}→</div>`;
  const ar=`<div class="farrow">→</div>`;
  const flow=(k,title,steps)=>`<div class="flow"><div class="ttl"><span class="k">${k}</span>${title}</div><div class="flowrow">${steps.map((s,i)=>s+(i<steps.length-1?ar:'')).join('')}</div></div>`;

  const body=`<div style="padding:26px 28px;display:flex;flex-direction:column;gap:26px">
    ${flow('10.1', L('Đăng ký → QR đầu tiên','Signup → first QR'),[
      step('01',L('Vào landing','Visit landing')),step('02',L('Đăng ký Email/Google','Sign up')),step('03',L('Verify email','Verify email')),step('04','Dashboard'),step('05',L('Tạo QR · chọn URL','Create · URL')),step('06',L('Nhập link + style','Enter link + style')),step('07',L('Tải PNG','Download PNG'),'win'),step('08',L('Upsell Dynamic/Analytics','Upsell'),'alt')])}
    ${flow('10.2', L('Free → Trả phí','Free → Paid'),[
      step('01',L('Đang dùng Free','On Free')),step('02',L('Chọn Dynamic/Analytics','Pick premium')),step('03',L('Gặp paywall','Paywall'),'alt'),step('04',L('Chọn gói','Choose plan')),step('05',L('Thanh toán','Pay')),step('06',L('Subscription active','Active'),'win'),step('07',L('Mở khoá tính năng','Unlocked'),'win')])}
    ${flow('10.3', L('Sửa Dynamic QR','Edit Dynamic QR'),[
      step('01',L('Mở danh sách QR','Open QR list')),step('02',L('Chọn 1 Dynamic QR','Select QR')),step('03',L('Sửa link đích','Edit destination')),step('04','Save'),step('05',L('Cập nhật redirect rule','Update rule')),step('06',L('Quét sau → link mới','New scans → new link'),'win')])}
    ${flow('10.4', L('Mời thành viên nhóm','Team invite'),[
      step('01',L('Owner vào Team','Owner → Team')),step('02',L('Nhập email','Enter email')),step('03',L('Chọn vai trò','Pick role')),step('04',L('Gửi lời mời','Send invite')),step('05',L('Nhận email & chấp nhận','Accept email')),step('06',L('Thêm vào workspace','Added'),'win')])}
    ${flow('10.5', L('Gia hạn thất bại','Renewal failure'),[
      step('01',L('Đến hạn gia hạn','Renewal due')),step('02',L('Thanh toán lỗi','Payment fails'),'alt'),step('03',L('Gửi email cảnh báo','Warning email'),'alt'),step('04',L('Trạng thái Past due','Past due'),'alt'),step('05',L('Cập nhật thẻ','Update card')),step('06',L('Retry thành công → Active','Retry OK → Active'),'win')])}
  </div>`;

  return screen('FLOW', L('Luồng người dùng chính','Key user flows'),
    L('5 luồng quan trọng theo PRD §10','5 critical flows per PRD §10'),
    body, 'PRD §10');
};
