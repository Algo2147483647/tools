'use strict';
const assert = require('assert').strict;
const CS = require('../core.js');
let count = 0;
function test(name, fn) { fn(); count++; console.log(`PASS ${name}`); }
function close(a, b, tolerance = 1e-9) { assert.ok(Math.abs(a - b) < tolerance, `${a} != ${b}`); }
test('DCT is orthonormal and signal synthesis matches sensing model', () => {
  const basis = CS.basisMatrix(32);
  for (let i = 0; i < 32; i++) for (let j = 0; j < 32; j++) close(CS.dot(basis.map(r => r[i]), basis.map(r => r[j])), i === j ? 1 : 0);
  for (const matrix of ['gaussian', 'bernoulli', 'sampling']) {
    const p = CS.createProblem({ n: 32, m: 20, k: 3, basis: 'dct', matrix });
    assert.ok(CS.norm(CS.sub(CS.mv(p.A, p.alpha), CS.mv(p.phi, p.x))) < 1e-12);
  }
});
test('seed reproduces signal, matrix and exact measurement noise ratio', () => {
  const a = CS.createProblem({ noise: true, snr: 23 }), b = CS.createProblem({ noise: true, snr: 23 });
  assert.deepEqual(a, b); close(20 * Math.log10(CS.norm(a.cleanY) / CS.norm(a.noise)), 23);
  assert.notDeepEqual(a.x, CS.createProblem({ seed: 43 }).x);
});
test('OMP recovers noiseless sparse signals in both bases across seeds', () => {
  for (const basis of ['identity', 'dct']) for (const matrix of ['gaussian', 'bernoulli']) for (const seed of [1, 42, 108]) {
    const p = CS.createProblem({ n: 64, m: 48, k: 4, basis, matrix, seed });
    const r = CS.recover(p, 'omp'); assert.ok(r.relativeError < 1e-10, `${basis}/${matrix}/${seed}: ${r.relativeError}`); close(r.supportF1, 1);
  }
});
test('ISTA and FISTA match analytical soft-threshold solution for orthogonal sensing', () => {
  const p = CS.createProblem({ n: 32, m: 32, k: 5, matrix: 'sampling', lambda: .1, iterations: 1000 });
  const lambda = .1 * Math.max(...p.alpha.map(Math.abs));
  const expected = p.alpha.map(v => Math.sign(v) * Math.max(0, Math.abs(v) - lambda));
  for (const algorithm of ['ista', 'fista']) assert.ok(CS.norm(CS.sub(CS.recover(p, algorithm).alpha, expected)) < 1e-6);
});
test('iterative solvers reduce LASSO objective; ISTA objective is monotone', () => {
  const p = CS.createProblem({ n: 64, m: 40, k: 4, lambda: .01, iterations: 600 });
  for (const algorithm of ['ista', 'fista']) {
    const r = CS.recover(p, algorithm);
    assert.ok(r.relativeError < .08); assert.ok(r.history.at(-1).objective < r.history[0].objective / 10);
    assert.ok(r.alpha.every(Number.isFinite));
    if (algorithm === 'ista') for (let i = 1; i < r.history.length; i++) assert.ok(r.history[i].objective <= r.history[i - 1].objective + 1e-10);
  }
});
test('rank-deficient and zero observation problems stay finite', () => {
  const signal = Array(16).fill(0); signal[3] = 1;
  let found = false;
  for (let seed = 0; seed < 20; seed++) {
    const p = CS.createProblem({ n: 16, m: 1, k: 16, matrix: 'sampling', seed }, signal);
    if (CS.norm(p.y) === 0) { found = true; for (const algorithm of ['omp', 'ista', 'fista']) { const r = CS.recover(p, algorithm); assert.ok(r.alpha.every(Number.isFinite)); close(r.relativeError, 1); } break; }
  }
  assert.ok(found);
});
test('imported signal recreates the identical measurements', () => {
  const p = CS.createProblem({ basis: 'dct', noise: true });
  const q = CS.createProblem(p.config, p.x); assert.deepEqual(q.phi, p.phi); assert.deepEqual(q.y, p.y);
  assert.ok(CS.norm(CS.sub(q.alpha, p.alpha)) < 1e-12);
});
test('invalid and extreme configuration values are rejected', () => {
  for (const c of [{ n: 513 }, { m: 129 }, { k: 0 }, { iterations: Infinity }, { seed: -1 }, { noise: 'true' }, { lambda: NaN }, { matrix: 'unknown' }]) assert.throws(() => CS.createProblem(c));
  assert.throws(() => CS.createProblem({}, Array(128).fill(0)));
  assert.throws(() => CS.createProblem({}, Array(128).fill(Infinity)));
  assert.throws(() => CS.recover(CS.createProblem({}), 'unknown'));
});
console.log(`\n${count} numerical tests passed.`);
