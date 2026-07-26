const STORAGE_KEY = 'site-theme';
const DARK_THEME = 'dark';
const LIGHT_THEME = 'light';

function aplicarTema(theme) {
    const root = document.documentElement;
    if (theme === DARK_THEME) {
        root.setAttribute('data-theme', DARK_THEME);
    } else {
        root.removeAttribute('data-theme');
    }

    const boton = document.getElementById('theme-toggle');
    if (boton) {
        boton.textContent = theme === DARK_THEME ? '☀️ Modo claro' : '🌙 Modo oscuro';
        boton.setAttribute('aria-pressed', String(theme === DARK_THEME));
    }
}

function resolverTemaInicial() {
    const guardado = localStorage.getItem(STORAGE_KEY);
    if (guardado === DARK_THEME || guardado === LIGHT_THEME) {
        return guardado;
    }

    return LIGHT_THEME;
}

function cambiarTema() {
    const actual = document.documentElement.getAttribute('data-theme') === DARK_THEME ? DARK_THEME : LIGHT_THEME;
    const siguiente = actual === DARK_THEME ? LIGHT_THEME : DARK_THEME;
    localStorage.setItem(STORAGE_KEY, siguiente);
    aplicarTema(siguiente);
}

function inicializarToggle() {
    const temaInicial = resolverTemaInicial();
    aplicarTema(temaInicial);

    const boton = document.getElementById('theme-toggle');
    if (!boton) return;

    boton.addEventListener('click', cambiarTema);
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', inicializarToggle);
} else {
    inicializarToggle();
}
