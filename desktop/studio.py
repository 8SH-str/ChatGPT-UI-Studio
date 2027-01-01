"""Native desktop theme switcher. Python 3.11+ and tomlkit."""
import json
import os
from pathlib import Path
import re
import sys
import tempfile
import tomllib

if os.getenv('LOCALAPPDATA'):
    sys.path.append(str(Path(os.environ['LOCALAPPDATA']) / 'UIStudio/lib'))
import tomlkit

HOME = Path(os.environ.get('CODEX_HOME') or Path.home() / '.codex')
LIGHT = 'appearanceLightChromeTheme'
DARK = 'appearanceDarkChromeTheme'
KEYS = (LIGHT, DARK, 'appearanceTheme', 'sansFontSize', 'codeFontSize')


def palette(name):
    if name not in ('mint', 'paper', 'night'):
        raise ValueError('未知主题')
    raw = Path(__file__).with_name(name + '.txt').read_text('utf8')
    prefix, data = raw.split(':', 1)
    item = json.loads(data)
    if prefix != 'codex-theme-v1' or item['variant'] != ('dark' if name == 'night' else 'light'):
        raise ValueError('主题格式不匹配')
    p = item['theme']
    colors = {k: p[k] for k in ('accent', 'surface', 'ink')}
    semantic = {k: p['semanticColors'][k] for k in ('diffAdded', 'diffRemoved', 'skill')}
    if not all(re.fullmatch('#[0-9a-fA-F]{6}', c) for c in [*colors.values(), *semantic.values()]):
        raise ValueError('颜色格式错误')
    return dict(colors, accentSource='custom', fonts={}, opaqueWindows=True,
                contrast=60 if name == 'night' else 45, semanticColors=semantic)


def apply(mode, light='mint', ui=15, code=14, home=HOME):
    path = home / 'config.toml'
    backup = home / 'ui-studio-original.json'
    if path.is_symlink():
        raise ValueError('不替换符号链接')
    raw = path.read_bytes()
    source = raw.decode('utf8')
    original = tomllib.loads(source)
    old = original['desktop']
    if mode == 'restore':
        saved = json.loads(backup.read_text('utf8'))
        if not isinstance(saved, dict) or not saved.keys() <= set(KEYS):
            raise ValueError('备份格式错误')
        changes = saved
    else:
        if mode not in ('system', 'light', 'dark') or light not in ('mint', 'paper'):
            raise ValueError('颜色模式错误')
        if not (11 <= ui <= 16 and 8 <= code <= 24):
            raise ValueError('界面字号 11–16，代码字号 8–24')
        changes = {LIGHT: palette(light), DARK: palette('night'), 'appearanceTheme': mode,
                   'sansFontSize': ui, 'codeFontSize': code}
    doc = tomlkit.parse(source)
    target = doc['desktop']
    for k in KEYS:
        if k in changes:
            target[k] = changes[k]
        else:
            target.pop(k, None)
    output = tomlkit.dumps(doc).encode('utf8')
    expected = {**original, 'desktop': {**{k:v for k,v in old.items() if k not in KEYS}, **changes}}
    if tomllib.loads(output.decode('utf8')) != expected:
        raise ValueError('其他配置发生变化，已取消')
    if mode != 'restore' and not backup.exists():
        with backup.open('x', encoding='utf8') as file:
            json.dump({k:old[k] for k in KEYS if k in old}, file, indent=2)
    with tempfile.NamedTemporaryFile(dir=home, delete=False) as tmp:
        tmp.write(output)
    try:
        if path.read_bytes() != raw:
            raise RuntimeError('客户端刚更新了设置，请重试')
        os.replace(tmp.name, path)
    finally:
        Path(tmp.name).unlink(missing_ok=True)
    if tomllib.loads(path.read_text('utf8')) != expected:
        raise RuntimeError('写入后设置发生变化，请检查客户端')


def main():
    import tkinter as tk
    from tkinter import ttk, messagebox
    root = tk.Tk()
    root.title('UI Studio · 桌面外观')
    panel = ttk.Frame(root, padding=22)
    panel.pack()
    def refresh():
        settings = tomllib.loads((HOME / 'config.toml').read_text('utf8'))['desktop']
        mode.current(['system','light','dark'].index(settings.get('appearanceTheme','system')))
        light.current(int(settings.get(LIGHT,{}).get('surface') == palette('paper')['surface']))
        ui.set(settings.get('sansFontSize',14))
        code.set(settings.get('codeFontSize',12))
    def save(restore=False):
        try:
            if restore:
                apply('restore')
            else:
                apply(['system','light','dark'][mode.current()], ['mint','paper'][light.current()],
                      int(ui.get()), int(code.get()))
            refresh()
            status.set('已恢复首次使用前的外观' if restore else '已写入桌面外观设置')
        except Exception as error:
            messagebox.showerror('设置未确认', str(error))
    def row(label, values):
        box = ttk.Frame(panel)
        box.pack(fill='x', pady=5)
        ttk.Label(box,text=label).pack(side='left')
        field = ttk.Combobox(box, values=list(values), state='readonly', width=16)
        field.pack(side='right')
        return field
    ttk.Label(panel,text='ChatGPT  /  Codex',font=('Segoe UI',16,'bold')).pack(anchor='w')
    mode = row('颜色模式', ['跟随系统','浅色','深色'])
    light = row('浅色主题', ['薄荷','暖纸'])
    ui = row('界面字号', range(11,17))
    code = row('代码字号', range(8,25))
    status = tk.StringVar(value='深色主题固定为夜蓝')
    ttk.Label(panel,textvariable=status).pack(pady=8)
    ttk.Label(panel,text='若未即时生效，完成任务后退出并重新打开客户端。').pack()
    ttk.Button(panel,text='应用',command=save).pack(fill='x',pady=8)
    ttk.Button(panel,text='恢复原外观',command=lambda: save(True)).pack(fill='x')
    refresh()
    root.mainloop()


if __name__ == '__main__':
    main()
