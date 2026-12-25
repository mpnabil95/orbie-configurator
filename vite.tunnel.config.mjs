// Hanya untuk demo lewat tunnel. Tidak mengubah `npm run dev` atau `npm run build`.
import console from 'node:console';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import process from 'node:process';
import { URL } from 'node:url';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// "/" membuat web memanggil API di alamat yang sama dengan alamat webnya, apa pun URL tunnel-nya.
process.env.VITE_API_BASE_URL = '/';

const api = { target: 'http://127.0.0.1:8000' };

// Katalog biasanya diambil tanpa cookie. Khusus build tunnel, cookie untuk alamat yang sama ikut dikirim
// supaya lolos gerbang kode di bawah. File di src tidak diubah.
const tunnelCookie = {
  name: 'orbie-tunnel-cookie',
  enforce: 'pre',
  transform(code, id) {
    if (!id.replaceAll('\\', '/').endsWith('/src/data/apiClient.ts')) return;
    const before = "anonymous ? 'omit' : 'include'";
    if (!code.includes(before)) this.error('apiClient.ts sudah berubah, vite.tunnel.config.mjs perlu disesuaikan.');
    return { code: code.replace(before, "anonymous ? 'same-origin' : 'include'"), map: null };
  },
};

// Kode dibuat sekali, lalu disimpan di node_modules supaya tautan tim tetap sama saat preview dijalankan ulang.
function readCode() {
  const folder = new URL('./node_modules/.cache/', import.meta.url);
  const file = new URL('orbie-tunnel-kode.txt', folder);
  try {
    const saved = readFileSync(file, 'utf8').trim();
    if (saved.length >= 16) return saved;
  } catch { /* belum ada */ }
  const created = randomBytes(12).toString('hex');
  mkdirSync(folder, { recursive: true });
  writeFileSync(file, created);
  return created;
}

const hash = text => createHash('sha256').update(text).digest();
const loginPage = `<!doctype html><html lang="id"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>ORBIÉ</title><body style="font-family:sans-serif;max-width:22rem;margin:20vh auto;padding:0 1rem">
<h1>Demo ORBIÉ</h1><form><label>Kode akses<br><input name="kode" required autocomplete="off" style="padding:.5rem;width:100%"></label>
<button style="margin-top:1rem;padding:.5rem 1rem">Masuk</button></form></body></html>`;

// Halaman dan API butuh kode. Gambar, model 3D, dan file JS/CSS tidak, jadi tidak pernah ikut tertolak.
const tunnelGate = {
  name: 'orbie-tunnel-gate',
  configurePreviewServer(server) {
    const code = readCode();
    const valid = value => timingSafeEqual(hash(value), hash(code));
    server.middlewares.use((req, res, next) => {
      const local = /^(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.host ?? '');
      const url = new URL(req.url, 'http://tunnel');
      if (local || /^\/(assets|image)\/|^\/favicon\.svg$/.test(url.pathname)) return next();
      const given = url.searchParams.get('kode');
      if (given !== null && valid(given.trim())) {
        url.searchParams.delete('kode');
        const secure = req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
        res.writeHead(302, {
          'Set-Cookie': `orbie_demo=${code}; Path=/; Max-Age=604800; HttpOnly; SameSite=Lax${secure}`,
          'Cache-Control': 'no-store', Location: `/${url.pathname.replace(/^\/+/, '')}${url.search}`,
        });
        return res.end();
      }
      const cookie = /(?:^|;\s*)orbie_demo=([^;]*)/.exec(req.headers.cookie ?? '');
      if (cookie && valid(cookie[1])) return next();
      res.writeHead(401, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(loginPage);
    });
    console.log(`\n  Tambahkan ini di belakang alamat tunnel:  /?kode=${code}\n`);
  },
};

export default defineConfig({
  plugins: [tunnelCookie, tunnelGate, react(), tailwindcss()],
  build: { outDir: 'dist/tunnel' },
  preview: {
    host: '127.0.0.1',
    port: 4173,
    strictPort: true,
    allowedHosts: ['.trycloudflare.com', '.ngrok-free.app', '.ngrok-free.dev'],
    // Panel /admin sengaja tidak diteruskan.
    proxy: { '/api/': api, '/sanctum/': api },
  },
});