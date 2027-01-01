const test=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');


test('scene animates, changes automatically, pauses and honors reduced motion',async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:740}});
  const errors=[];page.on('pageerror',err=>errors.push(err.message));
  await page.addInitScript(()=>{
    Math.random=()=>0.01;
    let now=0;
    const pending=new Map();
    let id=0;
    window.requestAnimationFrame=fn=>{pending.set(++id,fn);return id};
    window.cancelAnimationFrame=key=>pending.delete(key);
    window.tick=n=>{for(let i=0;i<n;i++){now+=100;const calls=[...pending.values()];pending.clear();calls.forEach(fn=>fn(now))}return pending.size};
  });
  await page.goto(pathToFileURL(path.resolve('ocean/index.html')).href);
  await page.waitForFunction(()=>document.querySelector('.dsh-water').dataset.form==='orca',undefined,{polling:50,timeout:4000});
  const tick=n=>page.evaluate(n=>window.tick(n),n);
  const form=()=>page.locator('.dsh-water').getAttribute('data-form');
  assert.equal(await tick(301),1);
  assert.equal(await form(),'orca');
  await tick(16);assert.equal(await form(),'changing');
  await tick(10);assert.equal(await form(),'girl');
  await tick(60);assert.equal(await form(),'orca');
  await page.evaluate(()=>document.querySelector('#pause').click());
  assert.equal(await tick(5),0);
  await page.evaluate(()=>document.querySelector('#switch').click());
  assert.equal(await form(),'girl');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.evaluate(()=>document.querySelector('#pause').click());
  assert.equal(await tick(5),0);
  assert.deepEqual(errors,[]);
});

test('enabled theme in unpacked extension: storage, layout, remount and cleanup',async t=>{
  const dir=process.cwd();
  const key=require('node:crypto').createHash('sha256').update(Buffer.from(dir,process.platform==='win32'?'utf16le':'utf8')).digest('hex').slice(0,32).replace(/./g,x=>'abcdefghijklmnop'[parseInt(x,16)]);
  const browser=await chromium.launchPersistentContext('',{channel:'chromium',executablePath:process.env.CHROMIUM_PATH,
    args:['--disable-extensions-except='+dir,'--load-extension='+dir]});
  t.after(()=>browser.close());
  await exerciseTheme(browser,'chrome-extension://'+key+'/popup.html');
});

test('theme lifecycle on synthetic pages with local storage events',async t=>{
  const engine=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  t.after(()=>engine.close());
  const browser=await engine.newContext();
  const fs=require('node:fs');
  const read=file=>fs.readFileSync(file,'utf8');
  const [cs]=require('./manifest.json').content_scripts;
  await browser.addInitScript(()=>{
    window.chrome ||= {};
    chrome.storage={
      local:{
        get:async()=>JSON.parse(localStorage.getItem('prefs')||'{}'),
        set:async data=>localStorage.setItem('prefs',JSON.stringify(data))
      },
      onChanged:{addListener:fn=>addEventListener('storage',event=>{
        fn({reader:{newValue:JSON.parse(event.newValue).reader}},'local');
      })}
    };
  });
  await browser.route('https://chatgpt.com/**',route=>{
    const file=new URL(route.request().url()).pathname.slice(1);
    const types={'popup.html':'text/html','popup.css':'text/css','popup.js':'text/javascript','settings.js':'text/javascript'};
    return Object.hasOwn(types,file)
      ? route.fulfill({contentType:types[file],body:read(file)})
      : route.abort();
  });
  const assets=cs.css.map(file=>'<style>'+read(file)+'</style>').join('')+
    cs.js.map(file=>'<script>'+read(file)+'</script>').join('');
  await exerciseTheme(browser,'https://chatgpt.com/popup.html',assets);
});

async function exerciseTheme(browser,popupURL,assets=''){
  const page=await browser.newPage();
  const errors=[];page.on('pageerror',err=>errors.push(err.message));
  await page.route('**/*',route=>route.fulfill({contentType:'text/html',body:assets+`
    <style>body{margin:0}main{height:95vh;display:grid;place-content:center}form{width:500px}h1{height:50px}</style>
    <nav><a href="/">ChatGPT</a></nav>
    <main><h1>Codex</h1><form><textarea>ChatGPT Codex</textarea></form></main>`}));
  await page.goto('https://chatgpt.com/');
  const popup=await browser.newPage();
  await popup.goto(popupURL);
  const form=page.locator('form'),box=await form.boundingBox();
  await popup.check('#ocean');
  await page.bringToFront();
  page.setDefaultTimeout(4000);
  await page.waitForSelector('main .dsh-water[data-form=orca]');
  assert.equal(await page.locator('h1').getAttribute('data-dsh-label'),null);
  assert.equal(await page.locator('nav a').getAttribute('data-dsh-label'),null);
  assert.equal(await page.inputValue('textarea'),'ChatGPT Codex');
  assert.deepEqual(await form.boundingBox(),box);
  await popup.check('[value=paper]');
  await page.waitForSelector('html[data-uistudio-tone=paper]');
  await page.reload();
  await page.waitForSelector('html[data-uistudio-tone=paper] main canvas');
  await page.evaluate(()=>document.querySelector('main').outerHTML='<main><article data-message-author-role="assistant"><div class="markdown"><h1>ChatGPT</h1></div></article></main>');
  await page.waitForSelector('main .dsh-water[data-form=orca]');
  assert.equal(await page.locator('canvas').count(),1);
  assert.equal(await page.locator('article [data-dsh-label]').count(),0);
  assert.equal(await page.locator('article h1').evaluate(el=>getComputedStyle(el).color),'rgb(57, 45, 34)');
  await page.evaluate(()=>document.querySelector('main canvas').remove());
  await page.waitForSelector('main canvas');
  await page.evaluate(()=>document.querySelector('main').replaceWith(document.createElement('section')));
  await page.waitForSelector('canvas',{state:'detached'});
  await page.evaluate(()=>document.querySelector('section').innerHTML='<div><main></main></div>');
  await page.waitForSelector('main canvas');
  assert.equal(await page.locator('.dsh-water').count(),1);
  await page.emulateMedia({forcedColors:'active'});
  await page.waitForSelector('.dsh-water',{state:'detached'});
  await page.emulateMedia({forcedColors:'none'});
  await page.waitForSelector('canvas');
  await popup.check('#paused');
  await page.waitForSelector('canvas',{state:'detached'});
  assert.equal(await page.locator('[data-dsh-label],[data-dsh-main]').count(),0);
  await popup.uncheck('#paused');
  await page.waitForSelector('canvas');
  await popup.click('#reset');
  await page.waitForSelector('canvas',{state:'detached'});
  assert.deepEqual(errors,[]);
}
