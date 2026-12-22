// Revisión del archivo de video con ffmpeg de verdad: uno bueno pasa; sin sonido, en negro o muy corto no.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { revisarVideo } from '../src/mes/generar.js';

const hay = !spawnSync('ffmpeg', ['-version']).error;
test('revisión del archivo de video', { skip: !hay && 'sin ffmpeg' }, async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'qa-'));
  const hacer = (nombre, video, dur, audio = true) => { const f = path.join(dir, nombre);
    execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', `${video.includes("=") ? `${video}:` : `${video}=`}s=720x1280:r=10:d=${dur}`, ...(audio ? ['-f', 'lavfi', '-i', `sine=440:d=${dur}`, '-shortest'] : []), '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', f]); return f; };
  try {
    const bueno = await revisarVideo(hacer('b.mp4', 'testsrc2', 8), dir);
    assert.deepEqual([bueno.ok, bueno.motivos, bueno.cuadros.length], [true, [], 4]);
    assert.match((await revisarVideo(hacer('m.mp4', 'testsrc2', 8, false), dir)).motivos.join(), /sonido/);
    assert.match((await revisarVideo(hacer('n.mp4', 'color=black', 8), dir)).motivos.join(), /negro/);
    assert.match((await revisarVideo(hacer('c.mp4', 'testsrc2', 2), dir)).motivos.join(), /dura 2/);
  } finally { await fs.rm(dir, { recursive: true, force: true }); }
});
