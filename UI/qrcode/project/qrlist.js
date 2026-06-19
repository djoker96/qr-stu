/* ===== QR List page ===== */
window.PAGE_I18N = {
  vi:{
    crumb:'Workspace · Cà phê Mây', title:'Mã QR', create:'Tạo QR',
    v_table:'Bảng', v_grid:'Lưới',
    f_type:'Loại', f_status:'Trạng thái', f_folder:'Thư mục', f_tags:'Tags', f_camp:'Chiến dịch', f_date:'Khoảng ngày',
    sort:'Lượt quét ↓', selected:'đã chọn',
    b_tag:'Gắn tag', b_move:'Đổi thư mục', b_pause:'Tạm dừng', b_export:'Xuất', b_del:'Xoá',
    th_type:'Loại', th_link:'Short link', th_status:'Trạng thái', th_scans:'Lượt quét', th_exp:'Hết hạn'
  },
  en:{
    crumb:'Workspace · Mây Coffee', title:'QR Codes', create:'Create QR',
    v_table:'Table', v_grid:'Grid',
    f_type:'Type', f_status:'Status', f_folder:'Folder', f_tags:'Tags', f_camp:'Campaign', f_date:'Date range',
    sort:'Scans ↓', selected:'selected',
    b_tag:'Tag', b_move:'Move', b_pause:'Pause', b_export:'Export', b_del:'Delete',
    th_type:'Type', th_link:'Short link', th_status:'Status', th_scans:'Scans', th_exp:'Expires'
  }
};

const QR_DATA = [
  {id:'#QR-1042', nm:'Menu quán Q3', en:'Q3 Menu', type:'Dynamic', link:'qrs.io/mq3', st:'active', scans:'12,402', exp:'—'},
  {id:'#QR-1098', nm:'Khuyến mãi Tết', en:'Tet promo', type:'URL', link:'qrs.io/tet', st:'active', scans:'8,140', exp:'30/06'},
  {id:'#QR-0921', nm:'vCard CEO', en:'vCard CEO', type:'vCard', link:'qrs.io/ceo', st:'active', scans:'5,610', exp:'—'},
  {id:'#QR-1150', nm:'Poster sự kiện', en:'Event poster', type:'Dynamic', link:'qrs.io/evt', st:'expired', scans:'4,233', exp:'01/06'},
  {id:'#QR-1201', nm:'Tải app iOS', en:'iOS app', type:'App', link:'qrs.io/ios', st:'paused', scans:'2,901', exp:'—'},
  {id:'#QR-1255', nm:'WiFi Store 2', en:'WiFi Store 2', type:'WiFi', link:'—', st:'draft', scans:'0', exp:'—'},
  {id:'#QR-1260', nm:'Brochure Hè', en:'Summer brochure', type:'PDF', link:'qrs.io/sum', st:'active', scans:'1,840', exp:'31/08'},
  {id:'#QR-1277', nm:'Form feedback', en:'Feedback form', type:'Form', link:'qrs.io/fb', st:'active', scans:'960', exp:'—'}
];

const ST = {
  active:{vi:'Đang chạy', en:'Active', cls:'ok'},
  expired:{vi:'Hết hạn', en:'Expired', cls:'danger'},
  paused:{vi:'Tạm dừng', en:'Paused', cls:'warn'},
  draft:{vi:'Nháp', en:'Draft', cls:'secondary'}
};

(function(){
  const $=s=>document.querySelector(s);
  const lang=()=> window.App.lang;
  const selected=new Set();

  function glyph(size, seed){
    const base=[1,1,1,0,1,0,1, 1,0,1,1,0,1,1, 1,1,0,0,1,0,1, 0,0,1,0,1,1,0, 1,0,1,1,0,1,1, 1,1,0,0,1,0,0, 1,0,1,0,1,1,1];
    const cells=base.map((c,i)=> (i*seed)%5===0 ? 1-c : c);
    const cell=(size-6)/7;
    return `<div class="qrglyph" style="grid-template-columns:repeat(7,${cell}px)">${cells.map(c=>`<i class="${c?'':'off'}" style="width:${cell}px;height:${cell}px"></i>`).join('')}</div>`;
  }
  function stBadge(st){const s=ST[st];return `<span class="badge2 ${s.cls!=='secondary'?'dot ':''}${s.cls}">${s.cls==='secondary'?'':''}${lang()==='en'?s.en:s.vi}</span>`;}

  function renderTable(){
    $('#qrbody').innerHTML=QR_DATA.map((r,i)=>{
      const on=selected.has(r.id);
      return `<tr class="${on?'selected':''}" data-id="${r.id}">
        <td><span class="ckbox row-ck ${on?'on':''}" data-id="${r.id}"><i data-lucide="check"></i></span></td>
        <td><div class="qrcell"><span class="qrthumb">${glyph(28,i+1)}</span><div><div class="nm">${lang()==='en'?r.en:r.nm}</div><div class="id mono">${r.id}</div></div></div></td>
        <td><span class="badge2 secondary">${r.type}</span></td>
        <td>${r.link==='—'?'<span style="color:var(--muted-foreground)">—</span>':`<span class="mono" style="display:inline-flex;align-items:center;gap:5px;color:var(--muted-foreground)"><i data-lucide="link" style="width:12px;height:12px"></i>${r.link}</span>`}</td>
        <td>${stBadge(r.st)}</td>
        <td style="text-align:right"><b class="mono" style="font-weight:600">${r.scans}</b></td>
        <td class="mono" style="color:var(--muted-foreground)">${r.exp}</td>
        <td style="text-align:right;white-space:nowrap;color:var(--muted-foreground)"><a href="QR Detail (shadcn).html" style="margin-right:8px"><i data-lucide="eye" style="width:15px;height:15px"></i></a><a href="#"><i data-lucide="more-horizontal" style="width:15px;height:15px"></i></a></td>
      </tr>`;
    }).join('');
    bindRowChecks();
  }

  function renderGrid(){
    $('#qrgrid').innerHTML=QR_DATA.map((r,i)=>`
      <div class="qrcard">
        <div class="pv">
          <span class="pvtop">${stBadge(r.st)}</span>
          <span class="pvtop2"><span class="badge2 secondary">${r.type}</span></span>
          <div style="padding:10px;background:var(--card);border-radius:8px;border:1px solid var(--border)">${glyph(72,i+1)}</div>
        </div>
        <div class="meta">
          <div class="nm">${lang()==='en'?r.en:r.nm}</div>
          <div class="lk"><i data-lucide="link" style="width:11px;height:11px"></i>${r.link}</div>
          <div class="row"><span class="scans">${lang()==='en'?'Scans':'Lượt quét'} · <b>${r.scans}</b></span>
            <span style="display:flex;gap:6px;color:var(--muted-foreground)"><a href="#"><i data-lucide="eye" style="width:15px;height:15px"></i></a><a href="#"><i data-lucide="more-horizontal" style="width:15px;height:15px"></i></a></span></div>
        </div>
      </div>`).join('');
  }

  function renderPager(into){
    document.getElementById(into).innerHTML=`
      <span class="pgbtn dis"><i data-lucide="chevron-left" style="width:15px;height:15px"></i></span>
      <span class="pgbtn active">1</span><span class="pgbtn">2</span><span class="pgbtn">3</span>
      <span class="pgbtn" style="pointer-events:none;border:none;background:none">…</span><span class="pgbtn">16</span>
      <span class="pgbtn"><i data-lucide="chevron-right" style="width:15px;height:15px"></i></span>`;
  }

  function updateBulk(){
    const bb=$('#bulkbar');
    if(selected.size>0){bb.style.display='flex';$('#selCount').textContent=selected.size;}
    else bb.style.display='none';
    const all=$('#ckAll');
    all.classList.toggle('on', selected.size===QR_DATA.length && selected.size>0);
  }

  function bindRowChecks(){
    document.querySelectorAll('.row-ck').forEach(ck=>{
      ck.onclick=()=>{const id=ck.dataset.id; if(selected.has(id))selected.delete(id);else selected.add(id);
        ck.classList.toggle('on'); ck.closest('tr').classList.toggle('selected'); updateBulk();};
    });
  }

  function render(){ renderTable(); renderGrid(); renderPager('pgbtns'); renderPager('pgbtns2'); if(window.lucide)lucide.createIcons(); }

  // view toggle
  function bindView(){
    document.querySelectorAll('#viewToggle button').forEach(b=>{
      b.onclick=()=>{
        document.querySelectorAll('#viewToggle button').forEach(x=>x.classList.remove('active'));
        b.classList.add('active');
        const grid=b.dataset.view==='grid';
        $('#gridView').style.display=grid?'block':'none';
        $('#tableView').style.display=grid?'none':'block';
      };
    });
  }

  // select all
  function bindAll(){
    $('#ckAll').onclick=()=>{
      const turnOn=selected.size!==QR_DATA.length;
      selected.clear();
      if(turnOn) QR_DATA.forEach(r=>selected.add(r.id));
      renderTable(); updateBulk(); if(window.lucide)lucide.createIcons();
    };
  }

  // search placeholder i18n + re-render labels on lang switch
  window.App.onLang=function(){
    const d=window.PAGE_I18N[window.App.lang];
    document.querySelectorAll('[data-i18n-ph]').forEach(el=>{const k=el.getAttribute('data-i18n-ph'); const m={vi:'Tìm theo tên, link, ID…',en:'Search name, link, ID…'}; el.placeholder=m[window.App.lang];});
    render(); updateBulk();
  };

  window.App.init('qr');
  render();
  bindView(); bindAll();
})();
