const { test } = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
const source = fs.readFileSync('src/v2/utils/reportPeriod.ts','utf8');
const compiled = ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020}});
const api = {};
require('vm').runInNewContext(compiled.outputText,{exports:api});
test('2027 rollover keeps historical years', () => {
  assert.deepEqual([...api.reportYears(2027)], [2027,2026,2025,2024,2023]);
});
test('Firestore and ISO rows follow the selected year, including empty periods', () => {
  const rows = [{date:{toDate:()=> new Date('2025-12-31T23:59:00+03:00')}},{date:'2026-01-01T00:01:00+03:00'},{date:null}];
  assert.deepEqual(api.forYear(rows,2025),[rows[0]]);
  assert.deepEqual(api.forYear(rows,2026),[rows[1]]);
  assert.deepEqual(api.forYear(rows,2027),[]);
});
test('expense end day includes the evening and excludes tomorrow', () => {
  const end = api.dayNumber('2026-12-24');
  assert.equal(api.dayNumber(new Date('2026-12-24T23:59:00+03:00')),end);
  assert.ok(api.dayNumber(new Date('2026-12-25T00:00:00+03:00'))>end);
});
test('all periods retain undated rows, bounded periods require an actual date',()=>{
 assert.equal(api.inPeriod(undefined,''),true);
 assert.equal(api.inPeriod(undefined,'2026'),false);
 assert.equal(api.inPeriod('2026-12-31','2026-12'),true);
 assert.equal(api.inPeriod({toDate:()=>new Date('2025-12-31T23:59:00+03:00')},'2026'),false);
 assert.equal(api.inPeriod('2026-01-01T00:15:00+03:00','2026'),true);
});
test('month and year end include the complete last day',()=>{
 const [from,to]=api.periodBounds('2024-02');
 assert.equal(from.toISOString(),'2024-01-31T21:00:00.000Z');
 assert.equal(to.toISOString(),'2024-02-29T20:59:59.999Z');
 assert.equal(api.periodBounds('2025')[1].toISOString(),'2025-12-31T20:59:59.999Z');
 assert.deepEqual([...api.periodBounds('')],[null,null]);
});
test('İstanbul gece yarısı UTC gününden önce başlar',()=>{
 assert.equal(api.calendarDay('2026-12-31T21:00:00Z'),'2027-01-01');
 assert.equal(api.inDateRange('2026-12-31T20:59:59Z',null,'2026-12-31'),true);
 assert.equal(api.inDateRange('2026-12-31T21:00:00Z',null,'2026-12-31'),false);
});
