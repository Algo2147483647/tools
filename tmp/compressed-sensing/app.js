'use strict';
const $ = id => document.getElementById(id);
const names = { omp: 'OMP', ista: 'ISTA', fista: 'FISTA' };
const colors = { omp: '#087f83', ista: '#8872ba', fista: '#d77c40' };
const defaults = CS.validate({});
const state = { problem: null, results: [], selected: 'omp', signal: null, worker: null, busy: false, cancelled: false, sweep: null, reject: null };
function status(text, kind = '') { $('status').textContent = text; $('status').className = `status ${kind}`; }
function config() {
  return CS.validate({ n: +$('n').value, m: +$('m').value, k: +$('k').value, seed: +$('seed').value, basis: $('basis').value, matrix: $('matrix').value, noise: $('noise').checked, snr: +$('snr').value, lambda: +$('lambda').value, iterations: +$('iterations').value });
}
function setConfig(c) {
  if (![...$('n').options].some(o => +o.value === c.n)) $('n').add(new Option(String(c.n), String(c.n)));
  $('n').value = c.n; $('k').max = c.n; $('m').max = c.n;
  for (const key of ['m', 'k', 'seed', 'basis', 'matrix', 'snr', 'lambda', 'iterations']) $(key).value = c[key];
  $('noise').checked = c.noise; sync();
}
function sync() {
  const n = +$('n').value;
  for (const key of ['k', 'm']) { $(key).max = n; $(key).value = Math.min(+$(key).value, n); $(`${key}-out`).value = $(key).value; }
  $('snr-out').value = $('snr').value; $('snr').disabled = !$('noise').checked || state.busy;
  $('sampling-fill').style.width = `${+$('m').value / n * 100}%`;
  $('sampling-caption').textContent = `采样率 ${(+$('m').value / n * 100).toFixed(1)}% · 保留 ${$('m').value} / ${n} 个测量`;
  $('signal-source').textContent = state.signal ? `已导入 ${state.signal.length} 个信号采样点；K 作为 OMP 上限。` : '自动生成 K 个非零系数。';
  $('clear-import').hidden = !state.signal;
  $('new-seed').textContent = state.signal ? '更换采样种子' : '换一个信号';
}
function setBusy(busy) {
  state.busy = busy;
  document.querySelectorAll('.sidebar input, .sidebar select, .sidebar button, #run-sweep').forEach(el => { el.disabled = busy; });
  $('cancel').hidden = !busy; $('cancel').disabled = false; sync();
}
const delay = () => new Promise(resolve => setTimeout(resolve, 0));
async function fallback(data) {
  await delay();
  if (state.cancelled) throw new Error('已取消');
  if (data.type === 'run') {
    const problem = CS.createProblem(data.config, data.signal), results = [];
    for (const name of data.algorithms) { await delay(); if (state.cancelled) throw new Error('已取消'); results.push(CS.recover(problem, name)); }
    return { problem, results };
  }
  const rows = [];
  for (const rate of [0.125, 0.25, 0.375, 0.5, 0.625, 0.75]) {
    const errors = [], m = Math.max(1, Math.round(data.config.n * rate));
    for (let trial = 0; trial < 3; trial++) {
      await delay(); if (state.cancelled) throw new Error('已取消');
      errors.push(CS.recover(CS.createProblem({ ...data.config, m, seed: (data.config.seed + trial) >>> 0 }, data.signal), data.algorithm).relativeError);
      status(`采样率实验：${rows.length * 3 + trial + 1} / 18 次重建…`);
    }
    rows.push({ rate, m, errors, meanError: errors.reduce((a, b) => a + b, 0) / 3, success: errors.filter(e => e < 0.05).length / 3 });
  }
  return { rows };
}
function compute(data) {
  if (location.protocol === 'file:' || !window.Worker) return fallback(data);
  return new Promise((resolve, reject) => {
    const worker = new Worker('worker.js'); state.worker = worker; state.reject = reject;
    worker.onmessage = ({ data: response }) => {
      if (response.type === 'progress') return status(`采样率实验：${response.completed} / ${response.total} 次重建…`);
      worker.terminate(); state.worker = null; state.reject = null;
      if (response.type === 'error') reject(new Error(response.message)); else resolve(response);
    };
    worker.onerror = event => { event.preventDefault(); worker.terminate(); state.worker = null; state.reject = null; fallback(data).then(resolve, reject); };
    worker.postMessage(data);
  });
}
function number(value) { return value === 0 ? '0' : value < 0.001 ? value.toExponential(2) : value.toFixed(4); }
function snrText(result) { return result.snr === null ? '∞ dB' : `${result.snr.toFixed(1)} dB`; }
function chart(id, series, options = {}) {
  const width = Math.max($(id).clientWidth, 280), height = $(id).clientHeight || 210;
  const pad = { l: 51, r: 13, t: 16, b: 30 }, w = width - pad.l - pad.r, h = height - pad.t - pad.b;
  const all = series.flatMap(s => s.values).filter(Number.isFinite);
  let min = options.min ?? Math.min(0, ...all), max = options.max ?? Math.max(0, ...all);
  if (max - min < 1e-12) { min -= 1; max += 1; }
  if (!options.fixed) { const gap = (max - min) * .1; min -= gap; max += gap; }
  const length = Math.max(...series.map(s => s.values.length));
  const x = i => pad.l + i / Math.max(length - 1, 1) * w, y = v => pad.t + (max - v) / (max - min) * h;
  let svg = `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${options.label || '实验图表'}"><title>${options.label || '实验图表'}</title>`;
  for (let i = 0; i < 5; i++) {
    const value = min + (max - min) * i / 4, yy = y(value);
    const label = options.percent ? `${Math.round(value * 100)}%` : options.log ? `10^${value.toFixed(0)}` : Math.abs(value) >= 1000 ? value.toExponential(0) : value.toFixed(1);
    svg += `<line x1="${pad.l}" x2="${width - pad.r}" y1="${yy}" y2="${yy}" stroke="#e8edef"/><text x="${pad.l - 9}" y="${yy + 4}" text-anchor="end">${label}</text>`;
  }
  for (let i = 0; i < 5; i++) { const index = Math.round((length - 1) * i / 4); svg += `<text x="${x(index)}" y="${height - 6}" text-anchor="middle">${options.xLabels ? options.xLabels[index] : index}</text>`; }
  for (const s of series) {
    if (options.stems) {
      svg += `<path d="${s.values.map((v, i) => `M${x(i).toFixed(2)},${y(0).toFixed(2)}V${y(v).toFixed(2)}`).join(' ')}" fill="none" stroke="${s.color}" stroke-width="${s.dashed ? 1.5 : 2.5}" opacity="${s.dashed ? 1 : .5}"/>`;
      svg += s.values.map((v, i) => Math.abs(v) > 1e-8 ? `<circle cx="${x(i)}" cy="${y(v)}" r="2.3" fill="${s.color}"><title>索引 ${i}：${v.toPrecision(5)}</title></circle>` : '').join('');
    } else svg += `<path d="${s.values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(2)},${y(v).toFixed(2)}`).join(' ')}" fill="none" stroke="${s.color}" stroke-width="1.8" ${s.dashed ? 'stroke-dasharray="6 4"' : ''}/>`;
  }
  $(id).innerHTML = svg + '</svg>';
}
function drawMatrix(phi) {
  const canvas = $('matrix-chart'), ctx = canvas.getContext('2d'); canvas.width = phi[0].length; canvas.height = phi.length;
  const max = Math.max(...phi.map(row => Math.max(...row.map(Math.abs))), 1e-12);
  const data = ctx.createImageData(canvas.width, canvas.height);
  phi.forEach((row, i) => row.forEach((value, j) => {
    const weight = Math.min(1, Math.abs(value) / max * 1.6), color = value >= 0 ? [8, 127, 131] : [215, 124, 64], offset = (i * canvas.width + j) * 4;
    for (let k = 0; k < 3; k++) data.data[offset + k] = 249 + (color[k] - 249) * weight;
    data.data[offset + 3] = 255;
  })); ctx.putImageData(data, 0, 0);
}
function render() {
  if (!state.problem || $('panel-reconstruction').hidden) return;
  const p = state.problem, result = state.results.find(r => r.algorithm === state.selected) || state.results[0];
  $('metric-error').textContent = number(result.relativeError); $('metric-snr').textContent = snrText(result); $('metric-f1').textContent = `${(result.supportF1 * 100).toFixed(1)}%`; $('metric-time').textContent = `${result.elapsedMs.toFixed(1)} ms`;
  $('metric-iterations').textContent = `${result.iterations} 次迭代 · ${names[result.algorithm]}`;
  $('experiment-label').textContent = `N ${p.config.n} / M ${p.config.m} / K ${p.config.k}`;
  $('basis-tag').textContent = p.config.basis === 'dct' ? 'DCT 基' : '标准基'; $('algorithm-tag').innerHTML = state.results.map(r => `<span style="color:${colors[r.algorithm]}">${names[r.algorithm]}</span>`).join(' / ');
  $('measure-tag').textContent = `${p.config.m} 次测量`; $('matrix-tag').textContent = `${p.config.m} × ${p.config.n}`;
  $('signal-summary').textContent = `采样率 ${(p.config.m / p.config.n * 100).toFixed(1)}% · ${names[result.algorithm]} · seed ${p.config.seed}`;
  chart('signal-chart', [{ values: p.x, color: '#087f83' }, { values: result.x, color: '#d77c40', dashed: true }], { label: '原始信号与重建信号' });
  chart('coeff-chart', [{ values: p.alpha, color: '#087f83' }, { values: result.alpha, color: '#d77c40', dashed: true }], { stems: true, label: '原始和重建稀疏系数' });
  chart('convergence-chart', state.results.map(r => ({ values: r.history.map(h => Math.log10(Math.max(h.error, 1e-12))), color: colors[r.algorithm] })), { log: true, min: -12, max: 1, fixed: true, label: '各算法相对重建误差，OMP 青色、ISTA 紫色、FISTA 橙色' });
  chart('measurement-chart', [{ values: p.y, color: '#587a91' }], { stems: true, label: '测量向量' }); drawMatrix(p.phi);
  $('results-body').innerHTML = state.results.map(r => `<tr data-result="${r.algorithm}" class="${result.algorithm === r.algorithm ? 'selected' : ''}"><td><button aria-label="查看 ${names[r.algorithm]} 结果" style="color:${colors[r.algorithm]}">${names[r.algorithm]}</button></td><td>${number(r.relativeError)}</td><td>${snrText(r)}</td><td>${(r.supportF1 * 100).toFixed(1)}%</td><td>${r.iterations}</td><td>${r.elapsedMs.toFixed(1)} ms</td><td>${r.status}</td></tr>`).join('');
}
async function run(compare = false) {
  if (state.busy) return;
  try {
    if (!$('controls').reportValidity()) return;
    const c = config(); state.cancelled = false; setBusy(true); status(compare ? '正在使用相同测量数据对比三种算法…' : '正在生成测量并重建信号…');
    const response = await compute({ type: 'run', config: c, signal: state.signal, algorithms: compare ? ['omp', 'ista', 'fista'] : [$('algorithm').value] });
    if (state.cancelled) return;
    state.problem = response.problem; state.results = response.results; state.selected = $('algorithm').value; render();
    let message = `实验完成 · seed ${c.seed} · ${compare ? '已完成三种算法对比' : names[state.selected]}`;
    if (c.matrix === 'sampling' && c.basis === 'identity') message += '。注意：随机时域采样不能恢复未观测的脉冲。';
    else if (c.m < c.k) message += '。测量数小于给定稀疏度，恢复可能失败。';
    status(message);
  } catch (error) { status(error.message, error.message === '已取消' ? '' : 'error'); }
  finally { setBusy(false); }
}
function renderSweep() {
  if (!state.sweep || $('panel-sweep').hidden) return;
  const { rows, config: c, algorithm } = state.sweep;
  chart('sweep-chart', [{ values: rows.map(r => r.success), color: '#087f83' }], { min: 0, max: 1, fixed: true, percent: true, xLabels: rows.map(r => `${(r.m / c.n * 100).toFixed(1)}%`), label: '横轴采样率，纵轴恢复成功率' });
  $('sweep-meta').textContent = `${names[algorithm]} · N=${c.n} · K=${c.k} · ${c.basis === 'dct' ? 'DCT 基' : '标准基'} · ${c.matrix} · ${c.noise ? c.snr + ' dB 测量噪声' : '无噪声'} · 种子 ${c.seed} 起连续 3 个（32 位循环） · 横轴：实际 M/N，纵轴：成功率`;
  $('sweep-body').innerHTML = rows.map(r => `<tr><td>${(r.m / c.n * 100).toFixed(1)}%</td><td>${r.m}</td><td>${number(r.meanError)}</td><td>${r.errors.filter(e => e < .05).length} / 3</td></tr>`).join('');
}
function download(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type })), a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
$('controls').addEventListener('submit', e => { e.preventDefault(); run(); });
$('compare').onclick = () => run(true);
$('cancel').onclick = () => { state.cancelled = true; if (state.worker) { state.worker.terminate(); state.worker = null; state.reject?.(new Error('已取消')); state.reject = null; } status('正在取消…'); };
$('controls').addEventListener('input', e => { if (e.target.id === 'n' && state.signal) { state.signal = null; } sync(); status('配置已修改，点击“运行重建”更新结果；当前图表保留上次实验。', 'pending'); });
$('algorithm').onchange = () => { if (state.results.some(r => r.algorithm === $('algorithm').value)) { state.selected = $('algorithm').value; render(); } };
$('new-seed').onclick = () => { const bytes = new Uint32Array(1); crypto.getRandomValues(bytes); $('seed').value = bytes[0]; run(); };
$('reset').onclick = () => { state.signal = null; setConfig(defaults); $('algorithm').value = 'omp'; $('preset').value = 'classic'; run(true); };
$('clear-import').onclick = () => { state.signal = null; sync(); run(); };
$('preset').onchange = () => {
  state.signal = null;
  const choices = { classic: {}, frequency: { basis: 'dct', m: 56, k: 6 }, noisy: { noise: true, snr: 20, m: 64, lambda: .025 }, undersampled: { m: 16, k: 16 } };
  setConfig({ ...defaults, ...choices[$('preset').value] }); run(true);
};
document.querySelectorAll('[data-tab]').forEach(button => { button.onclick = () => {
  document.querySelectorAll('[data-tab]').forEach(b => { const selected = b === button; b.classList.toggle('active', selected); b.setAttribute('aria-pressed', selected); $(`panel-${b.dataset.tab}`).hidden = !selected; }); render(); renderSweep();
}; });
$('results-body').onclick = e => { const row = e.target.closest('[data-result]'); if (row) { state.selected = row.dataset.result; render(); } };
$('run-sweep').onclick = async () => {
  if (state.busy) return;
  try {
    if (!$('controls').reportValidity()) return;
    const c = config(), algorithm = $('algorithm').value; state.cancelled = false; setBusy(true); status('采样率实验：0 / 18 次重建…');
    const response = await compute({ type: 'sweep', config: c, algorithm, signal: state.signal });
    if (!state.cancelled) { state.sweep = { config: c, algorithm, importedSignal: state.signal?.slice() || null, rows: response.rows }; renderSweep(); status('采样率实验完成，18 次重建结果已汇总。'); }
  } catch (error) { status(error.message, error.message === '已取消' ? '' : 'error'); } finally { setBusy(false); }
};
$('export-json').onclick = () => {
  if (!state.problem) return status('请先运行一次重建。', 'pending');
  const p = state.problem;
  download(`cs-lab-${p.config.seed}.json`, JSON.stringify({ schemaVersion: 1, createdAt: new Date().toISOString(), config: p.config, originalSignal: p.x, coefficients: p.alpha, measurementMatrix: p.phi, measurements: p.y, noise: p.noise, results: state.results, sweep: state.sweep }, null, 2), 'application/json');
  status('已导出上次完成的实验快照。');
};
$('export-csv').onclick = () => {
  if (!state.problem) return status('请先运行一次重建。', 'pending');
  const r = state.results.find(r => r.algorithm === state.selected) || state.results[0];
  download(`cs-lab-${r.algorithm}-${state.problem.config.seed}.csv`, 'index,original,reconstructed,error\n' + state.problem.x.map((v, i) => `${i},${v},${r.x[i]},${r.x[i] - v}`).join('\n'), 'text/csv;charset=utf-8');
};
$('import-button').onclick = () => $('import-file').click();
$('import-file').onchange = async () => {
  const file = $('import-file').files[0]; if (!file) return;
  try {
    if (file.size > 16 * 1024 * 1024) throw new Error('文件不能超过 16 MB');
    const text = (await file.text()).replace(/^\uFEFF/, '').trim(); let values, c = config();
    if (file.name.toLowerCase().endsWith('.json')) {
      const data = JSON.parse(text);
      if (Array.isArray(data)) values = data;
      else { if (!data || typeof data !== 'object') throw new Error('JSON 格式无效'); c = CS.validate(data.config || c); values = data.originalSignal; }
    } else {
      const lines = text.split(/\r?\n/).filter(line => line.trim()), header = lines[0]?.split(',').map(v => v.trim().toLowerCase());
      if (header?.includes('original')) { const col = header.indexOf('original'); values = lines.slice(1).map(line => { const value = line.split(',')[col]?.trim(); return value ? Number(value) : NaN; }); }
      else { values = lines.flatMap(line => line.trim().split(/[\s,;]+/)).map(Number); }
    }
    if (!Array.isArray(values) || values.length < 16 || values.length > 512 || values.some(v => typeof v !== 'number' || !Number.isFinite(v) || Math.abs(v) > 1e6) || CS.norm(values) < 1e-12) throw new Error('请导入 16–512 个有限实数（幅值 ≤ 10⁶），且不能全为零。');
    c = CS.validate({ ...c, n: values.length, m: Math.min(c.m, values.length), k: Math.min(c.k, values.length) });
    state.signal = values; setConfig(c); await run(true);
  } catch (error) { status(`导入失败：${error.message}`, 'error'); } finally { $('import-file').value = ''; }
};
let resizeTimer; window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { render(); renderSweep(); }, 100); });
sync(); run(true);
