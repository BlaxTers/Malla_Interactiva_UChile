import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const DATA_DIR = path.resolve(process.cwd(), 'data');

function getContentType(filePath) {
    if (filePath.endsWith('.json')) return 'application/json; charset=utf-8';
    if (filePath.endsWith('.txt')) return 'text/plain; charset=utf-8';
    return 'application/octet-stream';
}

function sirveDataEnDev() {
    return {
        name: 'sirve-data-en-dev',
        configureServer(server) {
            server.middlewares.use('/data', async (req, res, next) => {
                if (!req.url || (req.method !== 'GET' && req.method !== 'HEAD')) {
                    return next();
                }

                const rutaUrl = decodeURIComponent(req.url.split('?')[0] || '/');
                const rutaRelativa = rutaUrl.replace(/^[/\\]+/, '');
                const rutaArchivo = path.resolve(DATA_DIR, rutaRelativa);

                if (!rutaArchivo.startsWith(DATA_DIR)) {
                    res.statusCode = 403;
                    res.end('Forbidden');
                    return;
                }

                try {
                    const contenido = await readFile(rutaArchivo);
                    res.statusCode = 200;
                    res.setHeader('Content-Type', getContentType(rutaArchivo));
                    res.setHeader('Cache-Control', 'no-cache');

                    if (req.method === 'HEAD') {
                        res.end();
                        return;
                    }

                    res.end(contenido);
                } catch {
                    next();
                }
            });
        }
    };
}

export default defineConfig({
    plugins: [sveltekit(), sirveDataEnDev()],
    server: {
        fs: {
            allow: [DATA_DIR]
        }
    }
});
