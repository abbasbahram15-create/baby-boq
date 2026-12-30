const test = require('node:test');
const assert = require('node:assert/strict');
const { docSame, docOlder, docKey } = require('../rules_core.js');

const next = [['S-104 rev A.pdf', 'S-104 rev B.pdf'], ['A-101-R01.pdf', 'A-101-R02.pdf'], ['A-101_R1.pdf', 'A-101_R2 .pdf'], ['Plan-v1.pdf', 'Plan v2.pdf'], ['Stairs 2026-11-01.pdf', 'Stairs 2026-12-01.pdf'], ['M-7 01.11.2026.pdf', 'M-7 01.12.2026.pdf'],
  ['نقشەی نهۆمی یەکەم نوسخەی ١.pdf', 'نقشەی نهۆمی یەکەم نوسخەی ٢.pdf'], ['نهۆم نوسخە 9.pdf', 'نهۆم نوسخە 10.pdf'], ['نهۆم وەشانی ۱.pdf', 'نهۆم وەشان ٢.pdf'], ['مخطط الأساسات مراجعة 1.pdf', 'مخطط الأساسات مراجعة 2.pdf'], ['مخطط نسخة ١.pdf', 'مخطط نسخة ٣.pdf'], ['مخطط إصدار 1.pdf', 'مخطط اصدار 2.pdf'],
  ['A-201_C.pdf', 'A-201_D.pdf'], ['A-201-C.pdf', 'A-201-D.pdf'], ['B-300 (1).pdf', 'B-300 (2).pdf'], ['Villa V2 plan.pdf', 'Villa V3 plan.pdf'], ['E-10 rev.9.pdf', 'E-10 rev.10.pdf'], ['A-101-R01.pdf', 'A-101 rev 2.pdf']];
test('two revisions of one drawing are found, and the lower one is known as the older', () => {
  for (const [a, b] of next) { assert.ok(docSame(a, b), a + ' > ' + b); assert.equal(docOlder(a, b), true, a + ' is older'); assert.equal(docOlder(b, a), false, b + ' is newer'); }
});
test('a file without a mark and one with a mark: one drawing, and nobody is older', () => {
  for (const [a, b] of [['A-101 Plan.pdf', 'A-101 Plan rev B.pdf'], ['A-101.pdf', 'A-101-R01.pdf'], ['B-300.pdf', 'B-300 (1).pdf'], ['A-101-C.pdf', 'A-101-C rev 2.pdf'], ['نهۆم.pdf', 'نهۆم نوسخەی ٢.pdf']]) { assert.ok(docSame(a, b), a + ' ' + b); assert.equal(docOlder(a, b) || docOlder(b, a), false, a + ' ' + b); }
});
test('marks that cannot be compared say nothing', () => {
  for (const [a, b] of [['A-1 rev C.pdf', 'A-1 rev 0.pdf'], ['A-1 rev P03.pdf', 'A-1 rev C01.pdf'], ['A-1 rev B.pdf', 'A-1 rev B.pdf']]) { assert.ok(docSame(a, b)); assert.equal(docOlder(a, b) || docOlder(b, a), false, a + ' ' + b); }
  assert.equal(docOlder('A-1 rev P03.pdf', 'A-1 rev P04.pdf'), true); assert.equal(docOlder('A-1 rev 2 01.12.2026.pdf', 'A-1 rev 2 03.12.2026.pdf'), true, 'the same revision: the date'); assert.equal(docOlder('A-1 rev 3 01.12.2026.pdf', 'A-1 rev 2 03.12.2026.pdf'), false, 'the revision goes before the date');
});
test('two different drawings stay two', () => {
  for (const [a, b] of [['A-101.pdf', 'A-101-C.pdf'], ['A-101-C rev 1.pdf', 'A-101-E rev 2.pdf'], ['A-101-C.pdf', 'A-102-C.pdf'], ['Block-A.pdf', 'Block-B.pdf'], ['A-101.pdf', 'A-102.pdf'], ['House-R1-plan.pdf', 'House-R2-plan.pdf'], ['نهۆمی ١.pdf', 'نهۆمی ٢.pdf'], ['rev B.pdf', 'rev C.pdf'], ['Room R1.pdf', 'Room R2.pdf'], ['Pump P-1.pdf', 'Pump P-2.pdf']]) assert.equal(docSame(a, b), false, a + ' ' + b);
  assert.equal(docKey('rev B.pdf').key, '');
});
