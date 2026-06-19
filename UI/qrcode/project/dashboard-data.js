/* dynamic content + i18n strings */
window.DASH = {
  i18n:{
    vi:{
      ws:'Cà phê Mây', wssub:'Workspace · Business',
      sec_work:'Làm việc', sec_acc:'Tài khoản',
      n_dash:'Tổng quan', n_qr:'Mã QR', n_camp:'Chiến dịch', n_bulk:'Tạo hàng loạt', n_ana:'Phân tích',
      n_team:'Nhóm', n_bill:'Thanh toán', n_set:'Cài đặt',
      plan_h:'Gói hiện tại', plan_q:'Dynamic QR', upgrade:'Nâng cấp',
      search:'Tìm QR, chiến dịch, link…', create:'Tạo QR',
      crumb:'Workspace · Cà phê Mây', title:'Chào lại, An 👋',
      range:'30 ngày qua', reports:'Báo cáo',
      s_total:'Tổng QR', s_month:'tháng này', s_scan:'Tổng lượt quét', s_vs:'so với kỳ trước',
      s_today:'Quét hôm nay', s_yest:'so với hôm qua', s_active:'QR đang chạy', s_paused:'tạm dừng',
      c_scans:'Lượt quét theo thời gian', c_scans_d:'Tổng lượt quét trên tất cả QR',
      t_7d:'7 ngày', t_30d:'30 ngày', t_90d:'Quý',
      q_title:'Hạn mức (quota)',
      top_t:'Top QR theo lượt quét', viewall:'Xem tất cả',
      th_type:'Loại', th_status:'Trạng thái', th_scans:'Lượt quét',
      att_t:'Cần chú ý'
    },
    en:{
      ws:'Mây Coffee', wssub:'Workspace · Business',
      sec_work:'Workspace', sec_acc:'Account',
      n_dash:'Dashboard', n_qr:'QR Codes', n_camp:'Campaigns', n_bulk:'Bulk Generate', n_ana:'Analytics',
      n_team:'Team', n_bill:'Billing', n_set:'Settings',
      plan_h:'Current plan', plan_q:'Dynamic QR', upgrade:'Upgrade',
      search:'Search QR, campaigns, links…', create:'Create QR',
      crumb:'Workspace · Mây Coffee', title:'Welcome back, An 👋',
      range:'Last 30 days', reports:'Reports',
      s_total:'Total QR', s_month:'this month', s_scan:'Total scans', s_vs:'vs last period',
      s_today:'Scans today', s_yest:'vs yesterday', s_active:'Active QR', s_paused:'paused',
      c_scans:'Scans over time', c_scans_d:'Total scans across all QR',
      t_7d:'7d', t_30d:'30d', t_90d:'90d',
      q_title:'Quota usage',
      top_t:'Top QR by scans', viewall:'View all',
      th_type:'Type', th_status:'Status', th_scans:'Scans',
      att_t:'Needs attention'
    }
  },

  quota:[
    {vi:'Dynamic QR', en:'Dynamic QR', val:'64 / 100', pct:64},
    {vi:'Lượt quét / tháng', en:'Scans / month', val:'46K / 100K', pct:46},
    {vi:'Lưu trữ', en:'Storage', val:'2.1 / 5 GB', pct:42},
    {vi:'Thành viên', en:'Seats', val:'4 / 10', pct:40}
  ],

  top:[
    {nm:'Menu quán Q3', en:'Q3 Menu', id:'#QR-1042', type:'Dynamic', status:'ok', stv:'Đang chạy', sten:'Active', scans:'12,402'},
    {nm:'Khuyến mãi Tết', en:'Tet promo', id:'#QR-1098', type:'URL', status:'ok', stv:'Đang chạy', sten:'Active', scans:'8,140'},
    {nm:'vCard CEO', en:'vCard CEO', id:'#QR-0921', type:'vCard', status:'ok', stv:'Đang chạy', sten:'Active', scans:'5,610'},
    {nm:'Poster sự kiện', en:'Event poster', id:'#QR-1150', type:'Dynamic', status:'danger', stv:'Hết hạn', sten:'Expired', scans:'4,233'}
  ],

  alerts:[
    {ic:'clock', cls:'warn', vi:'3 QR sắp hết hạn trong 7 ngày', en:'3 QR expiring in 7 days', t:'2 giờ trước', te:'2h ago'},
    {ic:'credit-card', cls:'danger', vi:'Thanh toán đến hạn 28/06', en:'Payment due Jun 28', t:'Hôm nay', te:'Today'},
    {ic:'user-plus', cls:'primary', vi:'2 lời mời nhóm đang chờ', en:'2 team invites pending', t:'1 ngày trước', te:'1d ago'},
    {ic:'gauge', cls:'warn', vi:'Quota lượt quét đạt 90%', en:'Scan quota at 90%', t:'3 giờ trước', te:'3h ago'}
  ],

  // 30 daily scan points
  scans:[820,910,760,1180,1020,1340,1210,980,1450,1320,1100,1580,1390,1240,1690,1520,1410,1780,1650,1490,1920,1740,1610,2050,1880,1720,2180,1990,2240,2360],
  days:['1/5','','','','8/5','','','','15/5','','','','22/5','','','','29/5','','','','5/6','','','','12/6','']
};
