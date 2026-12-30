// 3.2.3, list D1: rooms without a place, walls that slide past their neighbour, tidy lines, remembered spaces
const test = require('node:test'), assert = require('node:assert');
const W = require('../walls_core.js');
const near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= (e || 1e-6), (m || '') + ' expected ' + b + ' got ' + a);
const wall = (id, a, b, t) => ({ id, a, b, t: t == null ? 0.2 : t });
const box = (x0, y0, x1, y1, t, p) => [wall((p || '') + 's', [x0, y0], [x1, y0], t), wall((p || '') + 'e', [x1, y0], [x1, y1], t), wall((p || '') + 'n', [x1, y1], [x0, y1], t), wall((p || '') + 'w', [x0, y1], [x0, y0], t)];

test('a room without a place on the plan does not stop the walls from being counted', () => {
  const ws = box(0, 0, 6, 4), k = W.wcKinds(ws, [{ id: 'typed', pt: null, group: 'u' }, { id: 'copy', group: 'u' }]), one = W.wcKinds(ws, [{ id: 'typed' }, { id: 'r', pt: [3, 2], group: 'u' }]);
  assert.deepEqual(k, W.wcKinds(ws, []), 'as if it were not there'); assert.deepEqual(one, W.wcKinds(ws, [{ id: 'r', pt: [3, 2], group: 'u' }]));
});

const flat = name => { const s = require('../../tests_mr/v7_state.json')[name], rt = 'u/u_owner/p/o72m6zkzftt8ar48z/', K = Object.keys(s), u = s[K.find(k => k.startsWith(rt + 'units/'))]; return { walls: u.plan.wl, rooms: K.filter(k => k.startsWith(rt + 'rooms/')).map(k => ({ id: s[k].name, pt: s[k].plan.pt })) }; };
const stand = (ws, rs) => { const f = W.wcFaces(ws), at = rs.map(r => W.wcRoomAt(ws, r.pt, f)); return at.map(x => !x || at.filter(y => y === x).length > 1 ? null : x.area); };
test('577 random moves of up to 0.8 m: every room stays a closed room of its own', () => {
  for (const name of ['four', 'five']) { const { walls, rooms } = flat(name), L = walls.filter(w => !w.c); let seed = 7, n = 0, open = 0; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 600; i++) { const w = L[Math.floor(rnd() * L.length)], d = Math.round(Math.round((rnd() - 0.5) * 1.6 / 0.05) * 0.05 * 100) / 100; if (Math.abs(d) < 0.05) continue; n++;
      const ws = W.wcMoveWall(walls, w.id, d), p = W.wcMovePts(walls, w.id, d, rooms, ws); if (stand(ws, rooms.map(r => p[r.id] ? { id: r.id, pt: p[r.id] } : r)).includes(null)) open++; }
    assert.equal(n, 577); assert.equal(open, 0, name + ': open afterwards'); }
});
test('a wall moved out past the corner of the wall it stands on takes that wall along', () => {
  const { walls, rooms } = flat('four'), id = walls.find(w => Math.abs(w.a[0] + 0.05) < 1e-6 && Math.abs(w.b[0] + 0.05) < 1e-6).id, at = d => stand(W.wcMoveWall(walls, id, d), rooms)[rooms.findIndex(r => r.id === 'Bedroom')];
  const s = [0.1, -0.1, 0.3, -0.3].map(at).sort((a, b) => a - b); near(s[0], 12.95, 1e-6, '0.3 in'); near(s[1], 13.65, 1e-6, '0.1 in'); near(s[2], 14.35, 1e-6, '0.1 out'); near(s[3], 15.05, 1e-6, '0.3 out');
});
test('a wall that runs over a room point: the point goes along with its room, not into the next one', () => {
  const ws = box(0, 0, 8, 4).concat([wall('d', [5, 0], [5, 4])]), rooms = [{ id: 'l', pt: [3, 2] }, { id: 'r', pt: [6.5, 2] }], d = ws.find(w => w.id === 'd'); d.a = [5, 4]; d.b = [5, 0];
  const to = x => { const k = [3, -3].find(v => Math.abs(W.wcMoveWall(ws, 'd', v).find(w => w.id === 'd').a[0] - x) < 1e-6), a = W.wcMoveWall(ws, 'd', k), p = W.wcMovePts(ws, 'd', k, rooms, a); return { p, s: stand(a, rooms.map(r => p[r.id] ? { id: r.id, pt: p[r.id] } : r)) }; };
  const a = to(2); near(a.s[0], 1.8 * 3.8, 1e-6, 'left'); near(a.s[1], 5.8 * 3.8, 1e-6, 'right'); assert.ok(a.p.l && !a.p.r, 'only the left room gets a new point');
  assert.deepEqual(W.wcMovePts(ws, 'd', 9, rooms), {}, 'the space of a room is gone: no point is made up');
});
test('a wall drawn on a wall adds only what goes beyond it', () => {
  const ws = box(0, 0, 6, 4), same = l => l.slice(0, 4);
  assert.equal(W.wcDraw(ws, [1, 0], [4, 0], 0.1), null, 'inside the wall'); assert.equal(W.wcDraw(ws, [6, 0], [0, 0], 0.4), null, 'over all of it, the other way, thicker');
  const a = W.wcDraw(ws, [3, 0], [8, 0], 0.1); assert.deepEqual(same(a), ws, 'the old walls stay as they are'); assert.equal(a.length, 5); near(Math.abs(a[4].b[0] - a[4].a[0]), 2, 1e-9, 'only the 2 m beyond');
  const b = W.wcDraw(ws, [-1, 0], [7, 0], 0.1); assert.equal(b.length, 6, 'a piece at each end');
  const c = W.wcDraw(ws, [3, 0], [3, 4], 0.1); assert.deepEqual(c, W.wcAdd(ws, [3, 0], [3, 4], 0.1), 'a wall across the room as before');
});

test('the spaces of a plan are remembered, and every value of a wall counts', () => {
  const ws = box(0, 0, 6, 4), a = W.wcFaces(ws); assert.equal(W.wcFaces(JSON.parse(JSON.stringify(ws))), a, 'the same walls: the same result'); near(a[0].area, 5.8 * 3.8);
  ws[0].t = 0.4; near(W.wcFaces(ws)[0].area, 5.8 * 3.7, 1e-6, 'a thicker wall, changed in place'); ws[0].nb = 1; assert.equal(W.wcFaces(ws).length, 0, 'a wall that does not close a space'); delete ws[0].nb; ws[0].a = [0, -1]; ws[0].b = [6, -1]; assert.equal(W.wcFaces(ws).length, 0, 'a wall moved away');
});

// E4, P4: the part of a room's outline on a room separation line (no wall there)
const sepLine = (id, a, b) => ({ id, a, b, t: 0, c: 1, sep: 1 });
test('open: the metres of a room without a wall; a joint line and a line that ends in the room do not count', () => { const ws = box(0, 0, 6, 4), at = (w, p) => W.wcRoomAt(w, p);
  const two = ws.concat([sepLine('x', [3, 0], [3, 4])]); for (const p of [[1, 2], [5, 2]]) { const f = at(two, p); near(f.perim, 2 * (2.9 + 3.8)); near(f.open, 3.8, 1e-9); near(f.area, 2.9 * 3.8); }
  assert.equal(at(ws, [1, 2]).open, undefined, 'closed all round'); assert.equal(at(ws.concat([{ id: 'x', a: [3, 0], b: [3, 4], t: 0, c: 1 }]), [1, 2]).open, undefined, 'a joint line of a converted plan');
  for (const s of [[[3, 0], [3, 2]], [[3, 2], [3, 0]]]) { const f = at(ws.concat([sepLine('x', ...s)]), [1, 2]); near(f.perim, 2 * (5.8 + 3.8)); assert.equal(f.open, undefined, 'a line that ends in the room'); }
  const bent = at(ws.concat([sepLine('x', [3, 0], [3, 2]), sepLine('y', [3, 2], [4, 2])]), [1, 2]); assert.equal(bent.open, undefined, 'two lines that end in the room');
  const wide = ws.concat([sepLine('x', [3, 0], [3, 2]), wall('d', [3, 2], [3, 4], 0.2)]), l = at(wide, [1, 2]); near(l.open, 1.9, 1e-6, 'half open'); });
test('a wall drawn on a separation line takes its place, the rest of the line stays', () => { const ws = box(0, 0, 6, 4).concat([sepLine('x', [3, 0], [3, 4])]);
  const all = W.wcDraw(ws, [3, 0], [3, 4], 0.1); assert.ok(!all.some(w => w.sep)); near(W.wcRoomAt(all, [1, 2]).area, 2.85 * 3.8); near(W.wcRoomAt(all, [5, 2]).area, 2.85 * 3.8);
  const mid = W.wcDraw(ws, [3, 1], [3, 2], 0.1), rest = mid.filter(w => w.sep).map(w => [w.a[1], w.b[1]].sort()).sort((a, b) => a[0] - b[0]); assert.deepEqual(rest, [[0, 1], [2, 4]]); assert.equal(new Set(mid.map(w => w.id)).size, mid.length, 'every wall has a name of its own'); assert.equal(W.wcFaces(mid).length, 2, 'still two rooms');
  assert.deepEqual(W.wcDraw(ws, [1, 0], [1, 4], 0.1).filter(w => w.sep), ws.filter(w => w.sep), 'a wall somewhere else leaves it alone'); });

// E4, P6: a wall without a free place
test('no free place on a wall: null when asked strictly, the old answer for a plan that becomes walls', () => { const w = wall('s', [0, 0], [2.2, 0]), o = [{ id: 'd', wall: 's', s: 1.1, w: 0.9 }];
  assert.equal(W.wcFreeSpot(w, o, 1.9, 1.2, true), null); near(W.wcFreeSpot(w, o, 1.9, 1.2), 1.6, 1e-9, 'as before'); assert.equal(W.wcFreeSpot(w, [], 1, 3, true), null, 'wider than the wall'); assert.equal(W.wcFreeSpot(w, [], 1, 3), 1.1);
  near(W.wcFreeSpot(w, [{ id: 'd', wall: 's', s: 0.45, w: 0.9 }], 0.5, 1.3, true), 1.55, 1e-9, 'a gap exactly as wide'); near(W.wcFreeSpot(w, [{ id: 'a', wall: 's', s: 0.313, w: 0.6 }, { id: 'b', wall: 's', s: 1.913, w: 0.574 }], 0.4, 1.013, true), 1.1195, 1e-9, 'between two others');
  near(W.wcFreeSpot(w, [], 2.2, 2.2, true), 1.1, 1e-9, 'as wide as the wall'); near(W.wcFreeSpot(w, o, 1, 0.2, true), W.wcFreeSpot(w, o, 1, 0.2), 1e-9, 'with a place both answers are the same'); });

// E4, P8: a wall that gets shorter past a door
test('a door past the new end of its wall slides back inside; without a place it stays and is counted', () => { const ws = box(0, 0, 4, 3), after = ws.map(w => Object.assign({}, w, { a: w.a.map((v, i) => !i && v === 4 ? 2.5 : v), b: w.b.map((v, i) => !i && v === 4 ? 2.5 : v) })), op = (s, w, id) => ({ id: id || 'd', wall: 's', s, w });
  let r = W.wcStayInside(ws, after, [op(2.4, 0.9)], [op(2.4, 0.9)]); near(r.openings[0].s, 2.05); assert.equal(r.tight, 0); r = W.wcStayInside(ws, after, [op(1, 0.9)], [op(1, 0.9)]); assert.equal(r.openings[0].s, 1, 'inside: not moved');
  r = W.wcStayInside(ws, after, [op(2.4, 0.9), op(1.95, 0.6, 'w')].map(o => o), [op(2.4, 0.9), op(1.6, 0.6, 'w')]); assert.ok(Math.abs(r.openings[0].s - r.openings[1].s) >= 0.75 - 1e-9, 'not on top of the window'); assert.equal(r.tight, 0);
  r = W.wcStayInside(ws, after, [op(2.4, 2.6)], [op(2.4, 2.6)]); assert.equal(r.openings[0].s, 2.4); assert.equal(r.tight, 1); r = W.wcStayInside(ws, ws, [op(3.9, 0.9)], [op(3.9, 0.9)]); assert.equal(r.openings[0].s, 3.9, 'over the end before already: left alone'); assert.equal(r.tight, 0); });
test('a door over the joint of two pieces of one wall is not touched', () => { const ws = box(0, 0, 6, 4), cut = W.wcSplit(ws, 's', 3).concat([wall('d', [3, 0], [3, 4], 0.1)]), o = [{ id: 'd1', wall: 's', s: 2.8, w: 0.9 }], r = W.wcStayInside(ws, cut, o, o); assert.equal(r.openings[0].s, 2.8); assert.equal(r.tight, 0);
  const short = W.wcMoveWall(cut, 'e', -2.8), p = W.wcStayInside(cut, short, o, W.wcCarryOpenings(cut, short, o).openings); assert.equal(p.tight, 0); near(p.openings[0].s, 2.55, 1e-6, 'the piece beyond is only 0.2 m now: the door stands inside its own piece'); });

// E4: a wall moved past the first piece of a wall that is cut in two
test('a wall moved past the whole first piece of a wall that is cut in two: no piece is turned round and left standing in the room', () => {
  const ws = [wall('s', [0, 0], [4, 0]), wall('e', [4, 0], [4, 6]), wall('n', [4, 6], [1, 6]), wall('l', [1, 6], [1, 3]), wall('m', [0, 3], [4, 3]), wall('w', [0, 3], [0, 0])], fig = w => ({ rooms: W.wcFaces(w).map(f => [f.area.toFixed(6), f.perim.toFixed(6)]), t: W.wcTotals(w, W.wcKinds(w, [])).all.toFixed(6) });
  const cut = W.wcSplit(ws, 'l', 2.5); assert.equal(cut.length, 7); for (const d of [-0.3, -0.5, -0.55, -1.2, -2]) assert.deepEqual(fig(W.wcMoveWall(cut, 'm', d)), fig(W.wcMoveWall(ws, 'm', d)), 'moved ' + d);
  near(W.wcRoomAt(W.wcMoveWall(cut, 'm', -1.2), [2, 1]).perim, 15.6, 1e-6); assert.ok(W.wcMoveWall(cut, 'm', -1.2).some(w => w.id === 'l'), 'the piece that is left keeps its name');
  // another wall ends on the part that would go: it is not taken away under it
  const more = cut.concat([wall('x', [1, 3.9], [-1, 3.9])]), a = W.wcMoveWall(more, 'm', -1.2); assert.equal(a.length, more.length, 'nothing taken away');
});
