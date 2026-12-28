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
  const rows = [{date:{toDate:()=> new Date(2025,11,31,23,59)}},{date:'2026-01-01T00:01:00+03:00'},{date:null}];
  assert.deepEqual(api.forYear(rows,2025),[rows[0]]);
  assert.deepEqual(api.forYear(rows,2026),[rows[1]]);
  assert.deepEqual(api.forYear(rows,2027),[]);
});
test('expense end day includes the evening and excludes tomorrow', () => {
  const end = api.dayNumber('2026-12-24');
  assert.equal(api.dayNumber(new Date(2026,11,24,23,59)),end);
  assert.ok(api.dayNumber(new Date(2026,11,25))>end);
});
test('all periods retain undated rows, bounded periods require an actual date',()=>{
 assert.equal(api.inPeriod(undefined,''),true);
 assert.equal(api.inPeriod(undefined,'2026'),false);
 assert.equal(api.inPeriod('2026-12-31','2026-12'),true);
 assert.equal(api.inPeriod({toDate:()=>new Date(2025,11,31,23,59)},'2026'),false);
 assert.equal(api.inPeriod('2026-01-01T00:15:00+03:00','2026'),true);
});
test('month and year end include the complete last day',()=>{
 const [from,to]=api.periodBounds('2024-02');
 assert.equal(from.getDate(),1);
 assert.equal(to.getDate(),29);
 assert.equal(to.getHours(),23);
 assert.equal(to.getMilliseconds(),999);
 assert.equal(api.periodBounds('2025')[1].getMonth(),11);
 assert.deepEqual([...api.periodBounds('')],[null,null]);
});
test('İstanbul gece yarısı UTC gününden önce başlar',()=>{
 assert.equal(api.calendarDay('2026-12-31T21:00:00Z'),'2027-01-01');
 assert.equal(api.inDateRange('2026-12-31T20:59:59Z',null,'2026-12-31'),true);
 assert.equal(api.inDateRange('2026-12-31T21:00:00Z',null,'2026-12-31'),false);
});
