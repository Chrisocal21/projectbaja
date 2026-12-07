// Prints every Proving Grounds course against its flow targets: `node src/worlds/courseFlowReport.mjs` (or `... rx` for one course).
// What the numbers mean: worlds/courseFlow.js. Each problem names the nearest control point ("cp 12" = index 12 of that course's list).
import { PG_FLOW, flowReport, checkFlow, makePath, offLine, crossings } from './courseFlow.js';

const only = process.argv[2], circuit = makePath(PG_FLOW.find(c => c.id === 'circuit').ctrl, true);
for (const c of PG_FLOW) {
  if (only && c.id !== only) continue;
  const path = makePath(c.ctrl, c.closed), rep = flowReport(path, c.ctrl), { ok, fails } = checkFlow(rep, c.target);
  console.log(`\n${ok ? 'PASS' : 'FAIL'}  ${c.name} (${c.id})${c.step ? `, Step ${c.step}` : ''}`);
  console.log(`      ${rep.len} m, tightest turn R ${rep.minR} m, ${rep.kinks.length} kinks, biggest braking drop ${rep.drop} km/h, rough lap ${rep.lapS} s`);
  for (const f of fails) console.log('      - ' + f);
  for (const p of c.spots || []) { const d = offLine(path, p); if (d > 3) console.log(`      - feature spot ${p} is ${d.toFixed(1)} m off the line (must be within 3 m)`); }
  if (c.id === 'rx') for (const x of crossings(path, circuit).filter(x => x.s > 30 && x.s < rep.len - 30)) console.log(`      crosses the circuit at ${x.x},${x.z} at ${x.angle} degrees${x.angle < 45 ? '  <- too shallow (45 or more)' : ''}`);
}
