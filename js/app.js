/* 臺北市火災與救護統計儀表板 - 主程式
   資料由 data/data.js 內嵌（window.FIRE_MONTHLY / CALLS_119 / EMS_* / TAIPEI_DISTRICTS） */
(function () {
  'use strict';

  const FIRE = window.FIRE_MONTHLY;
  const CALLS = window.CALLS_119;
  const EMS_Y = window.EMS_YEARLY;
  const EMS_M = window.EMS_115_MONTHLY;
  const GEO = window.TAIPEI_DISTRICTS;

  const CAT_LABELS = ['建築物', '森林田野', '車輛', '船舶', '航空器', '其他'];
  const HR_LABELS = ['0-3時', '3-6時', '6-9時', '9-12時', '12-15時', '15-18時', '18-21時', '21-24時'];
  const USE_LABELS = ['住宅', '營業場所', '作業場所', '倉庫', '空屋/修建中', '公共設施', '其他'];
  const DISTRICTS = [...new Set(FIRE.map(r => r.d))];
  const YEARS = [...new Set(FIRE.map(r => r.y))].sort((a, b) => a - b);

  // 每年實際有資料的月份（全市該月火災數 > 0）
  const monthsWithData = {};
  YEARS.forEach(y => {
    monthsWithData[y] = [...new Set(FIRE.filter(r => r.y === y && r.t > 0).map(r => r.m))].sort((a, b) => a - b);
  });
  const latestYear = YEARS[YEARS.length - 1];
  const latestFullYear = [...YEARS].reverse().find(y => monthsWithData[y].length === 12);

  const fmt = n => n.toLocaleString('zh-Hant');
  const sum = arr => arr.reduce((a, b) => a + b, 0);

  // ---- 彙總工具：依年度（與選擇的行政區）加總 ----
  function aggregate(year, district) {
    const rows = FIRE.filter(r => r.y === year && (!district || r.d === district));
    const agg = {
      t: 0, loss: 0, dm: 0, df: 0, im: 0, if: 0,
      cat: Array(6).fill(0), hr: Array(8).fill(0),
      use: Array(7).fill(0), hgt: Array(5).fill(0),
      monthly: Array(12).fill(0)
    };
    rows.forEach(r => {
      agg.t += r.t; agg.loss += r.loss;
      agg.dm += r.dm; agg.df += r.df; agg.im += r.im; agg.if += r.if;
      r.cat.forEach((v, i) => agg.cat[i] += v);
      r.hr.forEach((v, i) => agg.hr[i] += v);
      r.use.forEach((v, i) => agg.use[i] += v);
      r.hgt.forEach((v, i) => agg.hgt[i] += v);
      agg.monthly[r.m - 1] += r.t;
    });
    return agg;
  }

  function districtMetric(year, metric) {
    const m = {};
    DISTRICTS.forEach(d => {
      const a = aggregate(year, d);
      m[d] = metric === 't' ? a.t : metric === 'loss' ? a.loss : (a.dm + a.df + a.im + a.if);
    });
    return m;
  }

  // ================= 分頁切換 =================
  document.querySelectorAll('.tab').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById('page-' + btn.dataset.tab).classList.add('active');
      if (btn.dataset.tab === 'fire' && map) setTimeout(() => map.invalidateSize(), 60);
    });
  });

  // ================= 分頁 1：總覽 =================
  function yearLabel(y) {
    const ms = monthsWithData[y];
    return ms.length === 12 ? `${y}年` : `${y}年(1-${ms[ms.length - 1]}月)`;
  }

  (function buildOverview() {
    const a = aggregate(latestFullYear, null);
    const call = CALLS.find(c => c.year.startsWith(String(latestFullYear))) || CALLS[CALLS.length - 1];
    const kpis = [
      { v: fmt(a.t), l: `${latestFullYear}年全市火災次數`, s: '火災資料統計月報表' },
      { v: fmt(a.dm + a.df), l: `${latestFullYear}年火災死亡人數`, s: `男 ${a.dm}・女 ${a.df}` },
      { v: fmt(a.im + a.if), l: `${latestFullYear}年火災受傷人數`, s: `男 ${a.im}・女 ${a.if}` },
      { v: fmt(a.loss), l: `${latestFullYear}年財物損失（千元）`, s: '約新臺幣 ' + (a.loss / 10).toFixed(0) + ' 萬元' },
      { v: fmt(call.total), l: `${call.year} 119受理電話`, s: '119受理電話分析統計' },
    ];
    document.getElementById('kpi-row').innerHTML = kpis.map(k =>
      `<div class="kpi"><div class="v">${k.v}</div><div class="l">${k.l}</div><div class="s">${k.s}</div></div>`).join('');

    const yearAgg = YEARS.map(y => aggregate(y, null));
    new Chart(document.getElementById('chart-yearly-trend'), {
      data: {
        labels: YEARS.map(yearLabel),
        datasets: [
          { type: 'bar', label: '火災次數', data: yearAgg.map(a => a.t), backgroundColor: '#e67e22aa', yAxisID: 'y' },
          { type: 'line', label: '死亡人數', data: yearAgg.map(a => a.dm + a.df), borderColor: '#c0392b', backgroundColor: '#c0392b', yAxisID: 'y2', tension: .3 },
          { type: 'line', label: '受傷人數', data: yearAgg.map(a => a.im + a.if), borderColor: '#2980b9', backgroundColor: '#2980b9', yAxisID: 'y2', tension: .3 },
        ]
      },
      options: {
        maintainAspectRatio: false,
        scales: { y: { title: { display: true, text: '火災次數' } }, y2: { position: 'right', grid: { drawOnChartArea: false }, title: { display: true, text: '人數' } } }
      }
    });

    new Chart(document.getElementById('chart-yearly-loss'), {
      type: 'bar',
      data: { labels: YEARS.map(yearLabel), datasets: [{ label: '財物損失（千元）', data: yearAgg.map(a => a.loss), backgroundColor: '#c0392baa' }] },
      options: { maintainAspectRatio: false }
    });

    // 各行政區 × 年度 堆疊圖（依 8 年總量排序）
    const totals = DISTRICTS.map(d => ({ d, t: sum(YEARS.map(y => aggregate(y, d).t)) })).sort((x, y) => y.t - x.t);
    const warm = ['#fee8c8', '#fdd49e', '#fdbb84', '#fc8d59', '#ef6548', '#d7301f', '#b30000', '#7f0000'];
    new Chart(document.getElementById('chart-district-compare'), {
      type: 'bar',
      data: {
        labels: totals.map(x => x.d),
        datasets: YEARS.map((y, i) => ({
          label: yearLabel(y),
          data: totals.map(x => aggregate(y, x.d).t),
          backgroundColor: warm[i % warm.length], stack: 's'
        }))
      },
      options: { maintainAspectRatio: false, scales: { x: { stacked: true }, y: { stacked: true } } }
    });
  })();

  // ================= 分頁 2：火災地圖分析 =================
  let map = null, geoLayer = null, legend = null;
  let curYear = latestFullYear, curMetric = 't', curDistrict = null;
  let chHours, chCat, chMonthly, chUsage;

  const selYear = document.getElementById('sel-year');
  YEARS.forEach(y => {
    const o = document.createElement('option');
    o.value = y; o.textContent = yearLabel(y);
    if (y === curYear) o.selected = true;
    selYear.appendChild(o);
  });
  selYear.addEventListener('change', () => { curYear = +selYear.value; refreshFirePage(); });
  document.getElementById('sel-metric').addEventListener('change', e => { curMetric = e.target.value; refreshFirePage(); });
  document.getElementById('btn-reset').addEventListener('click', () => { curDistrict = null; refreshFirePage(); });

  const METRIC_NAME = { t: '火災次數', cas: '死傷人數', loss: '財物損失（千元）' };

  function colorScale(v, max) {
    if (!max) return '#f5f5f5';
    const steps = ['#fff5eb', '#fee6ce', '#fdae6b', '#f16913', '#d94801', '#7f2704'];
    const idx = Math.min(steps.length - 1, Math.floor(v / max * steps.length));
    return v === 0 ? '#f5f5f5' : steps[idx];
  }

  function initMap() {
    map = L.map('map', { scrollWheelZoom: true }).setView([25.07, 121.55], 11);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors', maxZoom: 18
    }).addTo(map);
    legend = L.control({ position: 'bottomright' });
    legend.onAdd = function () { this._div = L.DomUtil.create('div', 'legend'); return this._div; };
    legend.addTo(map);
    drawChoropleth();
  }

  function drawChoropleth() {
    const vals = districtMetric(curYear, curMetric);
    const max = Math.max(...Object.values(vals));
    if (geoLayer) geoLayer.remove();
    geoLayer = L.geoJSON(GEO, {
      style: f => {
        const d = f.properties.name;
        return {
          fillColor: colorScale(vals[d] || 0, max),
          fillOpacity: curDistrict && curDistrict !== d ? 0.25 : 0.78,
          color: curDistrict === d ? '#c0392b' : '#555',
          weight: curDistrict === d ? 3 : 1
        };
      },
      onEachFeature: (f, layer) => {
        const d = f.properties.name;
        layer.bindTooltip(`<b>${d}</b><br>${METRIC_NAME[curMetric]}：${fmt(vals[d] || 0)}`, { sticky: true });
        layer.on('click', () => { curDistrict = curDistrict === d ? null : d; refreshFirePage(); });
      }
    }).addTo(map);

    document.getElementById('map-title').textContent =
      `${yearLabel(curYear)} 各行政區${METRIC_NAME[curMetric]}`;
    const steps = 5;
    let html = `<b>${METRIC_NAME[curMetric]}</b><br>`;
    for (let i = steps; i >= 1; i--) {
      const lo = Math.round(max / steps * (i - 1)), hi = Math.round(max / steps * i);
      html += `<i style="background:${colorScale(hi - 1, max)}"></i>${fmt(lo)} – ${fmt(hi)}<br>`;
    }
    legend._div.innerHTML = html;
  }

  function makeOrUpdate(chart, canvasId, config) {
    if (chart) { chart.data = config.data; chart.update(); return chart; }
    return new Chart(document.getElementById(canvasId), config);
  }

  function refreshFirePage() {
    const a = aggregate(curYear, curDistrict);
    const scope = curDistrict || '全市';
    document.getElementById('sel-district-label').textContent = `目前範圍：${scope}（${yearLabel(curYear)}）`;
    drawChoropleth();

    chHours = makeOrUpdate(chHours, 'chart-hours', {
      type: 'bar',
      data: { labels: HR_LABELS, datasets: [{ label: `${scope}起火時段`, data: a.hr, backgroundColor: '#e67e22bb' }] },
      options: { maintainAspectRatio: false, plugins: { legend: { display: false } } }
    });

    chCat = makeOrUpdate(chCat, 'chart-cat', {
      type: 'doughnut',
      data: { labels: CAT_LABELS, datasets: [{ data: a.cat, backgroundColor: ['#c0392b', '#27ae60', '#2980b9', '#8e44ad', '#f39c12', '#95a5a6'] }] },
      options: { maintainAspectRatio: false }
    });

    chMonthly = makeOrUpdate(chMonthly, 'chart-monthly', {
      type: 'line',
      data: {
        labels: Array.from({ length: 12 }, (_, i) => (i + 1) + '月'),
        datasets: [{ label: `${scope}逐月火災次數`, data: a.monthly.map((v, i) => monthsWithData[curYear].includes(i + 1) ? v : null), borderColor: '#c0392b', backgroundColor: '#c0392b33', fill: true, tension: .3 }]
      },
      options: { maintainAspectRatio: false }
    });

    chUsage = makeOrUpdate(chUsage, 'chart-usage', {
      type: 'bar',
      data: { labels: USE_LABELS, datasets: [{ label: `${scope}起火建物用途`, data: a.use, backgroundColor: '#2980b9bb' }] },
      options: { maintainAspectRatio: false, indexAxis: 'y', plugins: { legend: { display: false } } }
    });

    drawHeatmap();
  }

  function drawHeatmap() {
    // 行政區 × 起火時段（目前年度，全市）
    const rows = DISTRICTS.map(d => {
      const a = aggregate(curYear, d);
      return { d, hr: a.hr, total: sum(a.hr) };
    }).sort((x, y) => y.total - x.total);
    const max = Math.max(...rows.flatMap(r => r.hr), 1);

    let html = '<table><tr><th class="rowh"></th>' + HR_LABELS.map(h => `<th>${h}</th>`).join('') + '<th>合計</th></tr>';
    rows.forEach(r => {
      html += `<tr><th class="rowh">${r.d}</th>`;
      r.hr.forEach((v, i) => {
        const ratio = v / max;
        const bg = ratio === 0 ? '#fafafa' : `rgba(192,57,43,${0.08 + ratio * 0.85})`;
        const fg = ratio > 0.55 ? '#fff' : '#444';
        html += `<td style="background:${bg};color:${fg}" title="${r.d} ${HR_LABELS[i]}">${v || ''}</td>`;
      });
      html += `<th>${r.total}</th></tr>`;
    });
    html += '</table>';
    document.getElementById('heatmap').innerHTML = html;
  }

  // ================= 分頁 3：119 與緊急救護 =================
  (function buildEms() {
    const ey = EMS_Y[0]; // 最新年度（114）
    const em = EMS_M[0]; // 115 年首月
    const callLatest = CALLS.find(c => c.year.startsWith(String(latestFullYear))) || CALLS[CALLS.length - 1];
    const invalidShare = ((callLatest.mobile_bad + callLatest.land_bad) / callLatest.total * 100).toFixed(1);
    const kpis = [
      { v: fmt(ey.total), l: `${ey.year}年救護出勤次數`, s: '平均每日約 ' + Math.round(ey.total / 365) + ' 次' },
      { v: fmt(ey.transported), l: `${ey.year}年送醫次數`, s: '送醫率 ' + (ey.transported / ey.total * 100).toFixed(1) + '%' },
      { v: fmt(em.total), l: `115年${em.month}月救護出勤`, s: '逐月統計（115年）' },
      { v: invalidShare + '%', l: `${callLatest.year} 119無效電話占比`, s: '行動+市話無效 / 總受理' },
    ];
    document.getElementById('ems-kpi-row').innerHTML = kpis.map(k =>
      `<div class="kpi"><div class="v">${k.v}</div><div class="l">${k.l}</div><div class="s">${k.s}</div></div>`).join('');

    new Chart(document.getElementById('chart-calls'), {
      type: 'bar',
      data: {
        labels: CALLS.map(c => c.year),
        datasets: [
          { label: '有效行動電話', data: CALLS.map(c => c.mobile_ok), backgroundColor: '#27ae60', stack: 's' },
          { label: '無效行動電話', data: CALLS.map(c => c.mobile_bad), backgroundColor: '#a3e4c1', stack: 's' },
          { label: '有效市內電話', data: CALLS.map(c => c.land_ok), backgroundColor: '#2980b9', stack: 's' },
          { label: '無效市內電話', data: CALLS.map(c => c.land_bad), backgroundColor: '#aed6f1', stack: 's' },
          { label: '簡訊/傳真', data: CALLS.map(c => c.sms + c.fax), backgroundColor: '#8e44ad', stack: 's' },
        ]
      },
      options: { maintainAspectRatio: false, scales: { x: { stacked: true }, y: { stacked: true } } }
    });

    new Chart(document.getElementById('chart-calls-valid'), {
      type: 'line',
      data: {
        labels: CALLS.map(c => c.year),
        datasets: [{
          label: '有效電話比例 (%)',
          data: CALLS.map(c => ((c.mobile_ok + c.land_ok + c.sms + c.fax) / c.total * 100).toFixed(1)),
          borderColor: '#c0392b', backgroundColor: '#c0392b33', fill: true, tension: .3
        }]
      },
      options: { maintainAspectRatio: false, scales: { y: { min: 0, max: 100 } } }
    });

    const validLatest = ((callLatest.mobile_ok + callLatest.land_ok + callLatest.sms + callLatest.fax) / callLatest.total * 100).toFixed(1);
    document.getElementById('ems-insights').innerHTML = [
      `119 受理電話中，<b>${invalidShare}%</b> 是無效電話（${callLatest.year}），約每 10 通就有 ${Math.round(invalidShare / 10)} 通占用線路資源。`,
      `有效電話比例為 <b>${validLatest}%</b>，行動電話已是最主要報案管道，市話報案逐年下降。`,
      `${ey.year}年救護出勤 <b>${fmt(ey.total)}</b> 次、送醫 <b>${fmt(ey.transported)}</b> 次，平均每 <b>${(365 * 24 * 60 / ey.total).toFixed(1)} 分鐘</b>就有一次出勤。`,
      `簡訊報案量逐年成長（聽語障朋友的重要管道），從 109 年的個位數成長到 114 年的 ${fmt(CALLS.find(c => c.year.startsWith('114'))?.sms ?? 0)} 件。`,
    ].map(s => `<li>${s}</li>`).join('');
  })();

  // 初始化
  initMap();
  refreshFirePage();
})();
