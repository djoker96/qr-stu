/* ===== core: language + helpers + icons ===== */
window.WF = window.WF || {};
WF.lang = localStorage.getItem('wf-lang') || 'vi';
WF.tab  = localStorage.getItem('wf-tab')  || 'sitemap';

/* bilingual inline text */
function L(vi, en){ return WF.lang === 'en' ? en : vi; }

/* minimal line-icon set (16px stroke) */
const ICONS = {
  grid:'<rect x="2.5" y="2.5" width="4.5" height="4.5" rx="1"/><rect x="9" y="2.5" width="4.5" height="4.5" rx="1"/><rect x="2.5" y="9" width="4.5" height="4.5" rx="1"/><rect x="9" y="9" width="4.5" height="4.5" rx="1"/>',
  qr:'<rect x="2.5" y="2.5" width="4" height="4"/><rect x="9.5" y="2.5" width="4" height="4"/><rect x="2.5" y="9.5" width="4" height="4"/><path d="M9.5 9.5h2M13.5 9.5v2M9.5 13.5h4"/>',
  flag:'<path d="M4 2v12M4 3h8l-1.5 2.5L12 8H4"/>',
  layers:'<path d="M8 2.5 14 6 8 9.5 2 6 8 2.5Z"/><path d="M2.5 10 8 13l5.5-3"/>',
  chart:'<path d="M2.5 13.5V8M6 13.5V4M9.5 13.5V9.5M13 13.5V6"/>',
  window:'<rect x="2.5" y="3" width="11" height="10" rx="1"/><path d="M2.5 6h11"/>',
  doc:'<path d="M4 2.5h5l3 3V13.5H4z"/><path d="M9 2.5v3h3"/>',
  users:'<circle cx="6" cy="6" r="2.2"/><path d="M2.5 13c0-2 1.6-3.3 3.5-3.3S9.5 11 9.5 13"/><path d="M10.5 4.2A2 2 0 0 1 12 8M11 13c0-1.6-.6-2.6-1.6-3.2"/>',
  card:'<rect x="2" y="4" width="12" height="8" rx="1.3"/><path d="M2 6.5h12"/>',
  code:'<path d="M6 5 3 8l3 3M10 5l3 3-3 3"/>',
  chat:'<path d="M2.5 4.5h11v7H8l-3 2.5V11.5H2.5z"/>',
  gear:'<circle cx="8" cy="8" r="2"/><path d="M8 2v1.6M8 12.4V14M2 8h1.6M12.4 8H14M4 4l1.1 1.1M11 11l1 1M12 4l-1 1.1M5 11l-1.1 1"/>',
  search:'<circle cx="7" cy="7" r="4"/><path d="M10 10l3.5 3.5"/>',
  bell:'<path d="M5 7a3 3 0 0 1 6 0c0 3 1 4 1 4H4s1-1 1-4Z"/><path d="M6.5 13a1.5 1.5 0 0 0 3 0"/>',
  plus:'<path d="M8 3v10M3 8h10"/>',
  filter:'<path d="M2.5 3.5h11l-4 5v4l-3 1.5v-5.5z"/>',
  download:'<path d="M8 2.5v7M5 7l3 3 3-3M3 13h10"/>',
  upload:'<path d="M8 10.5v-7M5 6l3-3 3 3M3 13h10"/>',
  globe:'<circle cx="8" cy="8" r="5.5"/><path d="M2.5 8h11M8 2.5c2 2 2 9 0 11M8 2.5c-2 2-2 9 0 11"/>',
  device:'<rect x="5" y="2.5" width="6" height="11" rx="1.3"/><path d="M7 11.5h2"/>',
  clock:'<circle cx="8" cy="8" r="5.5"/><path d="M8 5v3l2 1.3"/>',
  link:'<path d="M6.5 9.5 9.5 6.5M5.5 8 4 9.5a2.1 2.1 0 0 0 3 3L8.5 11M10.5 8 12 6.5a2.1 2.1 0 0 0-3-3L7.5 5"/>',
  tag:'<path d="M3 3h5l5 5-5 5-5-5z"/><circle cx="5.5" cy="5.5" r=".9" fill="currentColor"/>',
  folder:'<path d="M2.5 4.5h4l1.2 1.5h5.8v6.5h-11z"/>',
  shield:'<path d="M8 2.5 13 4v4c0 3-2.3 4.7-5 5.5C5.3 12.7 3 11 3 8V4z"/>',
  refresh:'<path d="M12.5 6A5 5 0 0 0 4 5.5M3.5 10A5 5 0 0 0 12 10.5"/><path d="M12.5 3v3h-3M3.5 13v-3h3"/>',
  dollar:'<circle cx="8" cy="8" r="5.5"/><path d="M9.8 6c-.4-.8-3.3-1-3.3.6 0 1.8 3.3.6 3.3 2.4 0 1.6-3 1.4-3.4.5M8 4.5v7"/>',
  list:'<path d="M5 4.5h8M5 8h8M5 11.5h8M2.5 4.5h.01M2.5 8h.01M2.5 11.5h.01"/>',
  alert:'<path d="M8 2.5 14 13H2z"/><path d="M8 6.5v3M8 11h.01"/>',
  check:'<path d="M3 8.5 6.5 12 13 4.5"/>',
  eye:'<path d="M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8Z"/><circle cx="8" cy="8" r="1.8"/>',
  flask:'<path d="M6.5 2.5v4L3.5 12a1 1 0 0 0 .9 1.5h7.2a1 1 0 0 0 .9-1.5L9.5 6.5v-4"/><path d="M6 2.5h4"/>',
  mail:'<rect x="2" y="3.5" width="12" height="9" rx="1"/><path d="M2.5 4.5 8 8.5l5.5-4"/>',
  building:'<rect x="3.5" y="2.5" width="9" height="11"/><path d="M6 5h1M9 5h1M6 7.5h1M9 7.5h1M6 10h1M9 10h1M7 13.5v-2h2v2"/>',
  pause:'<rect x="5" y="3.5" width="2" height="9"/><rect x="9" y="3.5" width="2" height="9"/>',
  flagsm:'<path d="M4 2.5v11M4 3h7l-1.3 2L11 7H4"/>',
  menu:'<path d="M3 5h10M3 8h10M3 11h10"/>',
  external:'<path d="M9 3h4v4M13 3 7 9M11 9v3.5H3.5V5H7"/>'
};
function ic(name, size=16, sw=1.6){
  const p = ICONS[name] || ICONS.grid;
  return `<svg width="${size}" height="${size}" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
}
