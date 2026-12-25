// Chrome de verdad manejado por DevTools (sin Playwright): abre una url y espera a que la página cumpla una condición.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

/** Abre Chrome y le pasa a fn(cmd, js): cmd manda un comando de DevTools; js evalúa una expresión y regresa su valor. */
export async function conChrome(chrome, fn, { ms = 60000 } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cdp-'));
  const p = spawn(chrome, ['--headless=new', '--no-sandbox', '--disable-gpu', '--remote-debugging-port=0', `--user-data-dir=${dir}`, 'about:blank'], { stdio: 'ignore' });
  let ws;
  try {
    const fin = Date.now() + ms;
    let puerto;
    while (!puerto) {
      if (Date.now() > fin) throw new Error('Chrome no abrió');
      try { puerto = fs.readFileSync(path.join(dir, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch { await new Promise((r) => setTimeout(r, 100)); }
    }
    const paginas = await (await fetch(`http://127.0.0.1:${puerto}/json/list`)).json();
    ws = new WebSocket(paginas.find((x) => x.type === 'page').webSocketDebuggerUrl);
    await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
    let n = 0; const pend = new Map();
    ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
    const cmd = (method, params = {}) => new Promise((r, j) => {
      const id = ++n; const t = setTimeout(() => j(new Error(`Chrome no contestó ${method}`)), 15000);
      pend.set(id, (m) => { clearTimeout(t); m.error ? j(new Error(`${method}: ${m.error.message}`)) : r(m.result); });
      ws.send(JSON.stringify({ id, method, params }));
    });
    const js = async (expression) => {
      const r = await cmd('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result?.value;
    };
    return await fn(cmd, js);
  } finally { ws?.close(); p.kill('SIGKILL'); await new Promise((r) => setTimeout(r, 300)); try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); } catch {} }
}

export async function abrirYEsperar(chrome, url, expresion, { ancho = 420, alto = 900, ms = 40000 } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cdp-'));
  const p = spawn(chrome, ['--headless=new', '--no-sandbox', '--disable-gpu', `--window-size=${ancho},${alto}`, '--remote-debugging-port=0', `--user-data-dir=${dir}`, 'about:blank'], { stdio: 'ignore' });
  try {
    const fin = Date.now() + ms;
    let puerto;
    while (!puerto) {
      if (Date.now() > fin) throw new Error('Chrome no abrió');
      try { puerto = fs.readFileSync(path.join(dir, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch { await new Promise((r) => setTimeout(r, 100)); }
    }
    const paginas = await (await fetch(`http://127.0.0.1:${puerto}/json/list`)).json();
    const ws = new WebSocket(paginas.find((x) => x.type === 'page').webSocketDebuggerUrl);
    await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
    let n = 0; const pend = new Map();
    ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
    const cmd = (method, params = {}) => new Promise((r) => { const id = ++n; pend.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
    await cmd('Page.navigate', { url });
    while (Date.now() < fin) {
      const r = await cmd('Runtime.evaluate', { expression: expresion, returnByValue: true });
      const v = r.result?.result?.value;
      if (v) { ws.close(); return v; }
      await new Promise((res) => setTimeout(res, 250));
    }
    const ver = await cmd('Runtime.evaluate', { expression: `JSON.stringify({ datos: document.body.dataset, texto: document.body.innerText.slice(0, 600) })`, returnByValue: true });
    ws.close();
    throw new Error('la página no llegó a la condición a tiempo: ' + ver.result?.result?.value);
  } finally { p.kill('SIGKILL'); await new Promise((r) => setTimeout(r, 300)); try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); } catch {} }
}
