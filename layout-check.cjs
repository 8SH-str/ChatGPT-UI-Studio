// Optional browser regression. Only synthetic documents are served.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {chromium} = require('playwright');

test('reading styles stay inside message wrappers across reload and SPA updates', async t => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  t.after(() => browser.close());
  const page = await browser.newPage();
  page.setDefaultTimeout(3000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const fixture = `
    <style>.mx-auto{max-width:480px} pre{font-size:12px;overflow:auto} p{margin:16px}</style>
    <main>
      <section data-testid="conversation-turn-1">
        <div id="wrap" class="mx-auto max-w-xl">
          <div data-message-author-role="assistant"><div class="markdown">
            <p id="para">Example</p>
            <pre><code class="whitespace-pre-wrap">${'x'.repeat(300)}</code></pre>
            <div class="mx-auto text-base" id="card"></div>
          </div></div>
        </div>
      </section>
      <form class="mx-auto text-base" id="composer"><textarea></textarea></form>
    </main>`;
  await page.route('**/*', route => route.fulfill({
    contentType:'text/html', body:fs.readFileSync('popup.html','utf8')
      .replace(/<link[^>]+>|<script.*<\/script>/g,'') + fixture
  }));
  await page.addInitScript(() => {
    const handlers = [];
    window.chrome ||= {};
    chrome.storage = {
      onChanged:{addListener:fn => handlers.push(fn)},
      local:{
        get:async () => JSON.parse(localStorage.getItem('prefs') || '{}'),
        set:async obj => {
          localStorage.setItem('prefs', JSON.stringify(obj));
          handlers.forEach(fn => fn({reader:{newValue:obj.reader}}, 'local'));
        }
      }
    };
  });
  async function load() {
    await page.goto('https://fixture.invalid/');
    await page.addStyleTag({path:'reader.css'});
    for (const path of ['settings.js','content.js','popup.js']) await page.addScriptTag({path});
    assert.deepEqual(errors, []);
  }
  const css = (selector, key) => page.locator(selector).first().evaluate((el,k)=>getComputedStyle(el)[k],key);
  await load();
  await page.selectOption('#width','860');
  await page.selectOption('#size','20');
  await page.check('#compact');
  await page.check('[value=night]');
  await load();
  assert.equal(await css('#wrap','width'),'860px');
  assert.equal(await css('#para','fontSize'),'20px');
  assert.equal(await css('#para','marginTop'),'6.4px');
  assert.equal(await css('.markdown','backgroundColor'),'rgb(23, 35, 48)');
  assert.equal(await css('code','fontSize'),'12px');
  for (const id of ['#composer','#card']) assert.equal(await css(id,'maxWidth'),'480px');
  await page.evaluate(() => document.querySelector('main').insertAdjacentHTML('beforeend',
    '<div class="thread-content-max-width"><div data-message-author-role="user"></div></div>'));
  assert.equal(await css('.thread-content-max-width','width'),'860px');
  await page.setViewportSize({width:390,height:800});
  assert.equal(await css('#wrap','width'),'374px');
  await page.check('#paused');
  await load();
  assert.equal(await css('#wrap','maxWidth'),'480px');
  await page.uncheck('#paused');
  assert.equal(await css('#para','fontSize'),'20px');
  await page.click('#reset');
  await load();
  assert.equal(await css('#para','marginTop'),'16px');
  assert.equal(await css('#wrap','maxWidth'),'480px');
  assert.equal(await css('.markdown','backgroundColor'),'rgba(0, 0, 0, 0)');
  assert.deepEqual(errors, []);
});
