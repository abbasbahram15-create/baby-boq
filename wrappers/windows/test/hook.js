// Loaded into the program before its own code (electron -r test/hook.js .): the test runs code in here, and what a person would see or press is noted here and answered by the test.
// Nothing opens outside, nothing leaves this computer.
'use strict';
const electron = require('electron'), { app, dialog, shell, Menu, BrowserWindow } = electron, fs = require('fs');
const t = global.__t = { boxes: [], opened: [], menus: [], asked: [], errors: [], focus: true, auto: null };
const note = (k, x) => { if (process.env.HOOK_LOG) fs.appendFileSync(process.env.HOOK_LOG, JSON.stringify([k, x]) + '\n'); };
dialog.showMessageBox = (...a) => { const o = a.pop(), b = { text: o.message, title: o.title, type: o.type, buttons: o.buttons, open: true, modal: a.length > 0 }; t.boxes.push(b); note('box', b);
  return new Promise(y => { const end = r => { if (b.open) { b.open = false; b.answer = r; y({ response: r, checkboxChecked: false }); } }; b.end = end; if (o.signal) { if (o.signal.aborted) end(o.cancelId); o.signal.addEventListener('abort', () => { b.gone = true; end(o.cancelId); }); } if (t.auto !== null || process.env.HOOK_AUTO) setTimeout(() => end(t.auto ?? +process.env.HOOK_AUTO), 50); }); };
t.press = i => { const b = t.boxes.find(b => b.open); if (!b) throw new Error('no question stands there'); b.end(i); };
dialog.showErrorBox = (title, text) => { t.boxes.push({ title, text }); note('error', text); };
shell.openPath = async f => { t.opened.push(['path', f]); return ''; }; shell.showItemInFolder = f => { t.opened.push(['folder', f]); }; shell.openExternal = async u => { t.opened.push(['out', u]); };
Menu.prototype.popup = function () { t.menus.push(this.items.filter(i => i.type !== 'separator').map(i => ({ label: i.label, role: i.role, enabled: i.enabled }))); t.menu = this; };
BrowserWindow.prototype.isFocused = function () { return t.focus; };                  // the screen of the test has no window manager
app.on('session-created', s => s.webRequest.onBeforeRequest((d, cb) => { if (!/^(baby|devtools|blob|data):/.test(d.url)) { t.asked.push(d.url); note('net', d.url); } cb({}); }));
app.on('web-contents-created', (e, wc) => wc.on('console-message', d => { if (d.level === 'error') t.errors.push(d.message); if (d.message === 'please crash') wc.forcefullyCrashRenderer(); if (d.message === 'please end the program') process.kill(process.pid, 'SIGKILL'); }));
// the way for the test: only when it started the program itself with such a line
if (process.send) {
  const run = eval('(async (code, a, electron, t) => { const { app, BrowserWindow, session } = electron; return eval(code); })');
  process.on('message', async m => { let r; try { const value = await run(m.code, m.a, electron, t); r = { id: m.id, value: value === undefined ? null : value }; } catch (e) { r = { id: m.id, error: String(e && e.message || e) }; } try { process.send(r); } catch (e) { try { process.send({ id: m.id, error: 'cannot be sent: ' + e.message }); } catch (x) {} } });
  process.on('disconnect', () => app.exit(9)); app.whenReady().then(() => setTimeout(() => process.send({ up: 1 }), 0));
}
