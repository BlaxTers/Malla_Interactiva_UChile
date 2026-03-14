import adapter from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

const dev = process.argv.includes('dev');

/** @type {import('@sveltejs/kit').Config} */
const config = {
    preprocess: vitePreprocess(),

    kit: {
        adapter: adapter({
            // Output a docs/ para GitHub Pages
            pages: 'docs',
            assets: 'docs',
            fallback: '404.html',
            precompress: false,
            strict: false
        }),
        paths: {
            // En dev: sin prefijo. En producción: leído desde BASE_PATH env var.
            // Para GitHub Pages: BASE_PATH=/Malla_Interactiva_UChile
            // Para CEC UChile o dominio propio: BASE_PATH='' (o dejar vacío)
            base: dev ? '' : (process.env.BASE_PATH ?? '')
        }
    }
};

export default config;
