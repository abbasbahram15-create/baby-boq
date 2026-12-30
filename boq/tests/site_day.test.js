// The day of an entry on the site, and a phone whose clock is behind (3.2.3). Run: node --test boq/tests/*.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../rules_core.js');
const at = s => Date.parse(s);

test('the day of today moves on, a picked day stays', () => {
  const eve = at('2026-12-04T15:00:00Z'), morning = at('2026-12-05T04:00:00Z');
  assert.equal(R.entryDay('', false, eve), '2026-12-04'); assert.equal(R.entryDay('2026-12-04', false, morning), '2026-12-05'); assert.equal(R.entryDay('2026-12-01', true, morning), '2026-12-01'); assert.equal(R.entryDay('', true, morning), '2026-12-05');
  assert.equal(R.entryDay('2026-12-04', false, at('2026-12-04T21:30:00Z')), '2026-12-05', 'half past midnight in Iraq');
});
test('a phone that is behind is found by what others saved later', () => {
  const now = at('2026-12-05T08:00:00Z');
  assert.equal(R.clkLate(now, at('2026-12-05T18:00:00Z')), false, 'the same day'); assert.equal(R.clkLate(now, at('2026-12-06T08:00:00Z')), true); assert.equal(R.clkLate(now, at('2026-12-01T08:00:00Z')), false, 'nothing saved for some days says nothing'); assert.equal(R.clkLate(at('2025-12-05T08:00:00Z'), 0), true, 'before the app was in use');
  assert.equal(R.clkLate(at('2026-12-05T20:58:00Z'), at('2026-12-05T21:01:00Z')), false, 'three minutes over midnight is no wrong clock');
});

test('the store after a count: the larger of handed out and used, of what came after it', () => {
  const c = { type: 'adj', createdAt: 5, qty: -97, counted: 100, cRecv: 200, cOut: 0, cUsed: 3 };
  assert.equal(R.stockOf({ recv: 200, out: 0, used: 3 }, []), 197); assert.equal(R.stockOf({ recv: 200, out: 0, used: 3 }, [c]), 100); assert.equal(R.stockOf({ recv: 200, out: 2, used: 3 }, [c]), 98); assert.equal(R.stockOf({ recv: 200, out: 2, used: 8 }, [c]), 95);
  assert.equal(R.stockOf({ recv: 210, out: 2, used: 3 }, [c]), 108); assert.equal(R.stockOf({ recv: 150, out: 0, used: 3 }, [c]), 100, 'an old purchase put right does not change what was counted');
  const old = { type: 'adj', createdAt: 5, qty: -97, counted: 100 }; assert.equal(R.stockOf({ recv: 200, out: 2, used: 3 }, [old]), 100, 'an old count goes on as before');
  assert.equal(R.stockOf({ recv: 200, out: 2, used: 3 }, [old, c]), 98); assert.equal(R.stockOf({ recv: 200, out: 2, used: 3 }, [c, { type: 'adj', createdAt: 9, qty: -8 }]), 90, 'a correction without a count comes on top'); assert.equal(R.stockOf({ recv: 200, out: 2, used: 3 }, [{ ...c, createdAt: 9, counted: 60, cOut: 2 }, c]), 60, 'the last count wins');
});

test('the store after a count: what was handed out and not used yet lies on the floor, it is used up before the store goes down', () => {
  const c = { type: 'adj', createdAt: 5, qty: 0, counted: 175, cRecv: 200, cOut: 25, cUsed: 3 };
  assert.equal(R.stockOf({ recv: 200, out: 25, used: 12 }, [c]), 175, 'a report that uses 9 of the 25 handed out before'); assert.equal(R.stockOf({ recv: 200, out: 25, used: 30 }, [c]), 170, '5 more than were on the floor');
  assert.equal(R.stockOf({ recv: 200, out: 35, used: 12 }, [c]), 165); assert.equal(R.stockOf({ recv: 200, out: 35, used: 40 }, [c]), 160, 'the larger of the two');
  const f = { type: 'adj', createdAt: 5, qty: -5, counted: 20, cRecv: 40, cOut: 15, cUsed: 0 }; assert.equal(R.stockOf({ recv: 40, out: 15, used: 9 }, [f]), 20, 'a report written before the count and sent after it');
  assert.equal(R.stockOf({ recv: 200, out: 15, used: 3 }, [c]), 175, 'a hand-out from before is deleted: what was counted stays'); assert.equal(R.stockOf({ recv: 200, out: 25, used: 1 }, [c]), 175, 'a report is withdrawn');
  assert.equal(R.stockOf({ recv: 200, out: 25, used: 12 }, []), 175, 'no count at all'); assert.equal(R.stockOf({ recv: 200, out: 25, used: 40 }, []), 160);
  const m = { type: 'adj', createdAt: 5, qty: 0, counted: 100, cRecv: 200, cOut: 10, cUsed: 40 }; assert.equal(R.stockOf({ recv: 200, out: 10, used: 45 }, [m]), 95, 'more used than handed out at the count: nothing lies on the floor'); assert.equal(R.stockOf({ recv: 200, out: 22, used: 45 }, [m]), 88);
});

test('a count made without a signal: what others moved before it, and the phone did not know, lies before it', () => {
  const c = { type: 'adj', createdAt: 5, qty: -10, counted: 30, cRecv: 40, cOut: 0, cUsed: 0, blind: 1 }, mv = [{ type: 'in', qty: 40, createdAt: 1 }, { type: 'out', qty: 4, createdAt: 3 }], e = (x, L) => Object.assign({ recv: 40, out: 4, used: 0, mv: mv.concat(L || []) }, x);
  assert.equal(R.stockOf(e(), [c]), 30, 'the 4 of the office are older than the count'); assert.equal(R.stockOf(e({ out: 9 }, [{ type: 'out', qty: 5, createdAt: 7 }]), [c]), 25, 'a hand-out after the count'); assert.equal(R.stockOf(e({ recv: 50 }, [{ type: 'in', qty: 10, createdAt: 4 }]), [c]), 30, 'a receipt before it'); assert.equal(R.stockOf(e({ recv: 50 }, [{ type: 'in', qty: 10, createdAt: 6 }]), [c]), 40, 'a receipt after it');
  assert.equal(R.stockOf(e({ used: 3 }), [c]), 30, 'the 4 lay on the floor and are used first'); assert.equal(R.stockOf(e(), [Object.assign({}, c, { cOut: 6 })]), 30, 'the phone knew more than what stands there now');
  assert.equal(R.stockOf(e(), [Object.assign({}, c, { blind: undefined })]), 26, 'a count with a fresh answer goes by its own figures'); assert.equal(R.stockOf({ recv: 40, out: 4, used: 0 }, [c]), 26);
});

test('a count and the daily reports of the engineers: what they had used before it lies before it, also when the phone did not know', () => {
  const key = (m, u) => m + '|' + u, K = 'Tile|m2', rep = (qty, at, x) => Object.assign({ id: 'r' + at, status: 'ok', createdAt: at, materials: [{ mat: 'Tile', unit: 'm2', qty }] }, x), T = 1000;
  // the store as the app works it out: 1300 received, nothing handed out, used what the reports say now
  const e = (L, k, recv) => { k = k || K; const used = L.filter(r => r.status !== 'rejected').reduce((a, r) => a + r.materials.filter(m => key(m.mat, m.unit) === k).reduce((s, m) => s + m.qty, 0), 0); return { recv: recv || 1300, out: 0, used, mv: [{ type: 'in', qty: recv || 1300, createdAt: 1 }].concat(R.repMoves(L, key)[k] || []) }; };
  const known = { type: 'adj', createdAt: T, qty: 0, counted: 1200, cRecv: 1300, cOut: 0, cUsed: 100 }, blind = { type: 'adj', createdAt: T, qty: -100, counted: 1200, cRecv: 1300, cOut: 0, cUsed: 0, blind: 1 };
  assert.equal(R.stockOf(e([rep(100, 500)]), [known]), 1200, 'the reports were read before the count'); assert.equal(R.stockOf(e([rep(100, 500)]), [blind]), 1200, 'counted without a signal');
  assert.equal(R.stockOf(e([rep(100, 500), rep(30, 2000)]), [blind]), 1170, 'a report after the count takes from the store'); assert.equal(R.stockOf(e([rep(100, 500), rep(30, 2000)]), [known]), 1170);
  assert.equal(R.stockOf(e([rep(130, 500, { corrAt: 2000, rev: 1 })]), [blind]), 1200, 'an old report put right after the count: it still tells of the days before it'); assert.equal(R.stockOf(e([rep(80, 500, { corrAt: 2000, rev: 1 })]), [blind]), 1200);
  assert.equal(R.stockOf(e([rep(100, 500, { status: 'rejected' })]), [blind]), 1200, 'a rejected report used nothing'); assert.equal(R.stockOf(e([rep(100, 500, { status: 'rejected' }), rep(40, 600)]), [blind]), 1200); assert.equal(R.stockOf(e([rep(100, 2000, { status: 'rejected' })]), [blind]), 1200);
  assert.equal(R.stockOf(e([rep(100, T - 1)]), [blind]), 1200, 'the same minute, before it'); assert.equal(R.stockOf(e([rep(100, T + 1)]), [blind]), 1100, 'the same minute, after it');
  assert.equal(R.stockOf(e([rep(100, 500)]), [Object.assign({}, blind, { cUsed: 40 })]), 1200, 'the phone knew a part of it');
  // the storekeeper wrote a delivery into his report that nobody received in the app
  const d = { id: 'd', status: 'ok', createdAt: 500, deliveries: [{ mat: 'Tile', unit: 'm2', k: K, qty: 1400 }] }; assert.equal(R.stockOf({ recv: 1400, out: 0, used: 0, mv: [{ type: 'in', qty: 1300, createdAt: 1 }].concat(R.repMoves([d], key)[K]) }, [Object.assign({}, blind)]), 1200, 'a delivery of a report from before the count');
  // concrete: ready-mix is one material, mixed on the site it is cement, sand and gravel; each has its own count
  const cc = { id: 'c', status: 'ok', createdAt: 500, conc: [{ t: 'Concrete works', g: 'C25/30', way: 'both' }], materials: [{ mat: 'Ready-mix concrete C25/30', unit: 'm3', qty: 6 }, { mat: 'Cement (50 kg bag)', unit: 'bag', qty: 42 }, { mat: 'Washed sand', unit: 'm3', qty: 3 }] };
  const cnt = (n, q) => ({ type: 'adj', createdAt: T, qty: 0, counted: n, cRecv: q, cOut: 0, cUsed: 0, blind: 1 }); assert.equal(R.stockOf(e([cc], 'Cement (50 kg bag)|bag', 200), [cnt(158, 200)]), 158, 'cement of concrete mixed on the site'); assert.equal(R.stockOf(e([cc], 'Ready-mix concrete C25/30|m3', 10), [cnt(4, 10)]), 4, 'ready-mix');
  assert.equal(R.stockOf(e([cc, Object.assign({}, cc, { id: 'c2', createdAt: 2000 })], 'Cement (50 kg bag)|bag', 200), [cnt(158, 200)]), 116); assert.deepEqual(Object.keys(R.repMoves([cc], key)).length, 3); assert.deepEqual(R.repMoves([{ status: 'ok', createdAt: 1 }], key), {});
});
