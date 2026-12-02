// list every text the supplier side can show through t(), and report any missing from the dictionary
const fs = require('fs'), P = f => __dirname + '/' + f;
const keys = new Set();
for (const f of ['c_sup.js', 'b_ui.js', 'e_events.js']) {
  const s = fs.readFileSync(P(f), 'utf8');
  for (const re of [/\bt\(\s*'((?:[^'\\]|\\.)*)'/g, /\btn\([^,]+,\s*'((?:[^'\\]|\\.)*)',\s*'((?:[^'\\]|\\.)*)'/g, /\bopt\('((?:[^'\\]|\\.)*)'\)/g, /dateIn\('[^']+',\s*'[^']+',\s*'((?:[^'\\]|\\.)*)'/g]) {
    let m; while ((m = re.exec(s))) for (const k of m.slice(1)) if (k) keys.add(k.replace(/\\'/g, "'"));
  }
  // labels written as array literals that are passed through t() later
  for (const re of [/\['(?:home|farmers|money|supply|account)', '[a-z]+', '([^']+)'\]/g, /\['(?:farmerNew|advNew|payNew|supNew|fexpNew|repNew|ownNew|invNew|planNew)', '[a-z]+', '([^']+)'/g]) { let m; while ((m = re.exec(s))) keys.add(m[1]); }
}
const extra = ['Amount', 'Submitted', 'Reported', 'Verified', 'Approved', 'Accepted', 'Rejected', 'Clarification needed', 'Pending', 'Active', 'Suspended', 'Reactivated', 'Inactive', 'Waiting for approval',
  'Bank transfer', 'UPI', 'Cheque', 'Cash', 'kg', 'quintal', 'MT', 'Female', 'Male', 'Other', 'GST certificate', 'PAN card', 'Cancelled cheque', 'Cancelled cheque or ID proof',
  'Seeds and planting', 'Fertilizer and pesticide', 'Labour', 'Irrigation', 'Harvest', 'Equipment',
  'Land preparation and ploughing', 'Planting and sowing expenses', 'Seeds and seedlings', 'Labour charges', 'Fertilizer expenses', 'Pesticides and crop protection', 'Irrigation and water charges', 'Harvesting expenses', 'Transportation and loading', 'Equipment and machinery rental', 'Other expenses',
  'Transportation', 'Loading and unloading', 'Handling charges', 'Operational expenses', 'Other miscellaneous', 'Coleus Wet Root', 'Coleus Wet Stem', 'Coleus Dry Root', 'Coleus Dry Stem', 'JCB', 'Lorry', 'Recorded',
  'Tamil Nadu', 'Telangana', 'Andhra Pradesh', 'Karnataka', 'Kerala',
  'Scan Aadhaar card', 'Front side. Name and Aadhaar number fill in.', 'Scan bank passbook', 'First page. Bank, account and IFSC fill in.', 'Attach supply bill', 'Farmer, quantity and value fill in.', 'Attach invoice', 'Invoice no., quantity and values fill in.', 'Scan the farmer’s bill', 'Total amount and category fill in.', 'Scan your bill'];
extra.forEach(k => keys.add(k));
if (process.argv[2] === 'check') {
  const src = fs.readFileSync(P('f_i18n.js'), 'utf8'); const TR = new Function(src.replace(/^[\s\S]*?const TR = /, 'return ').replace(/;\s*\nconst t =[\s\S]*$/, ''))();
  const miss = [...keys].filter(k => !TR[k] || TR[k].length !== 4 || TR[k].some(x => !x));
  const unused = Object.keys(TR).filter(k => !keys.has(k));
  console.log('keys', keys.size, 'missing', miss.length); miss.forEach(k => console.log('  MISSING', k)); unused.forEach(k => console.log('  unused', k));
} else console.log([...keys].join('\n'));
