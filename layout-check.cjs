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

test('narrow answers contain wide content and keep themed text legible', async t => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  t.after(() => browser.close());
  const page = await browser.newPage({viewport:{width:360,height:720}});
  await page.setContent(`
    <style>
      .markdown{width:100%}
      th,td,h5,code{color:#eee}
      th,td,code{background-color:#222}
      pre{width:max-content;background:#222}
      pre a{color:orange}
      table{min-width:720px}
    </style>
    <main><div data-message-author-role="assistant"><div class="markdown">
      <h5>Heading</h5>
      <p><a href="#"><strong>Link</strong></a> <code id="inline">flag</code></p>
      <pre><code><a>Token</a>${'x'.repeat(200)}</code></pre>
      <table><tr><th>Heading</th><td>Value</td></tr></table>
    </div></div><pre id="other">Unrelated</pre></main>`);
  await page.addStyleTag({path:'reader.css'});
  const css = (selector,key) => page.locator(selector).evaluate((el,k)=>getComputedStyle(el)[k],key);
  const tone = value => page.evaluate(v => {
    if (v) document.documentElement.dataset.uistudioTone = v;
    else document.documentElement.removeAttribute('data-uistudio-tone');
  }, value);
  for (const mode of ['paper','mint','night']) {
    await tone(mode);
    const fg = await css('.markdown','color');
    const bg = await css(".markdown","backgroundColor");
    for (const el of ["th","td","#inline"]) assert.equal(await css(el,"backgroundColor"),bg,el);
    for (const el of ['th','td','h5','#inline']) assert.equal(await css(el,'color'),fg,el);
    assert.equal(await css('strong','color'),await css('p a','color'));
    assert.equal(await css('pre a','color'),'rgb(255, 165, 0)');
    assert.equal(await css('pre code','color'),'rgb(238, 238, 238)');
    assert.equal(await css('#other','overflowX'),'visible');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    for (const el of ['.markdown','.markdown pre']) {
      assert.ok(await page.locator(el).evaluate(node => {
        node.scrollLeft = 50;
        return node.scrollLeft > 0;
      }));
    }
  }
  await tone(null);
  assert.equal(await css('td','color'),'rgb(238, 238, 238)');
  assert.equal(await css('.markdown','overflowX'),'visible');
  assert.equal(await css('.markdown pre','overflowX'),'visible');
});

test('popup preserves custom values and shows selection across display modes', async t => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  t.after(() => browser.close());
  const page = await browser.newPage({viewport:{width:320,height:600}});
  await page.addInitScript(() => {
    window.chrome ||= {};
    chrome.storage = {local:{
      get:async () => ({reader:{width:900,size:17,paused:true}}),
      set:async ({reader}) => { window.saved = reader; }
    }};
  });
  await page.goto(require('node:url').pathToFileURL(require('node:path').resolve('popup.html')).href);
  assert.equal(await page.inputValue('#width'),'900');
  assert.equal(await page.inputValue('#size'),'17');
  assert.match(await page.textContent('#status'),/暂停/);
  await page.locator('[value=native]').focus();
  await page.keyboard.press('ArrowRight');
  assert.deepEqual(await page.evaluate(()=>window.saved),
    {width:900,size:17,paused:true,tone:'paper',compact:false,ocean:false});
  const background = () => page.locator('body').evaluate(el=>getComputedStyle(el).backgroundColor);
  const light = await background();
  await page.emulateMedia({colorScheme:'dark'});
  assert.notEqual(await background(), light);
  await page.emulateMedia({forcedColors:'active'});
  assert.equal(await page.locator(':checked + span').evaluate(el=>getComputedStyle(el,'::after').content),'"✓"');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
  await page.click('#reset');
  assert.equal(await page.inputValue('#width'),'0');
  assert.equal(await page.locator('option[data-custom]').count(),0);
});
