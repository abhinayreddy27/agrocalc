import { defineConfig } from 'vite';
import { resolve } from 'path';
import fs from 'fs';

function copyStaticAssetsPlugin() {
  return {
    name: 'copy-static-assets',
    closeBundle() {
      const pubDir = resolve(process.cwd(), 'public');
      const outDir = resolve(process.cwd(), 'dist');
      const items = [
        'app.js', 'sw.js', '_headers', '_redirects', 'robots.txt', 'sitemap.xml', 'favicon.png', 'manifest.json',
        'js', 'css', 'icons', 'images', 'screenshots', '.well-known', 'ads.txt',
        'calculators', 'about', 'privacy', 'terms', 'contact'
      ];
      for (const item of items) {
        const src = resolve(pubDir, item);
        const dest = resolve(outDir, item);
        if (fs.existsSync(src)) {
          fs.cpSync(src, dest, { recursive: true, force: true });
        }
      }
    }
  };
}

export default defineConfig({
  root: 'public',
  publicDir: false,
  plugins: [copyStaticAssetsPlugin()],
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    assetsDir: 'assets',
    rollupOptions: {
      input: {
        main: resolve(process.cwd(), 'public/index.html'),
        bullion: resolve(process.cwd(), 'public/gold-silver-rates.html')
      }
    }
  }
});
