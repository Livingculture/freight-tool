const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const directory = path.join(__dirname, '../userscripts');
const target = path.join(directory, 'livingculture-all-in-one.user.js');
const sources = {
  emailHelperCompose: 'omni-email-helper-compose.user.js',
  gmailDrawings: 'gmail-drawings.user.js',
  gmailCareGuides: 'gmail-care-guides.user.js',
  gmailHubspotAttachments: 'gmail-hubspot-attachments.user.js',
  gmailQuotePdfs: 'gmail-omni-quote-pdfs.user.js',
  verifoneInvoiceAmount: 'verifone-invoice-surcharge.user.js'
};
const start = '  // BEGIN GENERATED STATIC COMPONENTS';
const end = '  // END GENERATED STATIC COMPONENTS';
const entries = Object.entries(sources).map(([name, file]) => {
  const source = fs.readFileSync(path.join(directory, file), 'utf8')
    .replace(/^\/\/ ==UserScript==[\s\S]*?^\/\/ ==\/UserScript==\s*/m, '').trimEnd();
  return `    ${name}: function () {\n${source.split('\n').map(line => line.trim() ? `      ${line}` : '').join('\n')}\n    }`;
});
const block = `${start}\n  // Static functions run without runtime string evaluation on pages with strict security policies.\n  const staticComponents = {\n${entries.join(',\n')}\n  };\n${end}`;
const current = fs.readFileSync(target, 'utf8');
assert(current.includes(start) && current.includes(end), 'Missing static bundle markers');
const generated = current.slice(0, current.indexOf(start)) + block + current.slice(current.indexOf(end) + end.length);
if (process.argv.includes('--check')) {
  assert.equal(current, generated, 'Run node scripts/bundle-all-in-one-gmail.cjs to refresh the static bundle');
} else {
  fs.writeFileSync(target, generated);
}
