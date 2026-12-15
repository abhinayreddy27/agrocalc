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
        'js', 'css', 'icons', 'images', 'screenshots', '.well-known'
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
        bullion: resolve(process.cwd(), 'public/gold-silver-rates.html'),
        vaddi: resolve(process.cwd(), 'public/vaddi-calculator.html'),
        guntaToGajam: resolve(process.cwd(), 'public/gunta-to-gajam.html'),
        acreToGunta: resolve(process.cwd(), 'public/acre-to-gunta.html'),
        paddy: resolve(process.cwd(), 'public/paddy-calculator.html'),
        mirchiKaata: resolve(process.cwd(), 'public/mirchi-kaata.html'),
        meterVaddi: resolve(process.cwd(), 'public/meter-vaddi.html'),
        fertilizer: resolve(process.cwd(), 'public/fertilizer-calculator.html'),
        gold: resolve(process.cwd(), 'public/gold-calculator.html'),
        landPartition: resolve(process.cwd(), 'public/land-partition.html')
      }
    }
  }
});
