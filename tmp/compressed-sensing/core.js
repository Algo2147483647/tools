/* Shared numerical engine: browser, worker and Node. No external dependencies. */
(function (root) {
  'use strict';
  const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
  const norm = a => Math.sqrt(dot(a, a));
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const mv = (A, x) => A.map(row => dot(row, x));
  function mtv(A, x) {
    const out = Array(A[0].length).fill(0);
    for (let i = 0; i < A.length; i++) for (let j = 0; j < out.length; j++) out[j] += A[i][j] * x[i];
    return out;
  }
  function random(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const gaussian = rng => Math.sqrt(-2 * Math.log(Math.max(rng(), 1e-15))) * Math.cos(2 * Math.PI * rng());
  function shuffle(n, rng) {
    const a = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  function validate(c) {
    const out = { n: 128, m: 48, k: 8, seed: 42, basis: 'identity', matrix: 'gaussian', snr: 40, noise: false, lambda: 0.01, iterations: 400, tolerance: 1e-7, ...c };
    for (const [key, min, max] of [['n', 16, 512], ['m', 1, out.n], ['k', 1, out.n], ['seed', 0, 4294967295], ['iterations', 10, 2000]]) {
      if (!Number.isInteger(out[key]) || out[key] < min || out[key] > max) throw new Error(`${key} 必须是 ${min}–${max} 之间的整数`);
    }
    for (const [key, min, max] of [['snr', 0, 80], ['lambda', 0, 1], ['tolerance', 1e-12, 0.01]]) {
      if (!Number.isFinite(out[key]) || out[key] < min || out[key] > max) throw new Error(`${key} 超出允许范围`);
    }
    if (!['identity', 'dct'].includes(out.basis) || !['gaussian', 'bernoulli', 'sampling'].includes(out.matrix)) throw new Error('不支持的稀疏基或测量矩阵');
    if (typeof out.noise !== 'boolean') throw new Error('noise 必须为布尔值');
    return out;
  }
  function basisMatrix(n) {
    return Array.from({ length: n }, (_, t) => Array.from({ length: n }, (_, j) => Math.sqrt((j === 0 ? 1 : 2) / n) * Math.cos(Math.PI * (t + 0.5) * j / n)));
  }
  function createProblem(input, customSignal) {
    const config = validate(input), { n, m, k, seed, basis, matrix } = config;
    const rng = random(seed), psi = basis === 'dct' ? basisMatrix(n) : null;
    let alpha = Array(n).fill(0), x;
    if (customSignal) {
      if (!Array.isArray(customSignal) || customSignal.length !== n || customSignal.some(v => !Number.isFinite(v) || Math.abs(v) > 1e6)) throw new Error('导入信号必须是 N 个有限实数，幅值不超过 10⁶');
      if (norm(customSignal) < 1e-12) throw new Error('信号不能全为零');
      x = customSignal.slice(); alpha = psi ? mtv(psi, x) : x.slice();
    } else {
      for (const j of shuffle(n, rng).slice(0, k)) alpha[j] = (rng() < 0.5 ? -1 : 1) * (0.5 + rng());
      x = psi ? mv(psi, alpha) : alpha.slice();
    }
    // Separate streams keep the measurement design independent of signal generation.
    const matrixRng = random((seed ^ 0x9e3779b9) >>> 0);
    const selected = shuffle(n, matrixRng).slice(0, m);
    const phi = Array.from({ length: m }, (_, i) => Array.from({ length: n }, (_, j) =>
      matrix === 'gaussian' ? gaussian(matrixRng) / Math.sqrt(m) : matrix === 'bernoulli' ? (matrixRng() < 0.5 ? -1 : 1) / Math.sqrt(m) : (j === selected[i] ? Math.sqrt(n / m) : 0)));
    const A = psi ? phi.map(row => mtv(psi, row)) : phi.map(row => row.slice());
    const cleanY = mv(phi, x), noise = Array(m).fill(0);
    if (config.noise && norm(cleanY) > 0) {
      const noiseRng = random((seed ^ 0x85ebca6b) >>> 0);
      for (let i = 0; i < m; i++) noise[i] = gaussian(noiseRng);
      const scale = norm(cleanY) * 10 ** (-config.snr / 20) / norm(noise);
      for (let i = 0; i < m; i++) noise[i] *= scale;
    }
    return { config, x, alpha, phi, A, psi, cleanY, y: cleanY.map((v, i) => v + noise[i]), noise, imported: !!customSignal };
  }
  const soft = (x, t) => Math.sign(x) * Math.max(Math.abs(x) - t, 0);
  const relativeError = (x, truth) => norm(sub(x, truth)) / Math.max(norm(truth), 1e-15);
  function metrics(problem, alpha) {
    const x = problem.psi ? mv(problem.psi, alpha) : alpha.slice();
    const rel = relativeError(x, problem.x);
    const threshold = Math.max(...problem.alpha.map(Math.abs)) * 0.01;
    const truth = problem.alpha.map(v => Math.abs(v) > threshold), predicted = alpha.map(v => Math.abs(v) > threshold);
    const tp = truth.filter((v, i) => v && predicted[i]).length;
    const denom = truth.filter(Boolean).length + predicted.filter(Boolean).length;
    return { x, relativeError: rel, rmse: norm(sub(x, problem.x)) / Math.sqrt(x.length), snr: rel < 1e-15 ? null : -20 * Math.log10(rel), supportF1: denom ? 2 * tp / denom : 1, residual: norm(sub(mv(problem.A, alpha), problem.y)) / Math.max(norm(problem.y), 1e-15) };
  }
  function recover(problem, algorithm, options = {}) {
    if (!['omp', 'ista', 'fista'].includes(algorithm)) throw new Error('未知重建算法');
    const started = performance.now(), { A, y, config: c } = problem, n = c.n;
    const correlation = mtv(A, y), lambda = c.lambda * Math.max(...correlation.map(Math.abs));
    let alpha = Array(n).fill(0), history = [], status = '达到迭代上限', completed = 0;
    const record = () => {
      if (options.history === false) return;
      const residual = sub(mv(A, alpha), y);
      history.push({ iteration: history.length, residual: norm(residual) / Math.max(norm(y), 1e-15), error: relativeError(alpha, problem.alpha), objective: 0.5 * dot(residual, residual) + (algorithm === 'omp' ? 0 : lambda * alpha.reduce((s, v) => s + Math.abs(v), 0)) });
    };
    record();
    if (algorithm === 'omp') {
      const support = [], Q = [], R = [], banned = new Set();
      let residual = y.slice();
      for (let iter = 0; iter < Math.min(c.k, c.m); iter++) {
        if (norm(residual) <= c.tolerance * Math.max(norm(y), 1e-15)) { status = '残差收敛'; break; }
        const corr = mtv(A, residual); let index = -1, score = 1e-14;
        // Standard OMP: maximize absolute correlation with the residual.
        for (let j = 0; j < n; j++) if (!banned.has(j) && Math.abs(corr[j]) > score) { index = j; score = Math.abs(corr[j]); }
        if (index < 0) { status = '无可用相关原子'; break; }
        banned.add(index);
        const v = A.map(row => row[index]), r = [];
        // Twice-reorthogonalized modified Gram–Schmidt avoids normal equations.
        for (let pass = 0; pass < 2; pass++) for (let j = 0; j < Q.length; j++) {
          const value = dot(Q[j], v); r[j] = (r[j] || 0) + value;
          for (let i = 0; i < v.length; i++) v[i] -= value * Q[j][i];
        }
        const length = norm(v);
        if (length < 1e-12) { iter--; continue; }
        r.push(length); R.push(r); Q.push(v.map(z => z / length)); support.push(index);
        const weights = Q.map(q => dot(q, y));
        for (let i = weights.length - 1; i >= 0; i--) {
          for (let j = i + 1; j < weights.length; j++) weights[i] -= R[j][i] * weights[j];
          weights[i] /= R[i][i];
        }
        alpha = Array(n).fill(0); support.forEach((j, i) => { alpha[j] = weights[i]; });
        residual = sub(mv(A, alpha), y); completed++; record(); status = '达到稀疏度上限';
      }
    } else {
      let z = alpha.slice(), t = 1, stable = 0;
      let L = options.lipschitz;
      if (!Number.isFinite(L) || L <= 0) {
        let v = Array.from({ length: n }, (_, i) => Math.sin(i + 1));
        for (let i = 0; i < 20; i++) { const w = mtv(A, mv(A, v)), l = norm(w); v = l ? w.map(a => a / l) : v; }
        L = Math.max(dot(v, mtv(A, mv(A, v))) * 1.05, 1e-8);
      }
      for (let iter = 0; iter < c.iterations; iter++) {
        const residual = sub(mv(A, z), y), gradient = mtv(A, residual), fz = 0.5 * dot(residual, residual);
        let next;
        for (let bt = 0; bt < 60; bt++) {
          next = z.map((value, i) => soft(value - gradient[i] / L, lambda / L));
          const d = sub(next, z), rn = sub(mv(A, next), y);
          if (0.5 * dot(rn, rn) <= fz + dot(gradient, d) + 0.5 * L * dot(d, d) + 1e-12 * Math.max(1, fz)) break;
          L *= 2;
          if (bt === 59) throw new Error('回溯步长未收敛');
        }
        const old = alpha; alpha = next; completed++; record();
        const tn = (1 + Math.sqrt(1 + 4 * t * t)) / 2;
        z = algorithm === 'fista' ? alpha.map((value, i) => value + (t - 1) / tn * (value - old[i])) : alpha.slice(); t = tn;
        // Check proximal-gradient stationarity at the actual iterate, not momentum.
        const grad = mtv(A, sub(mv(A, alpha), y));
        const pg = alpha.map((value, i) => (value - soft(value - grad[i] / L, lambda / L)) * L);
        stable = norm(pg) <= c.tolerance * Math.max(1, norm(correlation)) ? stable + 1 : 0;
        if (stable >= 3) { status = '近端梯度收敛'; break; }
      }
    }
    return { algorithm, alpha, ...(options.coefficientsOnly ? {} : metrics(problem, alpha)), history, iterations: completed, elapsedMs: performance.now() - started, status, lambda: algorithm === 'omp' ? null : lambda };
  }
  const api = { validate, random, norm, dot, mv, mtv, sub, basisMatrix, createProblem, recover, metrics, relativeError };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CS = api;
})(typeof self !== 'undefined' ? self : globalThis);
