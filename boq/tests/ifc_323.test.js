// 3.2.3, list D2: what the IFC reader reads and what it refuses. The files are the hand-made mini.ifc (one room, four walls, one door) with a few lines changed
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const I = require('../ifc_core.js'), W = require('../walls_core.js');
const MINI = fs.readFileSync(path.join(__dirname, 'fixtures/mini.ifc'), 'latin1');
const near = (a, b, m, e) => assert.ok(Math.abs(a - b) <= (e || 1e-6), (m || '') + ' expected ' + b + ' got ' + a);
const put = (t, from, to) => { assert.ok(t.includes(from), 'the fixture has ' + from); return t.replace(from, () => to); };
const more = (t, lines) => put(t, 'ENDSEC;\nEND-ISO', lines + '\nENDSEC;\nEND-ISO');
const box = (id, x, y, w, l) => [[x, y], [x + w, y], [x + w, y + l], [x, y + l]].map((p, i) => '#' + (id + 1 + i) + '=IFCCARTESIANPOINT((' + p.map(v => v.toFixed(1)).join(',') + '));').join('\n') + '\n#' + id + '=IFCPOLYLINE((#' + [1, 2, 3, 4, 1].map(i => id + i).join(',#') + '));';
module.exports = { MINI, put, more, box };

// K49: a room with a shaft inside
test('a room outline with inner lines: the hole is read, the area stays', () => {
  const t = more(put(MINI, '#307=IFCARBITRARYCLOSEDPROFILEDEF(.AREA.,$,#308);', '#307=IFCARBITRARYPROFILEDEFWITHVOIDS(.AREA.,$,#308,(#600,#610));'), box(600, 1000, 1000, 2000, 1500) + '\n' + box(610, 4000, 1000, 500, 1000));
  const sp = I.ifcParse(t).storeys[0].spaces[0]; near(sp.area, 22.04, 'the area as before'); near(sp.hole, 3.5, 'two shafts, 3 + 0.5 m²'); });
test('a faceted room: the inner lines of its lowest face', () => {
  const z = h => [[0, 0], [5800, 0], [5800, 3800], [0, 3800]].map(p => [...p, h]), i = h => [[1000, 1000], [2000, 1000], [2000, 3000], [1000, 3000]].map(p => [...p, h]); let n = 700; const L = [], loop = ps => { const ids = ps.map(p => { L.push('#' + (++n) + '=IFCCARTESIANPOINT((' + p.map(v => v.toFixed(1)).join(',') + '));'); return n; }); L.push('#' + (++n) + '=IFCPOLYLOOP((#' + ids.join(',#') + '));'); return n; };
  const fs2 = [0, 2800].map(h => { const o = loop(z(h)), k = loop(i(h)); L.push('#' + (++n) + '=IFCFACEOUTERBOUND(#' + o + ',.T.);', '#' + (n + 1) + '=IFCFACEBOUND(#' + k + ',.F.);', '#' + (n + 2) + '=IFCFACE((#' + n + ',#' + (n + 1) + '));'); n += 2; return n; });
  L.push('#' + (++n) + '=IFCCLOSEDSHELL((#' + fs2.join(',#') + '));'); const sh = n; const t = more(put(put(MINI, "'Body','SweptSolid',(#306)", "'Body','Brep',(#699)"), '#306=IFCEXTRUDEDAREASOLID(#307,#21,#23,2800.);', '#699=IFCFACETEDBREP(#' + sh + ');'), L.join('\n'));
  const sp = I.ifcParse(t).storeys[0].spaces[0]; near(sp.area, 22.04, 'the area as before'); near(sp.hole, 2, 'the shaft'); near(sp.h, 2.8, 'height'); });
test('no inner lines: no hole', () => { assert.ok(!I.ifcParse(MINI).storeys[0].spaces[0].hole); });

// K45: a wall that is as high as two levels stands on the lower one only: said, not silent
const two = require('../../tests_mr/v8_two.js');
const HIGH = put(two(MINI), '#137=IFCEXTRUDEDAREASOLID(#195,#21,#23,2800.);', '#137=IFCEXTRUDEDAREASOLID(#195,#21,#23,6000.);');
test('walls that run up through the next level are named', () => {
  const r = I.ifcParse(HIGH); assert.deepEqual(r.storeys.map(s => s.name), ['Ground', 'First']); assert.deepEqual(r.storeys[0].over, [{ n: 1, names: ['First'] }]); assert.deepEqual(r.storeys[1].over, []);
  near(r.storeys[0].walls.find(w => w.name === 'West').h, 6, 'its height');
  assert.deepEqual(I.ifcParse(two(MINI)).storeys[0].over, [], 'a wall of its own level');
  assert.deepEqual(I.ifcParse(put(two(MINI), '#137=IFCEXTRUDEDAREASOLID(#195,#21,#23,2800.);', '#137=IFCEXTRUDEDAREASOLID(#195,#21,#23,4000.);')).storeys[0].over, [], '1 m above the next floor is a parapet, not a storey');
});

// K50: a file that stops in the middle is refused; K53: a comment inside a record, no unit of length, a wall end beside a corner; K44 (5): a loop smaller than its walls
test('a file without its end is refused', () => {
  assert.throws(() => I.ifcParse(MINI.slice(0, MINI.indexOf('#400=IFCDOOR'))), /not complete/); assert.throws(() => I.ifcParse(MINI.replace('END-ISO-10303-21;', '')), /not complete/);
  assert.equal(I.ifcParse(MINI.trimEnd() + '\r\n\r\n').storeys[0].walls.length, 4); assert.throws(() => I.ifcParse('hello'), /not an IFC/); });
test('a comment inside a record loses nothing', () => {
  const s = I.ifcParse(put(MINI, "$,'West',$", "/* it's; the #1 west (wall) */ $,'West /* here */',$")).storeys[0]; assert.equal(s.walls.length, 4); assert.ok(s.walls.some(w => w.name === 'West /* here */'), 'the same signs in a name stay'); assert.deepEqual(s.skipped, []);
  assert.equal(I.ifcParse(put(MINI, "'East',$,$,#111,#112", "'East',$,/* a; b */$,#111,#112")).storeys[0].openings.length, 1); });
test('no unit of length: the reader asks', () => {
  const t = put(MINI, '#10=IFCUNITASSIGNMENT((#11,#12));', '#10=IFCUNITASSIGNMENT((#12));'); assert.equal(I.ifcParse(t).noUnit, true); near(I.ifcParse(t, null, { unit: 'mm' }).storeys[0].spaces[0].area, 22.04, 'millimetres'); near(I.ifcParse(t, null, { unit: 'm' }).storeys[0].spaces[0].area, 22040000, 'metres'); assert.ok(!I.ifcParse(MINI).noUnit);
  near(I.ifcParse(MINI, null, { unit: 'm' }).storeys[0].spaces[0].area, 22.04, 'the unit in the file counts'); });
test('a wall that ends beside a closed corner leaves the corner closed', () => {
  const box4 = [['s', [0, 0], [6, 0]], ['e', [6, 0], [6, 4]], ['n', [6, 4], [0, 4]], ['w', [0, 4], [0, 0]]].map(([id, a, b]) => ({ id, a, b, t: 0.2 })), p = { id: 'p', a: [0.15, 0.12], b: [0.15, 1.5], t: 0.1 }, q = { id: 'q', a: [-0.15, 0.12], b: [-0.15, 1.5], t: 0.1 };
  [[...box4, p], [p, ...box4], [...box4, q], [q, ...box4]].forEach((ws, i) => { const f = W.wcFaces(W.wcHeal(ws)); near(Math.max(...f.map(x => x.area)), 5.8 * 3.8, 'order ' + i, 0.4); assert.equal(f.length, 1); });
  const loose = W.wcHeal([{ id: 's', a: [0.05, 0], b: [6, 0], t: 0.2 }, { id: 'w', a: [0, 4], b: [0, 0.06], t: 0.2 }]); assert.deepEqual([loose[0].a, loose[1].b], [[0, 0], [0, 0]], 'a loose corner still closes'); });
test('a loop smaller than its walls is no room', () => {
  const sq = (d, t) => [['a', [0, 0], [d, 0]], ['b', [d, 0], [d, d]], ['c', [d, d], [0, d]], ['e', [0, d], [0, 0]]].map(([id, a, b]) => ({ id, a, b, t }));
  assert.equal(W.wcFaces(sq(0.1, 0.2)).length, 0); assert.equal(W.wcFaces(sq(0.2, 0.2)).length, 0); assert.equal(W.wcFaces(sq(0.5, 0.2)).length, 1); near(W.wcFaces(sq(3, 0.2))[0].area, 2.8 * 2.8); });

// E4, P3: an indexed curve (the way Revit writes IFC4) follows its segments: straight pieces and arcs, not only its points one after the other
const ARC2D = '#905=IFCCARTESIANPOINTLIST2D(((1900.,0.),(5800.,0.),(5800.,3800.),(1900.,3800.),(0.,1900.)));', POLY = '#308=IFCPOLYLINE((#28,#309,#310,#311,#28));';
const ixed = (seg, list) => put(MINI, POLY, '#308=IFCINDEXEDPOLYCURVE(#905,' + seg + ',.F.);\n' + (list || ARC2D));
const spaceOf = t => I.ifcParse(t).storeys[0].spaces[0], perOf = o => o.reduce((s, p, i) => { const q = o[(i + 1) % o.length]; return s + Math.hypot(q[0] - p[0], q[1] - p[1]); }, 0);
const same = (a, b, m) => { near(a.area, b.area, m + ': area', 1e-4); assert.equal(a.outline.length, b.outline.length, m + ': points'); near(perOf(a.outline), perOf(b.outline), m + ': perimeter', 1e-4); };
const TRIM = put(MINI, POLY, '#308=IFCCOMPOSITECURVE((#901,#902),.F.);\n#901=IFCCOMPOSITECURVESEGMENT(.CONTINUOUS.,.T.,#903);\n#902=IFCCOMPOSITECURVESEGMENT(.CONTINUOUS.,.T.,#904);\n#903=IFCPOLYLINE((#906,#309,#310,#907));\n#906=IFCCARTESIANPOINT((1900.,0.));\n#907=IFCCARTESIANPOINT((1900.,3800.));\n#904=IFCTRIMMEDCURVE(#908,(#907),(#906),.T.,.CARTESIAN.);\n#908=IFCCIRCLE(#909,1900.);\n#909=IFCAXIS2PLACEMENT2D(#912,$);\n#912=IFCCARTESIANPOINT((1900.,1900.));');
test('a room with a half round end: the same figures as with a trimmed circle', () => { const a = spaceOf(ixed('(IFCLINEINDEX((1,2)),IFCLINEINDEX((2,3)),IFCLINEINDEX((3,4)),IFCARCINDEX((4,5,1)))')), b = spaceOf(TRIM); near(a.area, 3.8 * 3.9 + 6 * Math.sin(Math.PI / 12) * 1.9 * 1.9, 'the area', 1e-4); same(a, b, 'half round');
  same(spaceOf(ixed('(IFCLINEINDEX((1,2,3,4)),IFCARCINDEX((4,5,1)))')), b, 'one line of four points'); same(spaceOf(ixed('(IFCARCINDEX((1,5,4)),IFCLINEINDEX((4,3,2,1)))')), b, 'drawn the other way round');
  same(spaceOf(ixed('(IFCLINEINDEX((1,2,3,4)),IFCARCINDEX((4,5,1)))', '#905=IFCCARTESIANPOINTLIST3D(((1900.,0.,0.),(5800.,0.,0.),(5800.,3800.,0.),(1900.,3800.,0.),(0.,1900.,0.)));')), b, 'points with three numbers'); });
test('an arc that is less than half a circle ends exactly on its points', () => { const t = ixed('(IFCLINEINDEX((1,2,3,4)),IFCARCINDEX((4,5,1)))', ARC2D.replace('(0.,1900.)', '(1500.,1900.)')), o = spaceOf(t).outline, has = (x, y) => o.some(p => Math.hypot(p[0] - x, p[1] - y) < 1e-6), R = (1.9 * 1.9 + 0.4 * 0.4) / 0.8, s = Math.asin(1.9 / R); assert.ok(has(2, 0.1) && has(2, 3.9), JSON.stringify(o)); near(Math.min(...o.map(p => p[0])), 1.6, 'its deepest point', 1e-6); near(spaceOf(t).area, 3.8 * 3.9 + R * R * (s - Math.sin(s) * Math.cos(s)), 'area (straight pieces of 15 degrees or less)', 0.07); });
test('three points of an arc on one line are a straight piece, no segments is the list of points, a broken list does not stop the import', () => { const rect = '#905=IFCCARTESIANPOINTLIST2D(((0.,0.),(5800.,0.),(5800.,3800.),(0.,3800.),(0.,1900.)));';
  near(spaceOf(ixed('(IFCLINEINDEX((1,2,3,4)),IFCARCINDEX((4,5,1)))', rect)).area, 22.04, 'straight', 1e-6); const plain = spaceOf(ixed('$')); near(plain.area, 3.8 * 3.9 + 1.9 * 1.9, 'the five points', 1e-6);
  for (const bad of ['(IFCLINEINDEX((1,2)),IFCARCINDEX((4,9,1)))', '(IFCLINEINDEX((0,2)))', '(IFCARCINDEX((1,2)))', '(IFCLINEINDEX((1)))', '()', '($)']) same(spaceOf(ixed(bad)), plain, bad); });
const AXIS = "#135=IFCSHAPEREPRESENTATION(#20,'Axis','Curve2D',(#117));", roundWall = l => put(MINI, AXIS, "#135=IFCSHAPEREPRESENTATION(#20,'Axis','Curve2D',(#910));\n" + l);
test('a half round wall: the same walls as with a trimmed circle', () => { const W0 = t => I.ifcParse(t).storeys[0].walls.map(w => [w.name, w.t, ...w.a, ...w.b].map(v => typeof v === 'number' ? Math.round(v * 1e4) / 1e4 + 0 : v)).sort(), a = W0(roundWall('#910=IFCINDEXEDPOLYCURVE(#911,(IFCARCINDEX((1,2,3))),.F.);\n#911=IFCCARTESIANPOINTLIST2D(((0.,0.),(2000.,-2000.),(4000.,0.)));')),
  b = W0(roundWall('#910=IFCTRIMMEDCURVE(#911,(#913),(#914),.T.,.CARTESIAN.);\n#911=IFCCIRCLE(#912,2000.);\n#912=IFCAXIS2PLACEMENT2D(#915,$);\n#913=IFCCARTESIANPOINT((0.,0.));\n#914=IFCCARTESIANPOINT((4000.,0.));\n#915=IFCCARTESIANPOINT((2000.,0.));')); assert.ok(a.length > 12, a.length + ' walls'); assert.deepEqual(a, b); });
