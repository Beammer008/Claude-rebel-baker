'use strict';
// REBEL BAKER prototype — regression tests (no dependencies). Run: node run-tests.js
// These tests lock in behaviour that was checked by hand during development.
// They are NOT a test on iPhone Safari and do not check layout (HTML/CSS).
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const all = html.split('<script>')[1].split('</script>')[0];
const cut = all.lastIndexOf('load();S.lib.forEach');
const pre = all.slice(0, cut), fin = all.slice(cut);
const fx = n => fs.readFileSync(path.join(__dirname, n), 'utf8');
let pass = 0, fail = 0;
function check(name, cond, extra) {
  if (cond) { pass++; console.log('PASS ' + name); }
  else { fail++; console.log('FAIL ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra) : '')); }
}
function boot(text) {
  const store = {}, box = {}, vals = { '#tx': text || '', '#in': '' };
  const doc = {
    querySelector: q => new Proxy({}, {
      set(t, k, v) { if (k === 'innerHTML') box[q] = v; return true; },
      get(t, k) { if (k === 'value') return vals[q] || ''; if (k === 'style') return {}; return () => {}; }
    }),
    createElement: () => ({ style: {}, click() {} }), body: { appendChild() {} }
  };
  const ls = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
  const names = 'S,doImp,confirmImp,reviewImp,vRev,pl,match,matchQ,suggest,totals,cost,gx,rc,pn,fit,setPre,grps,sp,mvRow,sortW,sum,bkCheck,bkData,noP,pnm,ing,TYPES,guessType,toG,setU,scaleR,stepParts,setPartSteps,VER,saveIng,isDraft';
  const f = new Function('document', 'window', 'localStorage', pre + ';render=()=>{};openRec=id=>{S.cur=id;S.view="edit"};' + fin + ';return {' + names + '}');
  const a = f(doc, {}, ls); a.box = box; a.vals = vals; return a;
}
const near = (a, b, e = 0.01) => Math.abs(a - b) <= e;

// ---------- 1. HONEY TOFFEE CAKE (Thai recipe with parts, sub-headings, notes) ----------
{
  const a = boot(fx('fixture-honey-toffee-cake.txt')); a.doImp();
  const { r, L, V } = a.S.rv;
  check('honey: name', r.name === 'HONEY TOFFEE CAKE', r.name);
  check('honey: yield 8', r.pieces === 8, r.pieces);
  check('honey: two parts', JSON.stringify(a.grps(r)) === JSON.stringify(['เนื้อเค้ก', 'Toffee Topping']), a.grps(r));
  check('honey: sub-headings egg yolk / egg white kept', ['ไข่แดง', 'ไข่ขาว'].every(s => r.rows.some(x => x.sub === s)));
  check('honey: 16 steps', r.steps.filter(x => !/^##/.test(x)).length === 16, r.steps.length);
  check('honey: recipe-specific notes captured', /ไม่ใช้ SP/.test(r.note || ''));
  check('honey: no note text leaked into steps', !r.steps.some(x => /ไม่ใช้ SP|สูตรเฉพาะ/.test(x)));
  check('honey: exactly the 4 expected unmatched', L.map(u => u.name).sort().join('|') === ['น้ำตาล Bakery Sugar', 'น้ำมันรำข้าว', 'เนยเค็ม', 'เม็ดมะม่วงหิมพานต์'].sort().join('|'), L.map(u => u.name));
  check('honey: "ประมาณ" does not cause approximate matches', V.length === 0, V);
  check('honey: suggestion เนยเค็ม -> เนยสด', a.suggest('เนยเค็ม')[0] && a.suggest('เนยเค็ม')[0].th === 'เนยสด');
  check('honey: suggestion น้ำมันรำข้าว -> น้ำมันพืช', a.suggest('น้ำมันรำข้าว')[0] && a.suggest('น้ำมันรำข้าว')[0].th === 'น้ำมันพืช');
  const y = r.rows.filter(x => x.part === 'y'), w = r.rows.filter(x => x.part === 'w');
  check('honey: egg yolk row = egg, 4 pcs -> 76 g', y.length === 1 && y[0].q === 4 && y[0].u === 'pc' && near(y[0].g, 76, 0.1), y);
  check('honey: egg white row = egg, 4 pcs -> 144 g', w.length === 1 && near(w[0].g, 144, 0.1), w);
  check('honey: yolk + white cost = 4 eggs (no double count)', near(a.cost(y[0]) + a.cost(w[0]), 18.0), a.cost(y[0]) + a.cost(w[0]));
  const salt = r.rows.find(x => x.name === 'เกลือ');
  check('honey: salt 1/4 tsp kept as written', salt && salt.q === 0.25 && salt.u === 'tsp', salt);
  check('honey: salt weight not invented (no grams-per-cup data) + warning shown', salt && salt.g === 0 && /ยังไม่ตั้งกรัมต่อถ้วย/.test(a.rc(salt, 0)), salt && a.rc(salt, 0));
  a.vRev(); check('honey: review screen renders confirm button', /ยืนยันและสร้างสูตร/.test(a.box['#app']));
  const nLib = a.S.lib.length;
  a.S.rv.L.forEach(u => { if (/รำข้าว/.test(u.name)) u.c = 'skip'; if (/Bakery/.test(u.name)) u.c = 'l:' + a.S.lib.find(i => i.th === 'น้ำตาลทราย').id; });
  a.confirmImp();
  const rr = a.S.rec[0];
  check('honey: nothing created before confirm, 2 new items after', a.S.lib.length - nLib === 2, a.S.lib.length - nLib);
  check('honey: all remaining rows matched', rr.rows.every(x => !x.name || x.id));
  check('honey: alias learned for Bakery Sugar', /Bakery Sugar/.test(a.S.lib.find(i => i.th === 'น้ำตาลทราย').al || ''));
  check('honey: new ingredients flagged as no price', a.S.lib.filter(i => /เนยเค็ม|เม็ดมะม่วง/.test(i.th)).every(a.noP));
  check('honey: water is free, not flagged', !a.noP(a.S.lib.find(i => i.th === 'น้ำ')));
  // pan section must start blank
  a.S.cur = rr.id; a.S.view = 'edit'; a.pn(rr); a.fit();
  check('pan: blank until user chooses', /เลือกภาชนะและประเภทขนมเพื่อเริ่มคำนวณ/.test(a.box['#pf']));
  a.setPre('s8'); a.pn(rr).type = 'cake'; a.pn(rr).grp = 'เนื้อเค้ก'; a.fit();
  check('pan: part selection limits weight to chosen part', /เฉพาะส่วน เนื้อเค้ก/.test(a.box['#pf']), a.box['#pf']);
  // reordering across the boundary keeps group labels by position
  const gi = rr.rows.findIndex(x => x.grp === 'Toffee Topping'), before = rr.rows[gi - 1].grp;
  a.mvRow(gi, -1);
  check('reorder: group labels stay by position', rr.rows[gi - 1].grp === before && rr.rows[gi].grp === 'Toffee Topping');
  // per-part steps editing keeps markers
  a.setPartSteps(1, 'ข้อ 1\nข้อ 2');
  check('steps: part headings kept after editing', rr.steps.filter(x => /^##/.test(x)).join(',') === '## เนื้อเค้ก,## Toffee Topping', rr.steps.filter(x => /^##/.test(x)));
  check('cook mode: steps carry part label', a.sp(rr).some(s => s.g === 'Toffee Topping'));
  // scaling
  const g0 = rr.rows.find(x => x.id && x.g > 0).g; a.scaleR(2);
  check('scale x2 doubles grams', near(rr.rows.find(x => x.id && x.g > 0).g, g0 * 2, 0.11));
}

// ---------- 2. LAYERED ENTREMETS (synthetic fixture: English, numbered upper-case part headings, metadata, composition list) ----------
{
  const text = fx('fixture-layered-entremets-synthetic.txt');
  // independent count of ingredient bullets (state machine, does not use app code)
  let inIng = false, expectedRows = 0;
  text.split('\n').forEach(l => {
    const t = l.trim();
    if (/^ingredients$/i.test(t)) inIng = true;
    else if (/^method$/i.test(t) || /^\d+\.\s+[A-Z]/.test(t)) inIng = false;
    else if (inIng && /^\*\s+.+\d/.test(t)) expectedRows++;
  });
  const a = boot(text); a.doImp();
  const { r, L } = a.S.rv;
  check('entremets: yield 6', r.pieces === 6, r.pieces);
  check('entremets: 7 parts with ingredients (incl. accented heading)', a.grps(r).length === 7 && a.grps(r).includes('Vanilla Caramel Crémeux'), a.grps(r));
  check('entremets: only real ingredient rows imported (composition summary skipped)', r.rows.length === expectedRows, { got: r.rows.length, expected: expectedRows });
  check('entremets: assembly steps kept under their own heading', r.steps.includes('## Assembly'), r.steps.filter(x => /^##/.test(x)));
  check('entremets: source/metadata go to notes', /Original recipe/.test(r.note) && /Source:/.test(r.note));
  check('entremets: nothing leaked into steps', !r.steps.some(x => /Original recipe|COMPOSITION|^Source:|LAYER/.test(x)));
  ['Almond Powder', 'Vanilla Bean', 'Cocoa Butter', 'Condensed Milk', 'Milk Chocolate', 'Cream'].forEach(n =>
    check('entremets: "' + n + '" is NOT silently matched to a wrong library item', r.rows.filter(x => x.name === n).length > 0 && r.rows.filter(x => x.name === n).every(x => !x.id), r.rows.filter(x => x.name === n)));
  const n1 = r.rows.filter(x => x.prep === 'N1'), n2 = r.rows.filter(x => x.prep === 'N2');
  check('entremets: "Sugar N1/N2" -> sugar with N1/N2 tag', n1.length >= 2 && n2.length >= 2 && n1.every(x => x.id) && n2.every(x => x.id), { n1: n1.length, n2: n2.length });
  check('entremets: percentage becomes tag (Orange Liqueur 40%)', r.rows.some(x => /^Orange Liqueur/.test(x.name) && x.prep === '40%'));
  check('entremets: egg whites / yolk / whole egg all map to egg', r.rows.filter(x => x.part === 'w').length === 1 && r.rows.filter(x => x.part === 'y').length === 2);
  check('entremets: review lists the unmatched names', ['Almond Powder', 'Cocoa Butter', 'Vanilla Bean'].every(n => L.some(u => u.name === n)), L.map(u => u.name));
  a.confirmImp(); const rr = a.S.rec[0];
  check('entremets: after confirm every row has a library item', rr.rows.every(x => !x.name || x.id));
}

// ---------- 3. Parser / units / matching ----------
{
  const a = boot('');
  const p1 = a.pl('2 ถ้วย แป้งอเนกประสงค์'), p2 = a.pl('1/2 cup butter'), p3 = a.pl('1 cup (120g) flour'), p4 = a.pl('2 eggs');
  check('units: 2 cups AP flour = 240 g', p1 && near(p1.g, 240, 0.1), p1);
  check('units: 1/2 cup butter = 113.5 g', p2 && near(p2.g, 113.5, 0.1), p2);
  check('units: explicit grams in brackets win', p3 && p3.g === 120, p3);
  check('units: 2 eggs = 110 g (55 g each)', p4 && near(p4.g, 110, 0.1), p4);
  const p5 = a.pl('ผงโกโก้ประมาณ 15 กรัม');
  check('match: "ประมาณ" ignored, exact match', p5 && p5.id && !p5.mt && p5.name === 'ผงโกโก้', p5);
  check('match: unknown name does not match water via "น้ำ"', !a.match('น้ำตาล Bakery Sugar'));
  check('match: Vanilla Bean is not vanilla extract', !a.match('Vanilla Bean'));
  check('match: common alias flour -> AP flour (sure)', a.matchQ('flour').tier === 'sure' && a.matchQ('flour').item.th === 'แป้งอเนกประสงค์');
  check('match: ingredient with prep tag', (a.pl('butter, softened 100 g') || {}).prep === 'อุณหภูมิห้อง');
  check('measure: grams-per-cup missing => 0 g (no invented value)', a.toG(1, 'cup', { cup: 0 }) === 0 && a.toG(1, 'cup', undefined) === 0);
}

// ---------- 4. Library defaults, flags, backup validation ----------
{
  const a = boot('');
  const egg = a.S.lib.find(i => i.th === 'ไข่ไก่');
  check('library: egg 55 g with yolk 19 + white 36', egg.pc === 55 && egg.pcy + egg.pcw === 55, egg);
  check('library: seeded grams-per-cup labelled as estimate', a.S.lib.filter(i => i.cup).every(i => i.cupSrc === 'est'));
  check('library: auto category (egg/salt/chocolate)', a.guessType('Egg') === 'egg' && a.guessType('Salt') === 'seas' && a.guessType('Dark Chocolate') === 'choc');
  check('backup: good data passes validation', a.bkCheck(JSON.parse(a.bkData())).length === 0);
  const bad = JSON.parse(a.bkData()); bad.rec[0].rows[0].id = 'missing-id';
  check('backup: broken reference is rejected', a.bkCheck(bad).length > 0);
  check('backup: wrong structure is rejected', a.bkCheck({ foo: 1 }).length > 0);
  check('version string present', typeof a.VER === 'string' && a.VER.length > 0, a.VER);
}

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
