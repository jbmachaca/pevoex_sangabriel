import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

const BLOQUE = '<script type="application/json" id="base"></script>';
const conDatos = (html: string) =>
  html.replace(BLOQUE, () => BLOQUE.replace('></', () => `>${readFileSync('src/base.json', 'utf8')}</`));

/** Deja todo (código, estilos y datos) en un solo index.html que también abre sin internet. */
function unSoloArchivo(): Plugin {
  return {
    name: 'un-solo-archivo',
    enforce: 'post',
    transformIndexHtml: { order: 'post', handler: (html, ctx) => (ctx.server ? conDatos(html) : html) },
    generateBundle(_, bundle) {
      const pagina = bundle['index.html'];
      if (pagina?.type !== 'asset') return;
      let html = String(pagina.source);
      for (const [nombre, parte] of Object.entries(bundle)) {
        if (parte.type === 'chunk') {
          html = html.replace(/<script type="module"[^>]*src=[^>]*><\/script>\s*/, '');
          const codigo = parte.code.replaceAll('</script', '<\\/script');
          html = html.replace('</body>', () => `<script type="module">${codigo}</script>\n</body>`);
        } else if (nombre.endsWith('.css')) {
          html = html.replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${parte.source}</style>`);
        } else continue;
        delete bundle[nombre];
      }
      pagina.source = conDatos(html);
    },
  };
}

export default defineConfig({ base: './', plugins: [react(), unSoloArchivo()], build: { assetsInlineLimit: 1e8, modulePreload: false } });
