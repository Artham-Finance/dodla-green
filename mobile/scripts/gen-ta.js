// Builds src/i18n/ta.json (English → Tamil) from the web app's dictionary
// (../src/f_i18n.js, TR[key] = [hi, ta, te, ml]) so the phone app uses the
// client-reviewed wording. Run: node scripts/gen-ta.js
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'f_i18n.js'), 'utf8');
const body = src.replace(/^[\s\S]*?const TR = /, 'return ').replace(/;\s*\nconst t =[\s\S]*$/, '');
const TR = new Function(body)();
const ta = Object.fromEntries(Object.entries(TR).filter(([, v]) => Array.isArray(v) && v[1]).map(([k, v]) => [k, v[1]]).sort(([a], [b]) => a.localeCompare(b)));
fs.writeFileSync(path.join(__dirname, '..', 'src', 'i18n', 'ta.json'), JSON.stringify(ta, null, 1) + '\n');
console.log(Object.keys(ta).length + ' Tamil strings written');
