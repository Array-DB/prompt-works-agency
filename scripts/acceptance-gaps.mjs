// Read-only release gap inventory. Never changes acceptance decisions.
import { acceptanceReport } from '../ground-zerro/acceptance.mjs';
import { fileURLToPath } from 'node:url';
const report = await acceptanceReport(fileURLToPath(new URL('../', import.meta.url)));
const gaps = report.requirements.filter(row => row.decision === 'Open');
if (process.argv.includes('--json')) {
  console.log(JSON.stringify({accepted:report.accepted,open:report.open,inputs:report.inputs,gaps},null,2));
} else {
  console.log(`${report.accepted} accepted; ${report.open} open (historical decisions, not fresh certification)`);
  for (const row of gaps) console.log(`\n${row.id} — ${row.requirement}\nStatus: ${row.status}\nSource: ${row.source}\nEvidence: ${row.tests}\nRemaining: ${row.gap}`);
}
