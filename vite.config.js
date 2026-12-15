import { defineConfig } from 'vite';

// The 3D hero's code (three.js and the scene) is a dynamic import, so the browser would only find it after
// the main script has downloaded and run. A modulepreload link starts it together with the main script.
const preloadScene = {
  name: 'preload-scene',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler(html, { bundle }) {
      const chunk = Object.values(bundle || {}).find((c) => c.type === 'chunk' && c.facadeModuleId?.endsWith('/src/scene.js'));
      if (!chunk) return html;
      return html.replace('</head>', `<link rel="modulepreload" crossorigin href="./${chunk.fileName}">\n</head>`);
    },
  },
};

export default defineConfig({ base: './', plugins: [preloadScene], build: { target: 'es2020', assetsInlineLimit: 0, chunkSizeWarningLimit: 900 } });
