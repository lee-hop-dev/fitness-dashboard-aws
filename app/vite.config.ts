import { execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

// The YouTube browser key already ships in the previous site's race page.
// Reading it from there keeps one copy in the repo. Set YOUTUBE_KEY to
// replace it without a code change.
function youtubeKey(): string {
  if (process.env.YOUTUBE_KEY) return process.env.YOUTUBE_KEY;
  const page = join(import.meta.dirname, '../docs/race-stream.html');
  if (!existsSync(page)) return '';
  return /apiKey:\s*'([^']+)'/.exec(readFileSync(page, 'utf8'))?.[1] ?? '';
}

function commit(): string {
  try {
    return execSync('git rev-parse --short HEAD').toString().trim();
  } catch {
    return 'local';
  }
}

// `REAL_DATA=/path npm run dev` serves a local copy of the live data folder.
// There is no sample data in the repo: without a copy the app shows its error.
function localData(): Plugin {
  const root = process.env.REAL_DATA;
  return {
    name: 'local-data',
    configureServer: (s) => void s.middlewares.use('/data', (req, res) => serve(root, req.url, res)),
    configurePreviewServer: (s) => void s.middlewares.use('/data', (req, res) => serve(root, req.url, res)),
  };
}

function serve(root: string | undefined, url: string | undefined, res: import('node:http').ServerResponse) {
  const name = (url ?? '').split('?')[0]!.replace(/^\/+/, '');
  const file = root && /^[\w/-]+\.json$/.test(name) ? join(root, name) : '';
  if (!file || !existsSync(file)) {
    res.statusCode = 404;
    res.end();
    return;
  }
  res.setHeader('content-type', 'application/json');
  res.end(readFileSync(file));
}

export default defineConfig({
  plugins: [react(), localData()],
  define: { __YOUTUBE_KEY__: JSON.stringify(youtubeKey()), __COMMIT__: JSON.stringify(commit()) },
  build: { target: 'es2022', assetsDir: 'app' },
});
