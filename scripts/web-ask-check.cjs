// Browser check for the Ask form, the FAQ and the footer. The wallet is a MOCK.
//
//   cd web && VITE_REALM=gno.land/r/test/cairnlight/v0 npx vite build --outDir dist-wallet && npx vite preview --outDir dist-wallet --port 4174 &
//   node scripts/web-ask-check.cjs [url]
const { chromium } = require('playwright');
const url = process.argv[2] || 'http://localhost:4174/';
let failed = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ' (' + detail + ')' : ''}`);
  if (!ok) failed++;
};

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  const p = await ctx.newPage();
  await p.addInitScript(() => {
    sessionStorage.setItem('cl-intro', '1');
    window.__calls = [];
    window.adena = {
      AddEstablish: async () => ({ code: 0, status: 'success', type: 'CONNECTION_SUCCESS', data: {} }),
      GetAccount: async () => ({ code: 0, status: 'success', data: { address: 'g1mockaddressxxxxxxxxxxxxxxxxxxxxxxxxxx' } }),
      DoContract: async (r) => { window.__calls.push(r); return { code: 0, status: 'success', type: 'TRANSACTION_SUCCESS', data: { hash: 'HASHabcdefghijklmnop' } }; },
    };
  });
  await p.goto(url + '#ask', { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const form = p.locator('.askform');
  await form.scrollIntoViewIfNeeded();
  await p.waitForTimeout(1600);

  const post = form.getByRole('button', { name: 'Post question' });
  check('post is off with an empty form', await post.isDisabled());
  await p.fill('#ask-q-title', 'package std is not in std');
  await p.fill('#ask-q-err', 'main.gno:3:8: package std is not in std (/opt/gno/gnovm/stdlibs/std)');
  check('post is on once title and error are filled', await post.isEnabled());
  check('a gnokey command is shown', (await form.locator('.vote-cmd').innerText()).includes('-func Ask'));
  await post.click();
  await p.waitForSelector('.toast.ok');
  const calls = await p.evaluate(() => window.__calls);
  const v = calls[0] && calls[0].messages[0].value;
  check('Ask is sent with title, body, error, no fingerprint', v && v.func === 'Ask' && v.args[0] === 'package std is not in std' && v.args[2].includes('package std is not in std') && v.args[3] === '' && v.args[4] === '');
  check('a lasting posted message stays in the form', /Question posted/.test(await form.locator('.sent.ok').innerText()));
  check('the form is cleared after a send', (await p.inputValue('#ask-q-title')) === '' && (await p.inputValue('#ask-q-err')) === '');
  check('the on-chain panel is on the page', await p.locator('.onchain').count() === 1);
  check('it says GNOT on an error goes through FundBounty', /FundBounty/.test(await form.innerText()));

  await p.fill('#ask-q-err', 'x'.repeat(600));
  check('a too-long error turns the post off', await post.isDisabled());
  check('the error field is marked invalid', (await p.getAttribute('#ask-q-err', 'aria-invalid')) === 'true');

  // FAQ by keyboard
  await p.goto(url + '#faq', { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const items = p.locator('.faq details');
  check('seven FAQ items', (await items.count()) === 7);
  check('all start closed', (await p.locator('.faq details[open]').count()) === 0);
  await items.first().locator('summary').focus();
  await p.keyboard.press('Enter');
  check('Enter opens one', (await p.locator('.faq details[open]').count()) === 1);
  await p.keyboard.press('Enter');
  check('Enter closes it again', (await p.locator('.faq details[open]').count()) === 0);

  // footer
  const links = await p.locator('.footer-links a').allInnerTexts();
  check('footer links: source, docs, demo video, security, faq', links.join() === 'Source,Docs,Demo video,Security,FAQ', links.join());
  check('footer says the realm is on onyx-1 and the list is local', /realm is on onyx-1/.test(await p.locator('.footer').innerText()));

  await p.setViewportSize({ width: 375, height: 800 });
  await p.waitForTimeout(300);
  check('no horizontal scroll at 375px', await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  await b.close();
  console.log(failed ? `${failed} failed` : 'all passed');
  process.exit(failed ? 1 : 0);
})();
