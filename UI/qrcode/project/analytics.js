/* ===== Analytics page ===== */
(function(){
  const $=s=>document.querySelector(s);
  const L=(vi,en)=>window.App.lang==='en'?en:vi;

  /* -------- i18n -------- */
  window.PAGE_I18N={
    vi:{
      crumb:'Workspace · Cà phê Mây', title:'Phân tích', export:'Xuất báo cáo',
      range:'01/05 — 14/06/2026',
      c_title:'Quét theo thời gian', c_sub:'Tổng · độc nhất · quét lại',
      t_day:'Ngày', t_week:'Tuần', t_month:'Tháng',
      rt_title:'Realtime', rt_sub:'Lượt quét trong 30 phút qua',
      dev_title:'Thiết bị', os_title:'Hệ điều hành', hour_title:'Theo giờ trong ngày',
      geo_title:'Quốc gia / Thành phố', geo_country:'Quốc gia', geo_city:'Thành phố',
      geo_th1:'Vị trí', geo_th2:'Lượt quét', geo_th3:'Tỉ lệ',
      map_title:'Bản đồ lượt quét', map_low:'Ít', map_high:'Nhiều',
      s_total:'Tổng lượt quét', s_unique:'Độc nhất', s_repeat:'Quét lại', s_avg:'TB / ngày',
      s_vs:'so với kỳ trước',
      ser_total:'Tổng', ser_unique:'Độc nhất', ser_repeat:'Quét lại'
    },
    en:{
      crumb:'Workspace · Mây Coffee', title:'Analytics', export:'Export report',
      range:'May 1 — Jun 14, 2026',
      c_title:'Scans over time', c_sub:'Total · unique · repeat',
      t_day:'Day', t_week:'Week', t_month:'Month',
      rt_title:'Realtime', rt_sub:'Scans in the last 30 min',
      dev_title:'Device', os_title:'Operating system', hour_title:'Time of day',
      geo_title:'Country / City', geo_country:'Country', geo_city:'City',
      geo_th1:'Location', geo_th2:'Scans', geo_th3:'Share',
      map_title:'Scan map', map_low:'Low', map_high:'High',
      s_total:'Total scans', s_unique:'Unique', s_repeat:'Repeat', s_avg:'Avg / day',
      s_vs:'vs last period',
      ser_total:'Total', ser_unique:'Unique', ser_repeat:'Repeat'
    }
  };

  /* -------- data -------- */
  const SCANS_DAY=[820,910,760,1180,1020,1340,1210,980,1450,1320,1100,1580,1390,1240,1690,1520,1410,1780,1650,1490,1920,1740,1610,2050,1880,1720,2180,1990,2240,2360];
  const UNIQUE_DAY=SCANS_DAY.map(v=>Math.round(v*.68));
  const REPEAT_DAY=SCANS_DAY.map((v,i)=>v-UNIQUE_DAY[i]);
  const DAY_LABELS=['1/5','','','','','8/5','','','','','15/5','','','','','22/5','','','','','29/5','','','','','5/6','','','','14/6'];

  const SCANS_WEEK=[5920,6840,7210,8040,9380,10450,11220,12800];
  const WEEK_LABELS=['W18','W19','W20','W21','W22','W23','W24','W25'];

  const SCANS_MONTH=[22400,28700,31200,38900,46200];
  const MONTH_LABELS=['Feb','Mar','Apr','May','Jun'];

  const HOUR_DATA=[12,18,22,14,9,6,4,8,28,54,72,88,94,82,68,74,88,96,100,86,72,58,42,28];
  const QR_ITEMS=[
    {id:'all', vi:'Tất cả QR', en:'All QR'},
    {id:'mq3', vi:'Menu quán Q3', en:'Q3 Menu'},
    {id:'tet', vi:'Khuyến mãi Tết', en:'Tet promo'},
    {id:'ceo', vi:'vCard CEO', en:'vCard CEO'}
  ];
  const OS_DATA=[
    {nm:'iOS',pct:52,val:'24,040'},
    {nm:'Android',pct:34,val:'15,720'},
    {nm:'Windows',pct:9,val:'4,160'},
    {nm:'macOS',pct:5,val:'2,310'}
  ];
  const GEO_COUNTRY=[
    {flag:'🇻🇳',vi:'Việt Nam',en:'Vietnam',val:'38,201',pct:82},
    {flag:'🇸🇬',vi:'Singapore',en:'Singapore',val:'3,120',pct:7},
    {flag:'🇺🇸',vi:'Hoa Kỳ',en:'United States',val:'2,410',pct:5},
    {flag:'🇯🇵',vi:'Nhật Bản',en:'Japan',val:'1,200',pct:3},
    {flag:'🇰🇷',vi:'Hàn Quốc',en:'South Korea',val:'1,300',pct:3}
  ];
  const GEO_CITY=[
    {flag:'🇻🇳',vi:'TP. Hồ Chí Minh',en:'Ho Chi Minh City',val:'18,200',pct:39},
    {flag:'🇻🇳',vi:'Hà Nội',en:'Hanoi',val:'12,400',pct:27},
    {flag:'🇻🇳',vi:'Đà Nẵng',en:'Da Nang',val:'4,100',pct:9},
    {flag:'🇸🇬',vi:'Singapore',en:'Singapore',val:'3,120',pct:7},
    {flag:'🇻🇳',vi:'Cần Thơ',en:'Can Tho',val:'2,600',pct:6}
  ];
  const RT_DATA=[
    {loc:'Hà Nội',dev:'iPhone · iOS 17',age:'3s'},
    {loc:'TP. HCM',dev:'Samsung · Android',age:'14s'},
    {loc:'Đà Nẵng',dev:'Chrome · Windows',age:'41s'},
    {loc:'Singapore',dev:'iPhone · iOS 17',age:'1m'},
    {loc:'Cần Thơ',dev:'Xiaomi · Android',age:'2m'},
    {loc:'Hải Phòng',dev:'Safari · macOS',age:'3m'}
  ];

  /* -------- QR chips -------- */
  let activeQR='all', activeGeo='country', gran='day';
  function renderQRChips(){
    $('#qrChipRow').innerHTML=QR_ITEMS.map(q=>`
      <button class="chip ${q.id===activeQR?'active':''}" data-qrid="${q.id}">
        <i data-lucide="qr-code"></i><span>${L(q.vi,q.en)}</span>
      </button>`).join('');
    document.querySelectorAll('[data-qrid]').forEach(b=>b.onclick=()=>{activeQR=b.dataset.qrid;renderQRChips();renderChart();if(window.lucide)lucide.createIcons();});
  }

  /* -------- period chips -------- */
  const PERIODS=['7d','30d','90d'];
  let activePeriod='30d';
  function renderPeriodChips(){
    const labels={vi:{'7d':'7 ngày','30d':'30 ngày','90d':'Quý'},en:{'7d':'7d','30d':'30d','90d':'90d'}};
    $('#periodChips').innerHTML=PERIODS.map(p=>`<button class="chip ${p===activePeriod?'active':''}" data-period="${p}">${labels[window.App.lang][p]}</button>`).join('');
    document.querySelectorAll('[data-period]').forEach(b=>b.onclick=()=>{activePeriod=b.dataset.period;renderPeriodChips();});
  }

  /* -------- stat cards -------- */
  function renderStats(){
    const stats=[
      {key:'s_total', val:'46,231', delta:'+18%', dir:'up', icon:'scan-line'},
      {key:'s_unique', val:'31,402', delta:'+12%', dir:'up', icon:'fingerprint'},
      {key:'s_repeat', val:'14,829', delta:'+6%', dir:'up', icon:'repeat-2'},
      {key:'s_avg',    val:'1,541',  delta:null,   dir:'up', icon:'clock'}
    ];
    const d=window.PAGE_I18N[window.App.lang];
    $('#statCards').innerHTML=stats.map(s=>`
      <div class="card stat">
        <div class="top"><span class="lbl">${d[s.key]}</span><span class="ic"><i data-lucide="${s.icon}"></i></span></div>
        <div class="big">${s.val}</div>
        <div class="foot">${s.delta?`<span class="trend ${s.dir==='up'?'up':'dn'}"><i data-lucide="trending-up"></i>${s.delta}</span><span>${d.s_vs}</span>`:''}</div>
      </div>`).join('');
  }

  /* -------- main chart -------- */
  function renderChart(){
    const W=760,H=230,pad=8;
    let dataA, dataB, labels;
    if(gran==='day'){dataA=SCANS_DAY;dataB=UNIQUE_DAY;labels=DAY_LABELS;}
    else if(gran==='week'){dataA=SCANS_WEEK;dataB=SCANS_WEEK.map(v=>Math.round(v*.67));labels=WEEK_LABELS;}
    else{dataA=SCANS_MONTH;dataB=SCANS_MONTH.map(v=>Math.round(v*.68));labels=MONTH_LABELS;}
    const max=Math.max(...dataA)*1.1;
    const toX=(i,n)=>pad+(W-pad*2)*i/(n-1);
    const toY=v=>H-pad-((v/max)*(H-pad*2));
    function curve(data){
      const pts=data.map((v,i)=>[toX(i,data.length),toY(v)]);
      let d=`M${pts[0]}`;
      for(let i=0;i<pts.length-1;i++){
        const cx=(pts[i][0]+pts[i+1][0])/2;
        d+=` C${cx},${pts[i][1]},${cx},${pts[i+1][1]},${pts[i+1]}`;
      }
      return {d,pts};
    }
    const a=curve(dataA), b=curve(dataB);
    const n=dataA.length;
    let grid='';
    for(let g=0;g<5;g++){const gy=pad+g*((H-pad*2)/4);grid+=`<line x1="${pad}" y1="${gy}" x2="${W-pad}" y2="${gy}" stroke="var(--border)" stroke-width="1"/>`;}
    // y axis labels
    let ylbls='';
    for(let g=0;g<5;g++){const v=Math.round(max*(1-g/4)); const gy=pad+g*((H-pad*2)/4);ylbls+=`<text x="${pad+4}" y="${gy-4}" font-size="9" fill="var(--muted-foreground)" font-family="Geist Mono">${v>=1000?Math.round(v/1000)+'K':v}</text>`;}

    $('#mainChart').innerHTML=`
      <defs>
        <linearGradient id="ga" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="var(--primary)" stop-opacity="0.28"/><stop offset="100%" stop-color="var(--primary)" stop-opacity="0"/></linearGradient>
        <linearGradient id="gb" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="var(--success)" stop-opacity="0.18"/><stop offset="100%" stop-color="var(--success)" stop-opacity="0"/></linearGradient>
      </defs>
      ${grid}${ylbls}
      <path d="${a.d} L${toX(n-1,n)},${H} L${toX(0,n)},${H} Z" fill="url(#ga)"/>
      <path d="${a.d}" fill="none" stroke="var(--primary)" stroke-width="2.5" stroke-linecap="round"/>
      <path d="${b.d} L${toX(dataB.length-1,dataB.length)},${H} L${toX(0,dataB.length)},${H} Z" fill="url(#gb)"/>
      <path d="${b.d}" fill="none" stroke="var(--success)" stroke-width="1.8" stroke-linecap="round" stroke-dasharray="4 3"/>
      <circle cx="${a.pts[a.pts.length-1][0]}" cy="${a.pts[a.pts.length-1][1]}" r="4.5" fill="var(--primary)" stroke="var(--card)" stroke-width="2.5"/>`;

    // x labels — only non-empty, spaced proportionally
    const xLabWrap=$('#chartX');
    xLabWrap.style.cssText='position:relative;height:22px;margin:4px 4px 0;';
    xLabWrap.innerHTML=labels.map((l,i)=>l?`<span style="position:absolute;left:${(i/(labels.length-1)*100).toFixed(1)}%;transform:translateX(-50%);font-size:10.5px;color:var(--muted-foreground);font-family:'Geist Mono',monospace;white-space:nowrap">${l}</span>`:'').join('');

    // series legend
    const d=window.PAGE_I18N[window.App.lang];
    $('#seriesLegend').innerHTML=`
      <span style="display:flex;align-items:center;gap:6px;font-size:12px;white-space:nowrap"><span style="width:14px;height:3px;border-radius:2px;background:var(--primary);display:inline-block"></span>${d.ser_total}</span>
      <span style="display:flex;align-items:center;gap:6px;font-size:12px;white-space:nowrap"><span style="width:14px;height:3px;border-radius:2px;border-top:2px dashed var(--success);display:inline-block"></span>${d.ser_unique}</span>`;
  }

  /* -------- granularity tabs -------- */
  function bindGranTabs(){
    document.querySelectorAll('[data-gran]').forEach(b=>b.onclick=()=>{
      gran=b.dataset.gran;
      document.querySelectorAll('[data-gran]').forEach(x=>x.classList.remove('active'));
      b.classList.add('active');
      renderChart();
    });
  }

  /* -------- realtime feed -------- */
  function renderRT(){
    $('#rtFeed').innerHTML=RT_DATA.map(r=>`
      <div class="rtrow">
        <span class="live-dot"></span>
        <span class="loc">${r.loc}</span>
        <span class="dev">${r.dev}</span>
        <span class="age">${r.age}</span>
      </div>`).join('');
    // auto-refresh every 4s (simulate)
    setTimeout(()=>{
      const first=RT_DATA.shift();
      RT_DATA.push({...first,age:'<1s'});
      RT_DATA.forEach((r,i)=>{if(i>0) r.age=r.age==='<1s'?'8s':((parseInt(r.age)||1)+4)+(r.age.includes('m')?'m':'s');});
      renderRT();
    },4000);
  }

  /* -------- device donut -------- */
  function renderDonut(){
    const COLORS=['var(--primary)','var(--success)','var(--warning)','var(--destructive)'];
    const slices=[{vi:'Di động',en:'Mobile',pct:60},{vi:'Máy tính',en:'Desktop',pct:31},{vi:'Máy tính bảng',en:'Tablet',pct:9}];
    let off=0;
    const R=38, CX=46, CY=46, FULL=2*Math.PI*R;
    let paths='';
    slices.forEach((s,i)=>{const dash=FULL*s.pct/100; paths+=`<circle cx="${CX}" cy="${CY}" r="${R}" fill="none" stroke="${COLORS[i]}" stroke-width="13" stroke-dasharray="${dash} ${FULL-dash}" stroke-dashoffset="${-off}" transform="rotate(-90 ${CX} ${CY})"/>`; off+=FULL*s.pct/100;});
    const legend=slices.map((s,i)=>`<div class="legend-row"><span class="legend-dot" style="background:${COLORS[i]}"></span><span style="flex:1">${L(s.vi,s.en)}</span><b style="font-family:'Geist Mono',monospace;font-size:12.5px">${s.pct}%</b></div>`).join('');
    $('#donutWrap').innerHTML=`
      <svg width="92" height="92" viewBox="0 0 92 92" style="flex:none"><circle cx="46" cy="46" r="38" fill="none" stroke="var(--secondary)" stroke-width="13"/>${paths}<text x="46" y="49" text-anchor="middle" font-size="12" font-family="Geist Mono" font-weight="600" fill="var(--foreground)">60%</text></svg>
      <div style="flex:1">${legend}</div>`;
  }

  /* -------- OS rows -------- */
  function renderOS(){
    $('#osRows').innerHTML=OS_DATA.map(o=>`
      <div style="display:flex;align-items:center;gap:12px;margin-bottom:13px">
        <span style="width:68px;font-size:13px;font-weight:500">${o.nm}</span>
        <div class="inbar"><i style="width:${o.pct}%"></i></div>
        <span style="width:42px;text-align:right;font-family:'Geist Mono',monospace;font-size:12.5px;color:var(--muted-foreground)">${o.pct}%</span>
      </div>`).join('');
  }

  /* -------- hour chart -------- */
  function renderHour(){
    const max=Math.max(...HOUR_DATA);
    $('#hourChart').innerHTML=HOUR_DATA.map(v=>`<div class="bar" style="height:${Math.round(v/max*100)}%"></div>`).join('');
    $('#hourLabels').innerHTML=['0','','','','4','','','','8','','','','12','','','','16','','','','20','','',''].map(l=>`<span>${l}</span>`).join('');
  }

  /* -------- geo table -------- */
  function renderGeo(){
    const data=activeGeo==='country'?GEO_COUNTRY:GEO_CITY;
    $('#geoBody').innerHTML=data.map(r=>`
      <tr>
        <td><span style="font-size:16px;margin-right:8px">${r.flag}</span><span style="font-weight:500">${L(r.vi,r.en)}</span></td>
        <td style="text-align:right"><b class="mono" style="font-weight:600">${r.val}</b></td>
        <td><div style="display:flex;align-items:center;gap:9px"><div class="inbar" style="max-width:90px"><i style="width:${r.pct}%"></i></div><span class="mono" style="font-size:12px;color:var(--muted-foreground);width:30px">${r.pct}%</span></div></td>
      </tr>`).join('');
  }

  /* -------- geo tabs -------- */
  function bindGeoTabs(){
    document.querySelectorAll('[data-geo]').forEach(b=>b.onclick=()=>{
      activeGeo=b.dataset.geo;
      document.querySelectorAll('[data-geo]').forEach(x=>x.classList.remove('active'));
      b.classList.add('active');
      renderGeo();
    });
  }

  /* -------- map heat dots -------- */
  function renderMap(){
    const dots=[
      {x:'58%',y:'44%',r:22,op:.9}, // VN-HCM
      {x:'55%',y:'38%',r:16,op:.75}, // VN-HN
      {x:'52%',y:'41%',r:10,op:.55}, // VN-DN
      {x:'60%',y:'45%',r:8,op:.45},  // SG
      {x:'28%',y:'38%',r:5,op:.28},  // EU
      {x:'18%',y:'40%',r:4,op:.2},   // US
    ];
    $('#heatDots').innerHTML=dots.map(d=>`<div style="position:absolute;left:${d.x};top:${d.y};width:${d.r*2}px;height:${d.r*2}px;border-radius:50%;background:var(--primary);opacity:${d.op};transform:translate(-50%,-50%);pointer-events:none"></div>`).join('');
  }

  /* -------- lang hook -------- */
  window.App.onLang=function(){
    renderStats(); renderQRChips(); renderPeriodChips();
    renderChart(); renderDonut(); renderOS(); renderGeo();
    if(window.lucide) lucide.createIcons();
  };
  window.App.onTheme=function(){ renderChart(); };

  /* -------- init -------- */
  window.App.init('analytics');
  renderStats();
  renderQRChips();
  renderPeriodChips();
  renderChart();
  if(window.lucide) lucide.createIcons();
  renderRT();
  renderDonut();
  renderOS();
  renderHour();
  renderGeo();
  renderMap();
  bindGranTabs();
  bindGeoTabs();
})();
