import { after, before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const APP = new URL('../index.html', import.meta.url).href;
const NOW = '2027-01-15T12:00:00';
let browser, page, errors;

/* Open a fresh copy of the app, with the clock held at `now` and optional saved data */
async function open({ now = NOW, saved, init } = {}) {
  const context = await browser.newContext({ timezoneId: 'America/New_York' });
  page = await context.newPage();
  errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', r => /^(https?|wss?):/.test(r.url()) && errors.push('network request: ' + r.url()));
  await page.clock.setFixedTime(new Date(now));
  if (init) await page.addInitScript(init);
  await page.goto(APP);
  if (saved) {
    await page.evaluate(x => localStorage.setItem('speaker-schedule-1', JSON.stringify(x)), saved);
    await page.reload();
  }
}
const state = () => page.evaluate(() => planner.state());
const broken = () => page.evaluate(() => [...planner.broken().values()]);
const openSpots = () => page.evaluate(() => planner.table().split('\n').slice(1).filter(l => l.endsWith(',')).length);
const planned = s => s.visits.filter(v => v.d >= s.rules.start);
const tab = name => page.click(`[data-t=${name}]`);

before(async () => { browser = await chromium.launch({ executablePath: process.env.CHROMIUM }); });
after(() => browser.close());
beforeEach(async t => {
  await open();
  t.after(async () => { await page.context().close(); assert.deepEqual(errors, []); });
});

test('sample schedule is full and breaks no rule, whatever the date', async () => {
  for (const now of [NOW, '2027-12-31T23:30:00', '2028-02-29T08:00:00', '2031-10-31T12:00:00']) {
    await page.context().close();
    await open({ now });
    await page.click('#gen');
    assert.deepEqual(await broken(), [], now);
    assert.equal(await openSpots(), 0, now);
  }
});

test('each church gets its own Sundays and months', async () => {
  const dates = await page.evaluate(() => {
    const of = c => planner.slots({ start: '2027-01', months: 12 }, [{ id: 'x', ...c }]).map(v => v.d);
    return {
      third: of({ nth: '3', every: 4, off: 1 }),
      last: of({ nth: 'L', every: 6, off: 0 }),
      pair: of({ nth: '13', every: 12, off: 0 }),
      all: of({ nth: 'all', every: 1, off: 0 }).length,
    };
  });
  assert.deepEqual(dates, {
    third: ['2027-02-21', '2027-06-20', '2027-10-17'],
    last: ['2027-01-31', '2027-07-25'],
    pair: ['2027-01-03', '2027-01-17'],
    all: 52,
  });
});

test('rules: home church, return gap, rest, time away, events, yearly limit', async () => {
  const why = (s, c, d, mine = []) => page.evaluate(([s, c, d, mine]) => planner.why(
    { home: 'h', skip: [], away: [], out: [], max: 0, ...s }, c, d, mine, { gap: 12, rest: 8 }), [s, c, d, mine]);
  const visit = (c, d) => [{ s: 's', c, d }];
  assert.equal(await why({}, 'a', '2027-06-06'), '');
  assert.equal(await why({}, 'h', '2027-06-06'), 'Home church');
  assert.match(await why({ skip: ['a'] }, 'a', '2027-06-06'), /go here/);
  assert.equal(await why({ away: ['2027-06'] }, 'a', '2027-06-06'), 'Unavailable');
  assert.match(await why({}, 'a', '2027-06-06', visit('a', '2026-07-05')), /^Here/);
  assert.equal(await why({}, 'a', '2027-06-06', visit('a', '2026-06-07')), '', 'gap counts months, not days');
  assert.match(await why({}, 'a', '2027-06-06', visit('b', '2027-07-25')), /^Out/, 'rest looks ahead too');
  assert.equal(await why({}, 'a', '2027-06-06', visit('b', '2027-08-01')), '');
  assert.match(await why({ max: 1 }, 'a', '2027-12-05', visit('b', '2027-01-03')), /Limit/);
  const wedding = d => ({ out: [{ d, c: 'a', note: 'Wedding', w: 2 }] });
  assert.match(await why(wedding('2027-05-23'), 'a', '2027-06-06'), /^Wedding here/);
  assert.equal(await why(wedding('2027-05-22'), 'a', '2027-06-06'), '');
  assert.equal(await why(wedding('2027-05-23'), 'b', '2027-06-06'), '');
  assert.equal(await why(wedding('2027-06-06'), 'b', '2027-06-06'), 'Wedding this day');
});

test('a clashing event turns a visit red, and fixing it leaves the rest alone', async () => {
  const s = await state(), v = planned(s).find(v => v.d > '2027-05');
  const others = x => x.visits.filter(o => o.d + o.c !== v.d + v.c).map(o => o.d + o.c + o.s).sort();
  await tab('events');
  await page.fill('#oDate', v.d);
  await page.selectOption('#oS', v.s);
  await page.selectOption('#oC', v.c);
  await page.click('#addE button');
  assert.equal((await broken()).length, 1);
  await page.click('#fill');
  const now = await state();
  assert.deepEqual(await broken(), []);
  assert.deepEqual(others(now), others(s));
  assert.notEqual(now.visits.find(o => o.d === v.d && o.c === v.c)?.s, v.s);
});

test('a hand-picked visit is locked and survives generating; undo reverses it', async () => {
  const first = page.locator('.cell').first(), was = await first.innerText();
  await first.click();
  await page.locator('.pick').first().click();
  const picked = await first.innerText();
  assert.notEqual(picked, was);
  for (let i = 0; i < 3; i++) await page.click('#gen');
  assert.equal(await first.innerText(), picked);
  for (let i = 0; i < 4; i++) await page.click('#undo');
  assert.equal(await first.innerText(), was);
});

test('a bigger share of visits sends a speaker out more, a smaller one less', async () => {
  await tab('people');
  for (const [i, share] of [[0, '3'], [1, '0.25']]) {
    await page.locator('[data-a=editS]').nth(i).click();
    await page.fill('#eShare', share);
    await page.click('[data-a=saveS]');
  }
  await page.click('#gen');
  const s = await state(), of = id => planned(s).filter(v => v.s === id).length;
  const [more, less, ...rest] = [...s.speakers].sort((a, b) => a.name.localeCompare(b.name)).map(p => of(p.id));
  assert.ok(more > Math.max(...rest), `${more} against ${rest}`);
  assert.ok(less < Math.max(...rest), `${less} against ${rest}`);
  assert.deepEqual(await broken(), []);
});

test('changing how often a church has guests moves and drops its visits', async () => {
  await tab('places');
  await page.locator('[data-when=every]').first().selectOption('4');
  await page.click('#fill');
  const s = await state(), dates = planned(s).filter(v => v.c === 'c0').map(v => v.d.slice(5, 7)).sort();
  assert.deepEqual(dates, ['02', '06', '10']);
  assert.deepEqual(await broken(), []);
});

test('moving to a new year keeps the old schedule as history', async () => {
  const s = await state(), old = s.visits.map(v => v.d + v.c + v.s).sort();
  await page.fill('#start', '2028-02');
  await page.locator('#start').dispatchEvent('change');
  await page.click('#gen');
  const now = await state();
  assert.deepEqual(now.visits.filter(v => v.d < '2028-02').map(v => v.d + v.c + v.s).sort(), old);
  assert.ok(planned(now).length > 40);
  assert.deepEqual(await broken(), []);
});

test('removing a speaker keeps their history and opens their future spots', async () => {
  await tab('people');
  await page.locator('[data-a=editS]').first().click();
  await page.click('[data-a=delS]');
  assert.ok(await openSpots() > 0);
  await page.click('#fill');
  assert.equal(await openSpots(), 0);
});

test('data saved by older versions still loads', async () => {
  const s = await state();
  for (const [freq, every, nth] of [['m1', 1, '2'], ['m3', 3, '2'], ['w2', 1, '13'], ['w1', 1, 'all']]) {
    const old = structuredClone(s);
    old.rules.freq = freq;
    old.rules.nth = '2';
    for (const c of old.churches) { delete c.every; delete c.off; delete c.nth; }
    for (const p of old.speakers) { delete p.out; delete p.share; }
    await page.context().close();
    await open({ saved: old });
    const now = await state();
    assert.deepEqual([now.churches[0].every, now.churches[0].nth], [every, nth], freq);
    assert.equal(now.speakers[0].share, 1);
    assert.equal(now.visits.length, s.visits.length);
    await page.click('#gen');
    assert.deepEqual(await broken(), []);
  }
});

test('backup and CSV downloads; a backup restores exactly', async () => {
  await page.click('#gen');
  await tab('files');
  const save = async a => {
    const [d] = await Promise.all([page.waitForEvent('download'), page.click(`[data-a=${a}]`)]);
    return readFileSync(await d.path(), 'utf8');
  };
  const csv = (await save('csv')).split('\n'), backup = await save('json'), s = await state();
  assert.equal(csv[0], 'Date,Church,Speaker');
  assert.equal(csv.length - 1, planned(s).length);
  await page.context().close();
  await open();
  await tab('files');
  await page.setInputFiles('#load', { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(backup) });
  await page.waitForFunction(() => document.getElementById('toast').textContent === 'Backup restored.');
  assert.deepEqual(await state(), s);
});

test('clearing sample data leaves an empty planner that can be filled in', async () => {
  const s = await state();
  await page.click('[data-a=clearDemo]');
  const empty = await state();
  assert.deepEqual([empty.churches, empty.speakers, empty.visits], [[], [], []]);
  assert.deepEqual(empty.rules, s.rules);
  assert.ok(await page.locator('#demo').isHidden());
  await tab('plan');
  assert.ok(await page.locator('#empty').isVisible());
  await page.click('#undo');
  assert.deepEqual(await state(), s);
  await page.click('[data-a=clearDemo]');
  await tab('people');
  await page.click('#people summary');
  await page.fill('#sBulk', 'Ann One, North\nBob Two, South\nCal Three, East\nDon Four, West');
  await page.click('[data-a=bulkAdd]');
  await page.click('#gen');
  assert.equal((await state()).churches.length, 4);
  assert.ok(planned(await state()).length > 0);
  assert.deepEqual(await broken(), []);
});

test('clearing sample data keeps what the user renamed or added', async () => {
  const rename = async (t, edit, save, name) => {
    await tab(t);
    await page.locator(`[data-a=${edit}]`).first().click();
    await page.fill('#eName', name);
    await page.click(`[data-a=${save}]`);
  };
  await rename('places', 'editC', 'saveC', 'Real Church');
  await rename('people', 'editS', 'saveS', 'Real Speaker');
  await page.fill('#sName', 'Added Speaker');
  await page.selectOption('#sHome', { label: 'Mill Creek' });
  await page.click('#addS button');
  await page.click('[data-a=clearDemo]');
  const s = await state();
  assert.deepEqual(s.churches.map(c => c.name), ['Real Church']);
  assert.deepEqual(s.speakers.map(p => p.name), ['Real Speaker', 'Added Speaker']);
  assert.equal(s.speakers[1].home, '', 'a removed church is no longer anyone\'s home');
  assert.deepEqual(await broken(), []);
});

test('names are shown as text, never run as markup', async () => {
  await tab('people');
  await page.fill('#sName', '<img src=x onerror="document.title=1">');
  await page.click('#addS button');
  assert.equal(await page.locator('#sList img').count(), 0);
  assert.equal(await page.title(), 'Parish Planner');
});

test('a second window picks up changes instead of overwriting them', async () => {
  const other = await page.context().newPage();
  await other.goto(APP);
  await page.click('#gen');
  await other.waitForFunction(x => JSON.stringify(planner.state()) === x, JSON.stringify(await state()));
});

test('works with browser storage blocked, and fits a phone', async () => {
  await page.context().close();
  await open({ init: "Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked')}})" });
  await page.click('#gen');
  assert.ok(await page.locator('.cell').count() > 40);
  await page.setViewportSize({ width: 360, height: 740 });
  for (const t of ['plan', 'people', 'places', 'events', 'past', 'files']) {
    await tab(t);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= 360, t);
  }
});
