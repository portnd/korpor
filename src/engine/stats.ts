export const sigmoid = (x: number): number => 1 / (1 + Math.exp(-x));

/** Standard normal CDF (Abramowitz & Stegun 7.1.26, absolute error below 1.5e-7). */
export function normalCdf(z: number): number {
  const t = 1 / (1 + 0.3275911 * (Math.abs(z) / Math.SQRT2));
  const poly = ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t;
  const tail = (poly * Math.exp((-z * z) / 2)) / 2;
  return z > 0 ? 1 - tail : tail;
}

/** E[sigmoid(x)] for x ~ N(mean, variance), by the usual probit matching. */
export const expectedSigmoid = (mean: number, variance: number): number =>
  sigmoid(mean / Math.sqrt(1 + (Math.PI * variance) / 8));

const LANCZOS = [676.5203681218851, -1259.1392167224028, 771.3234287776531, -176.6150291621406, 12.507343278686905, -0.13857109526572012, 9.984369578019572e-6, 1.5056327351493116e-7];
export function logGamma(x: number): number {
  if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - logGamma(1 - x);
  const y = x - 1;
  const t = y + 7.5;
  const s = LANCZOS.reduce((a, g, i) => a + g / (y + i + 1), 0.9999999999998099);
  return 0.5 * Math.log(2 * Math.PI) + (y + 0.5) * Math.log(t) - t + Math.log(s);
}

/** Distribution of a count out of n when its share is Beta(a, b). Returns P(0..n). */
export function betaBinomial(n: number, a: number, b: number): number[] {
  const lb = (x: number, y: number): number => logGamma(x) + logGamma(y) - logGamma(x + y);
  return Array.from({ length: n + 1 }, (_, k) =>
    Math.exp(logGamma(n + 1) - logGamma(k + 1) - logGamma(n - k + 1) + lb(k + a, n - k + b) - lb(a, b)));
}

export function quantile(pmf: readonly number[], q: number): number {
  let total = 0;
  for (let k = 0; k < pmf.length; k++) {
    total += pmf[k] ?? 0;
    if (total >= q - 1e-12) return k;
  }
  return pmf.length - 1;
}
