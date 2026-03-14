(() => {
    const STORAGE_KEY = 'site-theme';
    const DARK_THEME = 'dark';

    try {
        const guardado = localStorage.getItem(STORAGE_KEY);
        if (guardado === DARK_THEME) {
            document.documentElement.setAttribute('data-theme', DARK_THEME);
        } else {
            document.documentElement.removeAttribute('data-theme');
        }
    } catch {
        document.documentElement.removeAttribute('data-theme');
    }
})();