/* ===== dashboard rendering, charts, theme + lang ===== */
(function(){
  const D = window.DASH;
  let lang = localStorage.getItem('qr-lang') || 'vi';
  let theme = localStorage.getItem('qr-theme') || 'light';

  const $ = s => document.querySelector(s);

  /* ---- mini QR glyph ---- */
  function qrGlyph(size){
    const cells=[1,1,1,0,1,0,1, 1,0,1,1,0,1,1, 1,1,0,0,1,0,1, 0,0,1,0,1,1,0, 1,0,1,1,0,1,1, 1,1,0,0,1,0,0, 1,0,1,0,1,1,1];
    const cell=(size-6)/7;
    const html=cells.map(c=>`<i class="${c?'':'off'}" style="width:${cell}px;height:${cell}px"></i>`).join('');
    return `<div class="qrglyph" style="grid-template-columns:repeat(7,${cell}px)">${html}</div>`;
  }

  /* ---- area chart ---- */
  function drawArea(){
    const svg=$('#area'); const W=760,H=230,pad=6;
    const data=D.scans; const max=Math.max(...data)*1.08; const min=0;
    const stepX=(W-pad*2)/(data.length-1);
    const y=v=>H-pad-((v-min)/(max-min))*(H-pad*2);
    const pts=data.map((v,i)=>[pad+i*stepX, y(v)]);
    // smooth path
    let dPath=`M ${pts[0][0]} ${pts[0][1]}`;
    for(let i=0;i<pts.length-1;i++){
      const [x0,y0]=pts[i],[x1,y1]=pts[i+1];
      const cx=(x0+x1)/2;
      dPath+=` C ${cx} ${y0}, ${cx} ${y1}, ${x1} ${y1}`;
    }
    const area=dPath+` L ${pts[pts.length-1][0]} ${H} L ${pts[0][0]} ${H} Z`;
    // gridlines
    let grid='';
    for(let g=0;g<4;g++){const gy=pad+g*((H-pad*2)/3);grid+=`<line x1="${pad}" y1="${gy}" x2="${W-pad}" y2="${gy}" stroke="var(--border)" stroke-width="1" stroke-dasharray="3 4"/>`;}
    const last=pts[pts.length-1];
    svg.innerHTML=`
      <defs><linearGradient id="ag" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="var(--primary)" stop-opacity="0.32"/>
        <stop offset="100%" stop-color="var(--primary)" stop-opacity="0"/>
      </linearGradient></defs>
      ${grid}
      <path d="${area}" fill="url(#ag)"/>
      <path d="${dPath}" fill="none" stroke="var(--primary)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="${last[0]}" cy="${last[1]}" r="4.5" fill="var(--primary)" stroke="var(--card)" stroke-width="2.5"/>`;
    $('#chartx').innerHTML=D.days.filter(d=>d).map(d=>`<span>${d}</span>`).join('');
  }

  /* ---- quota ---- */
  function drawQuota(){
    $('#quota').innerHTML=D.quota.map(q=>`
      <div class="row"><div class="lab"><span>${q[lang]}</span><span class="v mono">${q.val}</span></div><div class="bar"><i style="width:${q.pct}%"></i></div></div>
    `).join('');
  }

  /* ---- top table ---- */
  function drawTop(){
    $('#toptbl').innerHTML=D.top.map(r=>`
      <tr>
        <td><div class="qrcell"><span class="qrthumb">${qrGlyph(28)}</span><div><div class="nm">${lang==='en'?r.en:r.nm}</div><div class="id mono">${r.id}</div></div></div></td>
        <td><span class="badge2 secondary">${r.type}</span></td>
        <td><span class="badge2 dot ${r.status}">${lang==='en'?r.sten:r.stv}</span></td>
        <td style="text-align:right"><b class="mono" style="font-weight:600">${r.scans}</b></td>
        <td style="text-align:right"><a href="#" style="color:var(--muted-foreground)"><i data-lucide="external-link" style="width:15px;height:15px"></i></a></td>
      </tr>`).join('');
  }

  /* ---- alerts ---- */
  function drawAlerts(){
    $('#alerts').innerHTML=D.alerts.map(a=>`
      <div class="alertrow">
        <span class="ai ${a.cls}"><i data-lucide="${a.ic}"></i></span>
        <div style="flex:1"><div class="txt">${lang==='en'?a.en:a.vi}</div><div class="tt">${lang==='en'?a.te:a.t}</div></div>
      </div>`).join('');
  }

  /* ---- i18n static ---- */
  function applyI18n(){
    const dict=D.i18n[lang];
    document.querySelectorAll('[data-i18n]').forEach(el=>{
      const k=el.getAttribute('data-i18n'); if(dict[k]!==undefined) el.textContent=dict[k];
    });
    document.documentElement.lang=lang;
    $('#langBtn').textContent=lang.toUpperCase();
  }

  function applyTheme(){
    document.documentElement.classList.toggle('dark', theme==='dark');
    const btn=$('#themeBtn');
    btn.innerHTML=`<i data-lucide="${theme==='dark'?'sun':'moon'}"></i>`;
    if(window.lucide) lucide.createIcons();
  }

  function renderDynamic(){
    drawQuota(); drawTop(); drawAlerts(); applyI18n();
    if(window.lucide) lucide.createIcons();
  }

  /* events */
  $('#langBtn').addEventListener('click',()=>{lang=lang==='vi'?'en':'vi';localStorage.setItem('qr-lang',lang);renderDynamic();});
  $('#themeBtn').addEventListener('click',()=>{theme=theme==='dark'?'light':'dark';localStorage.setItem('qr-theme',theme);applyTheme();drawArea();});
  document.querySelectorAll('.tabs button').forEach(b=>b.addEventListener('click',e=>{
    e.target.closest('.tabs').querySelectorAll('button').forEach(x=>x.classList.remove('active'));
    e.target.classList.add('active');
  }));

  /* init */
  applyTheme();
  renderDynamic();
  drawArea();
})();
