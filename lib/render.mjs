import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import puppeteer from 'puppeteer-core';
import { score } from './score.mjs';

const STAGE = fileURLToPath(new URL('../stage/index.html', import.meta.url));

const BROWSERS = {
  darwin: ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser'],
  linux: ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium', '/usr/bin/microsoft-edge'],
  win32: [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean).flatMap((d) => [`${d}\\Google\\Chrome\\Application\\chrome.exe`, `${d}\\Microsoft\\Edge\\Application\\msedge.exe`]),
};

export function findCrew() {
  const ffmpeg = process.env.FFMPEG_PATH || 'ffmpeg';
  if (spawnSync(ffmpeg, ['-version']).status !== 0) throw new Error('This needs ffmpeg and could not find it. Install it (macOS: brew install ffmpeg, Debian: apt install ffmpeg) or set FFMPEG_PATH.');
  const chrome = process.env.CHROME_PATH || (BROWSERS[process.platform] || []).find(existsSync);
  if (!chrome || !existsSync(chrome)) throw new Error('This needs Chrome, Edge or Chromium and could not find one. Install one or set CHROME_PATH.');
  return { ffmpeg, chrome };
}

export async function render(film, out, { crew = findCrew(), width = 1280, onFrame = () => {} } = {}) {
  const height = Math.round((width * 9) / 16 / 2) * 2;
  const tmp = mkdtempSync(path.join(tmpdir(), 'in-a-world-'));
  const wav = path.join(tmp, 'score.wav');
  let browser;
  let encoder;
  try {
    writeFileSync(wav, score(film));
    browser = await puppeteer.launch({ executablePath: crew.chrome, headless: true, args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : [])] });
    const page = await browser.newPage();
    const faults = [];
    page.on('pageerror', (e) => faults.push(e.message));
    page.on('console', (m) => m.type() === 'error' && faults.push(m.text()));
    await page.goto(pathToFileURL(STAGE).href);
    const { gpu } = await page.evaluate((f, size) => window.stage.load(f, size), film, { width, height });

    encoder = spawn(crew.ffmpeg, ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(film.fps), '-i', '-', '-i', wav, '-c:v', 'libx264', '-preset', 'medium', '-crf', '22', '-maxrate', '4500k', '-bufsize', '9000k', '-pix_fmt', 'yuv420p', '-vf', 'scale=in_range=pc:out_range=tv,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', path.resolve(out)], { stdio: ['pipe', 'ignore', 'pipe'] });
    let complaint = '';
    encoder.stderr.on('data', (d) => (complaint += d));
    encoder.stdin.on('error', () => {});
    const done = new Promise((ok, no) => {
      encoder.on('error', no);
      encoder.on('close', (code) => (code === 0 ? ok() : no(new Error(`ffmpeg could not write the film: ${complaint.trim()}`))));
    });
    done.catch(() => {});

    const total = Math.round(film.duration * film.fps);
    for (let i = 0; i < total; i++) {
      const jpg = Buffer.from(await page.evaluate((t) => window.stage.frame(t), i / film.fps), 'base64');
      if (faults.length) throw new Error(`The stage broke at frame ${i}: ${faults[0]}`);
      if (encoder.exitCode !== null) break;
      if (!encoder.stdin.write(jpg)) await Promise.race([new Promise((ok) => encoder.stdin.once('drain', ok)), done]);
      onFrame(i + 1, total);
    }
    encoder.stdin.end();
    await done;
    return { gpu, frames: total };
  } finally {
    if (encoder && encoder.exitCode === null) encoder.kill();
    await browser?.close();
    rmSync(tmp, { recursive: true, force: true });
  }
}
