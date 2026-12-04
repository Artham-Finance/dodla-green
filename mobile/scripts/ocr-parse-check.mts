// Checks the document reading (src/lib/ocr-parse.ts) against text laid out like
// the web app's sample documents (src/b_ui.js sampleDoc).
// Run: node --experimental-strip-types scripts/ocr-parse-check.mts
import assert from 'node:assert/strict';
import { findAmount, parseBill, parseInvoice, parsePass } from '../src/lib/ocr-parse.ts';

const pass = ['INDIAN OVERSEAS BANK', 'SAVINGS BANK PASSBOOK', 'Name: Kaveri R', 'A/c No: 3402 1187 6631', 'IFSC: IOBA0001942', 'Branch: Dharapuram'].join('\n');
assert.deepEqual(parsePass(pass), { ifsc: 'IOBA0001942', acct: '340211876631', holder: 'Kaveri R', bank: 'INDIAN OVERSEAS BANK' });
// OCR often reads the IFSC's fifth character 0 as O
assert.equal(parsePass('IFSC: SBINO020417').ifsc, 'SBIN0020417');

const farmers = [{ id: 1, name: 'Selvi K.', village: 'Avinashi' }, { id: 2, name: 'Thangaraj M.', village: 'Palladam' }, { id: 3, name: 'Selvam P.', village: 'Kodumudi' }];
const bill = ['e-Way Bill', 'E-Way Bill No: 3418 2296 0571', 'Generated Date: 14/11/2026 07:42 AM', 'Document No: FB-412',
  'From (Consignor): Thangaraj M, Palladam', 'GSTIN of Supplier: URP', 'To (Consignee): Sri Murugan Traders', 'GSTIN of Recipient: 33ABCPM4821K1Z5',
  'HSN: 0910   Fresh turmeric', 'Quantity: 3,850 KGS', 'Taxable Value: 1,15,500.00', 'Total Invoice Value: 1,15,500.00', 'Vehicle No: TN 39 BX 4471'].join('\n');
assert.deepEqual(parseBill(bill, farmers), { farmerMatch: 'one', date: '2026-11-14', material: 'fresh', qty: 3850, unit: 'kg', value: 115500, farmerId: 2 });
// two farmers match equally → no guess
assert.equal(parseBill('From (Consignor): K Selv, Kodumudi Avinashi', farmers).farmerMatch, 'none');

const inv = ['TAX INVOICE', 'Sri Murugan Traders', 'GSTIN: 33ABCPM4821K1Z5', 'Invoice No: SMT/26-27/141     Invoice Date: 04/12/2026', 'Bill To: Dodla Natural Products Pvt Ltd',
  'Dried turmeric (finger)   HSN 0910', 'Quantity: 8,200 KGS    Rate: 142.00', 'Taxable Value: 11,64,400.00', 'CGST 2.5%: 29,110.00', 'SGST 2.5%: 29,110.00',
  'Total Invoice Value: 12,22,620.00', 'E-Way Bill No: 2219 4407 6183', 'Vehicle No: TN 39 CK 2207'].join('\n');
assert.deepEqual(parseInvoice(inv), { invNo: 'SMT/26-27/141', date: '2026-12-04', material: 'dried', qty: 8200, unit: 'kg', value: 1222620 });

assert.equal(findAmount('Lorry hire 6,400.00\nLoading 800.00\nTOTAL Rs 7,200.00'), 7200);
assert.equal(findAmount('Amount: 1,012.00\nRupees One Thousand Twelve Only'), 1012);
console.log('ocr-parse: all checks passed');
