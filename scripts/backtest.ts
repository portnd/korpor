import { CLAIMS } from '../src/content/claims.ts';
import { backtest, forecast, redesignRisk } from '../src/engine/forecast.ts';
const f = forecast(CLAIMS, 2570);
for (const [s, topics] of Object.entries(f)) { console.log(s); for (const t of topics) console.log('  ', t.topic.padEnd(17), t.mean.toFixed(1).padStart(5), `${t.low}-${t.high}`, `sd ${Math.sqrt(t.variance).toFixed(1)}`); }
console.log('redesign risk', redesignRisk(CLAIMS, 2570).toFixed(3));
console.table(backtest(CLAIMS).map((r) => ({ ...r, model: r.model.toFixed(2), lastPaper: r.lastPaper.toFixed(2), equal: r.equal.toFixed(2), covered: `${Math.round(r.covered * 100)}%` })));
