// Basic demo: a truck map with a GDP map to its right, a table and one district's history
// for the chosen state, truck data and year. Data: data/<state>.json (build_basic_site.py).
{
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);
const num = (v, d) => v == null ? '–' : v.toLocaleString('en-GB', {minimumFractionDigits: d, maximumFractionDigits: d});
const change = v => v == null ? '–' : (v > 0 ? '+' : '') + v.toFixed(1) + ' %';
const GREY = '#cccccc';
const cache = {};
let S = null;  // data of the state on screen

function colour(m, v) {
  if (v == null) return GREY;
  let i = 0;
  while (i < m.breaks.length && v >= m.breaks[i]) i++;
  return m.colours[i];
}

function loadState(state) {
  cache[state] ||= fetch(`data/${state}.json`).then(r => {
    if (!r.ok) throw new Error(`data/${state}.json: ${r.status}`);
    return r.json();
  });
  cache[state].then(data => {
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
    p.setAttribute('stroke', d.ags === sel ? '#000' : '#666');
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
