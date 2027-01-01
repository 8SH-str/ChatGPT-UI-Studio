const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const read = path => fs.readFileSync(path, 'utf8');
const run = (file, context) => vm.runInNewContext(read('settings.js')+'\n'+read(file),context);
const tick = () => new Promise(resolve=>setImmediate(resolve));
test('references and site scope', () => {
  const manifest = JSON.parse(read('manifest.json'));
  assert.equal(manifest.manifest_version,3);
  assert.deepEqual(manifest.permissions,['storage']);
  const [cs] = manifest.content_scripts;
  assert.deepEqual(cs.matches,['https://chatgpt.com/*']);
  const popup = read(manifest.action.default_popup);
  for (const file of [...cs.js,...cs.css,...Array.from(popup.matchAll(/(?:href|src)="([^"]+)"/g),m=>m[1])]) assert.ok(read(file));
});
test('content scripts avoid page text APIs and text mutation subscriptions', () => {
  const manifest = JSON.parse(read('manifest.json'));
  for (const script of manifest.content_scripts.flatMap(entry=>entry.js)) {
    assert.doesNotMatch(read(script), /\b(textContent|innerText|innerHTML|nodeValue|characterData)\b/, script);
  }
});
function fixture(initial) {
  const attrs = new Map(), style = new Map(), listeners = {};
  const documentElement = {
    setAttribute:(k,v)=>attrs.set(k,v),removeAttribute:k=>attrs.delete(k),
    toggleAttribute:(k,v)=>v?attrs.set(k,true):attrs.delete(k),
    style:{setProperty:(k,v)=>style.set(k,v),removeProperty:k=>style.delete(k)}
  };
  const elements = Object.fromEntries(['ocean','size','width','status','paused','compact','reset'].map(k=>[k,{querySelector:()=>null,addEventListener:(e,f)=>listeners[e]=f}]));
  const tone = {};
  const document = {documentElement,getElementById:k=>elements[k],querySelectorAll:()=>Object.values(elements),
    querySelector:s=>{if(s.includes('[value='))tone.value=s.split('value=')[1].slice(0,-1); return tone;},
    addEventListener:(e,f)=>listeners[e]=f};
  let reader=initial;
  const chrome={storage:{local:{get:async()=>({reader}),set:async obj=>{reader=obj.reader; listeners.storage({reader:{newValue:reader}},'local');}},
    onChanged:{addListener:f=>listeners.storage=f}}};
  run('content.js',{document,chrome});
  run('popup.js',{document,chrome});
  return {attrs,style,listeners,elements,tone,stored:()=>reader};
}
test('save, reload, and reset from popup',async()=>{
  const page=fixture(); await tick();
  assert.equal(page.attrs.size,0);
  page.tone.value='night';
  page.elements.width.value='1040'; page.elements.size.value='18'; page.elements.compact.checked=true;
  await page.listeners.change();
  assert.equal(page.style.get('--uistudio-width'),'1040px');
  const next=fixture(page.stored()); await tick();
  assert.equal(next.style.get('--uistudio-size'),'18px');
  assert.equal(next.attrs.get('data-uistudio-tone'),'night');
  assert.ok(next.attrs.has('data-uistudio-compact'));
  next.listeners.click(); await tick();
  assert.equal(next.attrs.size+next.style.size,0);
  assert.equal(next.stored().tone,'native');
});
test('invalid inputs and unrelated sync events are ignored',async()=>{
  const page=fixture({size:500,width:'auto',tone:'unknown',compact:1});await tick();
  page.listeners.storage({reader:{newValue:{size:16}}},'sync');
  assert.equal(page.attrs.size+page.style.size,0);
});
test('ignore stale initial read when newer settings arrive',async()=>{
  const page=fixture({size:14});
  page.listeners.storage({reader:{newValue:{size:20}}},'local');
  await tick();assert.equal(page.style.get('--uistudio-size'),'20px');
});
test('pause survives reload, resume restores preferences, reset clears pause', async () => {
  const page = fixture({width:860, size:18, tone:'mint', compact:true});
  await tick();
  assert.equal(page.elements.paused.checked, false);
  page.elements.paused.checked = true;
  await page.listeners.change();
  assert.equal(page.attrs.size + page.style.size, 0);
  const next = fixture(page.stored());
  await tick();
  assert.equal(next.elements.paused.checked, true);
  assert.equal(next.attrs.size + next.style.size, 0);
  next.elements.paused.checked = false;
  await next.listeners.change();
  assert.equal(next.style.get('--uistudio-width'), '860px');
  assert.equal(next.style.get('--uistudio-size'), '18px');
  assert.equal(next.attrs.get('data-uistudio-tone'), 'mint');
  assert.ok(next.attrs.has('data-uistudio-compact'));
  next.elements.paused.checked = true;
  await next.listeners.change();
  next.listeners.click();
  await tick();
  assert.equal(next.stored().paused, false);
  assert.equal(next.attrs.size + next.style.size, 0);
});
