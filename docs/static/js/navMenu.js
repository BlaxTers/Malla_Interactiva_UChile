function initMenuNavegacionGlobal() {
    const navToggleBtn = document.getElementById('nav-toggle');
    const navMenu = document.getElementById('nav-menu');
    const navBackdrop = document.getElementById('nav-backdrop');

    if (!navToggleBtn || !navMenu || !navBackdrop) {
        return;
    }

    const abrirMenu = () => {
        navMenu.hidden = false;
        navBackdrop.hidden = false;
        navMenu.classList.remove('hidden');
        navBackdrop.classList.remove('hidden');
        navToggleBtn.setAttribute('aria-expanded', 'true');
        navMenu.setAttribute('aria-hidden', 'false');
        navBackdrop.setAttribute('aria-hidden', 'false');
    };

    const cerrarMenu = () => {
        navMenu.hidden = true;
        navBackdrop.hidden = true;
        navMenu.classList.add('hidden');
        navBackdrop.classList.add('hidden');
        navToggleBtn.setAttribute('aria-expanded', 'false');
        navMenu.setAttribute('aria-hidden', 'true');
        navBackdrop.setAttribute('aria-hidden', 'true');
    };

    cerrarMenu();

    navToggleBtn.addEventListener('click', () => {
        const menuEstaCerrado = navMenu.hidden || navMenu.classList.contains('hidden');
        if (menuEstaCerrado) {
            abrirMenu();
            return;
        }
        cerrarMenu();
    });

    navBackdrop.addEventListener('click', cerrarMenu);

    navMenu.querySelectorAll('[data-nav-link]').forEach((enlace) => {
        enlace.addEventListener('click', cerrarMenu);
    });

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && !navMenu.hidden) {
            cerrarMenu();
        }
    });
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initMenuNavegacionGlobal);
} else {
    initMenuNavegacionGlobal();
}
