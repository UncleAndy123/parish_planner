/* Windows only: runs the built exe, changes the schedule, closes it, and checks a second launch still has the change.
   Usage: node test/smoke.js dist/parish-planner.exe */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { setTimeout as wait } from 'node:timers/promises';
import { chromium } from 'playwright';

const exe = process.argv[2], PORT = 9333;

async function retry(what, fn) {
  let last;
  for (let i = 0; i < 60; i++) {
    try { return await fn(); } catch (e) { last = e; await wait(1000); }
  }
  throw new Error(`Timed out: ${what}`, { cause: last });
}

/* Launch the exe, run `use` against its page, then close Edge properly so it saves its storage */
async function session(use) {
  assert.equal(spawnSync(exe, [`--remote-debugging-port=${PORT}`]).status, 0, 'exe exit code');
  const browser = await retry('Edge to start', () => chromium.connectOverCDP(`http://127.0.0.1:${PORT}`));
  const page = await retry('the app page', async () => {
    const p = browser.contexts().flatMap(c => c.pages()).find(p => p.url().endsWith('/ParishPlanner/index.html'));
    assert.ok(p);
    await p.waitForSelector('.cell', { timeout: 1000 });
    return p;
  });
  const result = await use(page);
  await wait(1000);
  await (await browser.newBrowserCDPSession()).send('Browser.close').catch(() => {});
  await retry('Edge to close', () => fetch(`http://127.0.0.1:${PORT}/json/version`).then(() => { throw new Error('still open'); }, () => {}));
  await wait(2000);
  return result;
}

const read = p => p.evaluate(() => JSON.stringify(planner.state()));
const saved = await session(async p => { await p.click('#gen'); return read(p); });
assert.equal(await session(read), saved, 'the schedule survives closing the app');
console.log('exe opens the app and keeps its data');
process.exit(0);
