// Browser check for the wallet layer, against a MOCK window.adena. It proves the
// site builds the right /vm.m_call message and shows the right toasts. It does
// not prove a real wallet or a real chain accepts it.
//
//   cd web && VITE_REALM=gno.land/r/test/cairnlight/v0 npx vite build --outDir dist-wallet && npx vite preview --outDir dist-wallet --port 4174 &
//   node scripts/web-wallet-check.cjs [url]    (the no-realm case uses the normal build on 4173: pass NOREALM=url)
const { chromium } = require('playwright');
const url = process.argv[2] || 'http://localhost:4174/';
const noRealm = process.env.NOREALM || '';
let failed = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ' (' + detail + ')' : ''}`);
  if (!ok) failed++;
};

const mock = (behaviour) => () => {
  sessionStorage.setItem('cl-intro', '1');
  window.__calls = [];
  window.adena = {
    AddEstablish: async () => ({ code: 0, status: 'success', type: 'CONNECTION_SUCCESS', data: {} }),
    GetAccount: async () => ({ code: 0, status: 'success', type: 'GET_ACCOUNT', data: { address: 'g1mockaddressxxxxxxxxxxxxxxxxxxxxxxxxxx' } }),
    DoContract: async (req) => {
      window.__calls.push(req);
      if (window.__behaviour === 'reject') return { code: 4000, status: 'failure', type: 'TRANSACTION_REJECTED', message: 'rejected' };
      if (window.__behaviour === 'chain') return { code: 4001, status: 'failure', type: 'TRANSACTION_FAILED', message: 'you cannot vote on your own card' };
      return { code: 0, status: 'success', type: 'TRANSACTION_SUCCESS', data: { hash: 'HASHabcdefghijklmnop', height: '10' } };
    },
  };
  window.__behaviour = behaviour;
};

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  const p = await ctx.newPage();
  await p.addInitScript(mock('ok'));
  await p.goto(url + '#toolkit', { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);

  const vote = p.locator('.votepanel');
  await vote.scrollIntoViewIfNeeded();
  await p.waitForTimeout(1600);
  check('buttons are off until a valid id', await vote.getByRole('button', { name: 'Vote up' }).isDisabled());
  await p.fill('#vote-id', 'abc');
  check('a bad id is said to be bad', /whole number/.test(await vote.innerText()));
  check('the gnokey fallback is shown with the placeholder id', (await vote.locator('.vote-cmd').innerText()).includes('<card id>'));
  await p.fill('#vote-id', '7');
  check('fallback command now has the id', (await vote.locator('.vote-cmd').innerText()).includes("-args '7' -args true"));

  await vote.getByRole('button', { name: 'Vote up' }).click();
  await p.waitForSelector('.toast.ok');
  const calls = await p.evaluate(() => window.__calls);
  check('one DoContract call', calls.length === 1);
  const m = calls[0] && calls[0].messages[0];
  check('it is a /vm.m_call to Vote with the card id', m && m.type === '/vm.m_call' && m.value.func === 'Vote' && m.value.args.join() === '7,true' && m.value.pkg_path === 'gno.land/r/test/cairnlight/v0');
  check('the caller is the connected address', m && m.value.caller === 'g1mockaddressxxxxxxxxxxxxxxxxxxxxxxxxxx');
  check('the header shows the short address', /g1mocka…xxxx/.test(await p.locator('.btn.wallet').innerText()));
  const toasts = await p.locator('.toast').allInnerTexts();
  check('toasts say connected and sent', toasts.some((t) => /Connected/.test(t)) && toasts.some((t) => /Sent\./.test(t)));

  await p.evaluate(() => { window.__behaviour = 'reject'; });
  await vote.getByRole('button', { name: 'Vote down' }).click();
  await p.waitForSelector('.toast.error');
  check('a rejected popup is explained', /nothing was sent/.test(await p.locator('.toast.error').last().innerText()));
  await p.evaluate(() => { window.__behaviour = 'chain'; });
  await vote.getByRole('button', { name: 'Vote up' }).click();
  await p.waitForFunction(() => /own card/.test(document.querySelector('.toasts').innerText));
  check('a chain refusal shows the realm message', true);
  await p.locator('.toast-x').first().click();

  // phone width: no sideways scroll
  await p.setViewportSize({ width: 375, height: 800 });
  await p.waitForTimeout(300);
  check('no horizontal scroll at 375px', await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  await ctx.close();

  // no wallet installed
  const c2 = await b.newContext({ viewport: { width: 1280, height: 900 } });
  const q = await c2.newPage();
  await q.addInitScript(() => sessionStorage.setItem('cl-intro', '1'));
  await q.goto(url + '#toolkit', { waitUntil: 'networkidle' });
  await q.waitForTimeout(900);
  await q.locator('.btn.wallet').click();
  await q.waitForSelector('.toast.error');
  check('no wallet: told to install Adena or copy the command', /No wallet found/.test(await q.locator('.toast.error').innerText()));

  if (noRealm) {
    await q.goto(noRealm + '#toolkit', { waitUntil: 'networkidle' });
    await q.waitForTimeout(900);
    await q.fill('#vote-id', '7');
    check('no realm: vote buttons stay off and say why', (await q.getByRole('button', { name: 'Vote up' }).isDisabled()) && /no realm to write to/.test(await q.locator('.votepanel').innerText()));
  }
  await b.close();
  console.log(failed ? `${failed} failed` : 'all passed');
  process.exit(failed ? 1 : 0);
})();
