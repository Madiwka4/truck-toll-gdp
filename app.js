// Basic demo: a truck map with a GDP map to its right, a table, and one district over time
// (monthly and daily charts drawn with Plotly, and a year-by-year table).
// Data: data/<state>.json (build_basic_site.py), data/<state>-daily.json (build_daily.py).
{
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);
const num = (v, d) => v == null ? '–' : v.toLocaleString('en-GB', {minimumFractionDigits: d, maximumFractionDigits: d});
const change = v => v == null ? '–' : (v > 0 ? '+' : '') + v.toFixed(1) + ' %';
const GREY = '#cccccc';
const cache = {}, dailyCache = {};
let S = null, DAILY = null, current = '', dayKey = '';  // data of the state on screen; dayKey: what the daily chart shows
const PLOT = {displaylogo: false, responsive: true};
const day = iso => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', {day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'});
const month = ym => day(ym + '-01').replace(/^1 /, '');

function colour(m, v) {
  if (v == null) return GREY;
  let i = 0;
  while (i < m.breaks.length && v >= m.breaks[i]) i++;
  return m.colours[i];
}

function loadDaily(state) {
  dailyCache[state] ||= fetch(`data/${state}-daily.json`).then(r => {
    if (!r.ok) throw new Error(`data/${state}-daily.json: ${r.status}`);
    return r.json();
  });
  DAILY = null; dayKey = '';
  dailyCache[state].then(d => { if (current === state) { DAILY = d; dayKey = ''; if (S) drawCharts(); } })
    .catch(e => { delete dailyCache[state]; $('day-chart').textContent = 'The daily data could not be loaded (' + e.message + ').'; });
}

function loadState(state) {
  current = state;
  loadDaily(state);
  cache[state] ||= fetch(`data/${state}.json`).then(r => {
    if (!r.ok) throw new Error(`data/${state}.json: ${r.status}`);
    return r.json();
  });
  cache[state].then(data => {
    if (current !== state) return;
    S = data;
    const yr = $('year');
    yr.min = S.years[0]; yr.max = S.latest;
    if (+yr.value > S.latest) yr.value = S.gdpLast;
    for (const svg of [$('truck-map'), $('gdp-map')]) {
      svg.setAttribute('width', S.width); svg.setAttribute('height', S.height);
      svg.setAttribute('viewBox', `0 0 ${S.width} ${S.height}`);
      svg.innerHTML =
        S.districts.map(d => `<path data-ags="${d.ags}" d="${d.path}" stroke="#666" stroke-width="0.6"><title></title></path>`).join('') +
        S.districts.filter(d => d.label).map(d => `<text x="${d.label[0]}" y="${d.label[1]}" font-size="12" text-anchor="middle" fill="black" stroke="white" stroke-width="3" paint-order="stroke" pointer-events="none">${esc(d.label[2])}</text>`).join('');
    }
    $('status').hidden = true;
    $('district').innerHTML = `<option value="${S.ags}">${esc(S.name)} (all districts)</option>` +
      S.districts.slice().sort((a, b) => a.name.localeCompare(b.name)).map(d => `<option value="${d.ags}">${esc(d.name)}</option>`).join('');
    update();
  }).catch(e => { delete cache[state]; $('status').hidden = false; $('status').textContent = 'The data could not be loaded (' + e.message + ').'; });
}

// Colours one map (truck-… or gdp-…) with data series k for year index i.
function paint(id, k, y, i, sel) {
  const m = S.metrics[k], star = y === S.latest ? '*' : '';
  const none = S.districts.every(d => S.values[d.ags][k][i] == null);
  const svg = $(id + '-map');
  for (const p of svg.querySelectorAll('path')) {
    const d = S.districts.find(x => x.ags === p.dataset.ags), v = S.values[d.ags][k][i];
    p.setAttribute('fill', colour(m, v));
    p.setAttribute('stroke', d.ags === sel ? '#ff0000' : '#666');
    p.setAttribute('stroke-width', d.ags === sel ? '2.5' : '0.6');
    p.firstChild.textContent = `${d.name}: ${v == null ? 'not published yet' : num(v, m.dec) + ' ' + m.unit}`;
    if (d.ags === sel) svg.insertBefore(p, svg.querySelector('text'));  // outline on top
  }
  $(id + '-title').textContent = `${m.label} ${y}${star}`;
  $(id + '-note').textContent = none
    ? `District GDP for ${y} is not published yet. The latest year is ${S.gdpLast}.`
    : `Per district in ${star ? `the latest 12 months (${S.window})` : y}, ${m.unit}.`;
  const b = m.breaks, f = v => num(v, v < 10 ? 1 : 0);
  const classes = none ? [[GREY, 'not published yet']] : m.colours.map((c, j) =>
    [c, j === 0 ? `under ${f(b[0])}` : j === b.length ? `${f(b[j - 1])} and more` : `${f(b[j - 1])} to ${f(b[j])}`]);
  $(id + '-legend').innerHTML = classes.map(([c, t]) =>
    `<span style="white-space:nowrap"><span style="background:${c};border:1px solid #999">&nbsp;&nbsp;&nbsp;&nbsp;</span> ${t}</span>`).join(' &nbsp; ');
}

function update() {
  const y = +$('year').value, k = $('metric').value, m = S.metrics[k], g = S.metrics.gdp, i = y - S.years[0];
  const star = y === S.latest ? '*' : '', sel = $('district').value;
  $('year-out').textContent = y + star;
  $('maps-title').textContent = `${S.name} districts, ${y}${star}`;
  paint('truck', k, y, i, sel);
  paint('gdp', 'gdp', y, i, sel);

  // all districts, largest truck value first
  const row = (ags, name, cell) => {
    const v = S.values[ags];
    return `<tr><${cell} align="left">${esc(name)}</${cell}>` +
      `<${cell} class="n">${num(v[k][i], m.dec)}</${cell}><${cell} class="n">${change(v[k + '_change'][i])}</${cell}>` +
      `<${cell} class="n">${num(v.gdp[i], g.dec)}</${cell}><${cell} class="n">${change(v.gdp_change[i])}</${cell}></tr>`;
  };
  const order = S.districts.slice().sort((a, c) => (S.values[c.ags][k][i] ?? -1) - (S.values[a.ags][k][i] ?? -1) || a.name.localeCompare(c.name));
  $('table').innerHTML =
    `<tr><th align="left">District</th><th class="n">${m.label} ${y}${star}<br>(${m.unit})</th><th class="n">Change vs.<br>${star ? 'Jan–Oct ' : ''}${y - 1}</th>` +
    `<th class="n">GDP ${y}${star}<br>(${g.unit})</th><th class="n">Change vs.<br>${y - 1}</th></tr>` +
    order.map(d => row(d.ags, d.name, 'td')).join('') + row(S.ags, `${S.name} (all districts)`, 'th');
  const r = S.corr[y];
  $('corr').textContent = r
    ? `Across the ${S.n} districts in ${y}, GDP correlates with truck toll-km at r = ${num(r.km, 2)} and with truck passages at r = ${num(r.pass, 2)}.`
    : `District GDP for ${y} is not published yet, so it cannot be compared with truck traffic.`;

  // one district, year by year; the year on the slider in bold
  const h = S.values[sel], M = S.metrics;
  $('history').innerHTML =
    `<tr><th>Year</th>${['km', 'pass', 'gdp'].map(q => `<th class="n">${M[q].label}<br>(${M[q].unit})</th>`).join('')}</tr>` +
    S.years.map((yy, j) => {
      const cells = [String(yy) + (yy === S.latest ? '*' : '')].concat(['km', 'pass', 'gdp'].map(q => num(h[q][j], M[q].dec)));
      return '<tr>' + cells.map((c, n) => `<td${n ? ' class="n"' : ''}>${yy === y ? `<b>${c}</b>` : c}</td>`).join('') + '</tr>';
    }).join('');
  drawCharts();
}

// Monthly (2019 on, from BALM) and daily (last 12 months, from the Lkw-Verkehrsportal)
// truck data for the chosen district. The monthly chart shades the year on the slider.
function drawCharts() {
  if (!window.Plotly) { $('month-chart').textContent = 'The chart library (Plotly) could not be loaded.'; return; }
  const k = $('metric').value, m = S.metrics[k], sel = $('district').value, y = +$('year').value;
  const name = sel === S.ags ? `${S.name} (all districts)` : S.districts.find(d => d.ags === sel).name;
  const font = {family: 'serif', size: 13, color: '#000'};
  const axis = {showline: true, linecolor: '#000', ticks: 'outside', gridcolor: '#ddd'};

  const mo = S.months, end = mo.at(-1);
  const [x0, x1] = y === S.latest ? [mo.at(-12) + '-01', end + '-28'] : [`${y}-01-01`, `${y}-12-31`];
  const events = [['2020-03-15', 'COVID-19 lockdown'], ['2024-07-01', 'Toll from 3.5 t']];
  $('month-title').textContent = `Monthly ${m.label.toLowerCase()}, ${month(mo[0])} to ${month(end)}: ${name}`;
  Plotly.react('month-chart', [{
    x: mo.map(s => s + '-01'), y: S.values[sel][k + '_month'], type: 'scatter', mode: 'lines+markers',
    line: {color: '#000', width: 1.5}, marker: {color: '#000', size: 3}, name: m.label,
    hovertemplate: `%{x|%b %Y}: %{y:,.2f} ${m.unit}<extra></extra>`,
  }], {
    font, margin: {l: 60, r: 20, t: 24, b: 30}, showlegend: false, hovermode: 'x',
    xaxis: {...axis, type: 'date', rangeslider: {visible: true, thickness: 0.08}},
    yaxis: {...axis, title: {text: m.unit}},
    shapes: [{type: 'rect', xref: 'x', yref: 'paper', x0, x1, y0: 0, y1: 1, fillcolor: '#ffff00', opacity: 0.35, line: {width: 0}, layer: 'below'},
      ...events.map(([d]) => ({type: 'line', xref: 'x', yref: 'paper', x0: d, x1: d, y0: 0, y1: 1, line: {color: '#ff0000', width: 1, dash: 'dot'}}))],
    annotations: events.map(([d, t]) => ({x: d, xref: 'x', y: 1, yref: 'paper', yanchor: 'bottom', text: t, showarrow: false, font: {...font, size: 11, color: '#ff0000'}})),
  }, PLOT);

  if (!DAILY) { $('day-title').textContent = 'Daily data: loading…'; return; }
  const key = [current, sel, k].join('|');
  if (key === dayKey) return;
  dayKey = key;
  const v = DAILY.regions[sel][k], t0 = Date.parse(DAILY.start + 'T00:00:00Z');
  const days = v.map((_, i) => new Date(t0 + i * 864e5).toISOString().slice(0, 10));
  const avg = v.map((_, i) => i < 6 ? null : v.slice(i - 6, i + 1).reduce((a, b) => a + b, 0) / 7);
  const unit = k === 'km' ? 'thousand km per day' : 'thousand passages per day';
  $('day-title').textContent = `Daily ${m.label.toLowerCase()}, ${day(days[0])} to ${day(days.at(-1))}: ${name}`;
  Plotly.react('day-chart', [
    {x: days, y: v.map(a => a / 1e3), type: 'scatter', mode: 'lines', name: 'Each day', line: {color: '#999', width: 1},
     hovertemplate: `%{x|%a %d %b %Y}: %{y:,.1f}<extra>each day</extra>`},
    {x: days, y: avg.map(a => a == null ? null : a / 1e3), type: 'scatter', mode: 'lines', name: 'Average of the last 7 days',
     line: {color: '#000', width: 2}, hovertemplate: `%{y:,.1f}<extra>7-day average</extra>`},
  ], {
    font, margin: {l: 60, r: 20, t: 10, b: 30}, hovermode: 'x unified',
    legend: {orientation: 'h', x: 0, y: 1.12},
    xaxis: {...axis, type: 'date', rangeslider: {visible: true, thickness: 0.08}},
    yaxis: {...axis, title: {text: unit}, rangemode: 'tozero'},
  }, PLOT);
}

$('year').addEventListener('input', () => S && update());
$('metric').addEventListener('change', () => S && update());
$('district').addEventListener('change', () => S && update());
$('state').addEventListener('change', () => { location.hash = $('state').value; });
document.querySelector('.maps').addEventListener('click', e => {
  const p = e.target.closest('path');
  if (!p || !S) return;
  $('district').value = p.dataset.ags === $('district').value ? S.ags : p.dataset.ags;
  update();
});
function route() {
  const state = location.hash.slice(1) === 'rheinland-pfalz' ? 'rheinland-pfalz' : 'saarland';
  $('state').value = state;
  loadState(state);
}
addEventListener('hashchange', route);
route();
}
