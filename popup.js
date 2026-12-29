const get = id => document.getElementById(id);
const controls = [...document.querySelectorAll('input,select,button')];
function display(data) {
  const p = studio.clean(data);
  document.querySelector('[name=tone][value=' + p.tone + ']').checked = true;
  for (const k of ['size','width']) get(k).value = String(p[k]);
  get('compact').checked = p.compact;
}
async function save() {
  const reader = studio.clean({
    size: Number(get('size').value), width: Number(get('width').value),
    compact: get('compact').checked, tone: document.querySelector('[name=tone]:checked').value
  });
  try {
    await chrome.storage.local.set({reader});
    get('status').textContent = '已保存到本机';
  } catch {
    get('status').textContent = '保存失败，请重试';
  }
}
controls.forEach(c => c.disabled = true);
chrome.storage.local.get('reader').then(({reader}) => {
  display(reader);
  document.addEventListener('change', save);
  get('reset').addEventListener('click', () => {display(studio.initial); save();});
  controls.forEach(c => c.disabled = false);
}).catch(() => {get('status').textContent = '读取失败，请重新打开';});
