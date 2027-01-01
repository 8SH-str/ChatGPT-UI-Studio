const get = id => document.getElementById(id);
const controls = [...document.querySelectorAll('input,select,button')];
function display(data) {
  const p = studio.clean(data);
  document.querySelector('[name=tone][value=' + p.tone + ']').checked = true;
  for (const k of ['size','width']) {
    const select = get(k);
    select.querySelector('option[data-custom]')?.remove();
    select.value = String(p[k]);
    // Valid saved values can fall between the popup presets.
    if (select.value === '' && p[k]) {
      const option = new Option(p[k] + ' px', String(p[k]), false, true);
      option.dataset.custom = '';
      select.add(option);
    }
  }
  get('status').textContent = p.paused ? '已暂停，设置已保留' : '';
  get('compact').checked = p.compact;
  get('ocean').checked = p.ocean;
  get('paused').checked = p.paused;
}
async function save() {
  const reader = studio.clean({
    size: Number(get('size').value), width: Number(get('width').value),
    ocean: get('ocean').checked,
    paused: get('paused').checked,
    compact: get('compact').checked, tone: document.querySelector('[name=tone]:checked').value
  });
  try {
    await chrome.storage.local.set({reader});
    get('status').textContent = reader.paused ? '已暂停，设置已保留' : '已保存到本机';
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
