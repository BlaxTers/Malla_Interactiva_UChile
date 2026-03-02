(function () {
    const PREFETCH_KEY = 'prefetch-v1-done';

    function redLenta() {
        const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
        if (!connection) {
            return false;
        }

        if (connection.saveData) {
            return true;
        }

        const tipo = String(connection.effectiveType || '').toLowerCase();
        return tipo.includes('2g');
    }

    function recursosAPrefetch() {
        return [
            './listado.html',
            './malla.html',
            './multimalla.html',
            './data/data_bundle.json',
            './data/carreras.json',
            './data/catalogo.json',
            './static/css/listado.css',
            './static/css/malla.css',
            './static/css/multimalla.css',
            './static/js/portada.js',
            './static/js/malla.js',
            './static/js/multimalla.js',
            './static/js/dataLoader.js'
        ];
    }

    async function calentarCache() {
        if (redLenta()) {
            return;
        }

        if (sessionStorage.getItem(PREFETCH_KEY) === 'true') {
            return;
        }

        sessionStorage.setItem(PREFETCH_KEY, 'true');

        const urls = recursosAPrefetch();
        await Promise.all(
            urls.map(async (url) => {
                try {
                    await fetch(url, { cache: 'force-cache', credentials: 'same-origin' });
                } catch {
                }
            })
        );
    }

    const ejecutar = () => {
        if ('requestIdleCallback' in window) {
            window.requestIdleCallback(() => {
                calentarCache().catch(() => {});
            }, { timeout: 2500 });
            return;
        }

        setTimeout(() => {
            calentarCache().catch(() => {});
        }, 600);
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', ejecutar, { once: true });
    } else {
        ejecutar();
    }
})();
