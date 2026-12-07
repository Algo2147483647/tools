importScripts('core.js');
self.onmessage = ({ data }) => {
  try {
    if (data.type === 'run') {
      const problem = CS.createProblem(data.config, data.signal);
      const results = data.algorithms.map(name => CS.recover(problem, name));
      self.postMessage({ type: 'result', problem, results });
    } else {
      const rows = [];
      for (const rate of [0.125, 0.25, 0.375, 0.5, 0.625, 0.75]) {
        const errors = [];
        for (let trial = 0; trial < 3; trial++) {
          const config = { ...data.config, m: Math.max(1, Math.round(data.config.n * rate)), seed: (data.config.seed + trial) >>> 0 };
          errors.push(CS.recover(CS.createProblem(config, data.signal), data.algorithm).relativeError);
          self.postMessage({ type: 'progress', completed: rows.length * 3 + trial + 1, total: 18 });
        }
        rows.push({ rate, m: Math.round(data.config.n * rate), errors, meanError: errors.reduce((a, b) => a + b, 0) / 3, success: errors.filter(e => e < 0.05).length / 3 });
      }
      self.postMessage({ type: 'sweep', rows });
    }
  } catch (error) { self.postMessage({ type: 'error', message: error.message }); }
};
