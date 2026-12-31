<script>
    import { base } from '$app/paths';
    import { page } from '$app/stores';
    import { onMount } from 'svelte';

    let menuAbierto = false;

    function leerTemaInicial() {
        if (typeof window === 'undefined' || typeof document === 'undefined') {
            return false;
        }

        const temaEnHtml = document.documentElement.getAttribute('data-theme') === 'dark';
        if (temaEnHtml) {
            return true;
        }

        try {
            return localStorage.getItem('site-theme') === 'dark';
        } catch {
            return false;
        }
    }

    let temaOscuro = leerTemaInicial();

    const links = [
        { href: `${base}/`, label: 'Inicio' },
        { href: `${base}/listado`, label: 'Malla Interactiva' },
        { href: `${base}/multimalla`, label: 'Multimalla' },
        { href: `${base}/horario`, label: 'Horario tentativo' }
    ];

    function normalizarRuta(pathname) {
        if (!base) {
            return pathname || '/';
        }

        if (pathname.startsWith(base)) {
            const sinBase = pathname.slice(base.length);
            return sinBase || '/';
        }

        return pathname || '/';
    }

    function esRutaActual(href) {
        const rutaActual = normalizarRuta($page.url.pathname);
        const rutaLink = normalizarRuta(href);
        return rutaActual === rutaLink;
    }

    function cerrarMenu() {
        menuAbierto = false;
    }

    function alternarMenu() {
        menuAbierto = !menuAbierto;
    }

    function aplicarTema() {
        if (typeof document === 'undefined') {
            return;
        }

        if (temaOscuro) {
            document.documentElement.setAttribute('data-theme', 'dark');
        } else {
            document.documentElement.removeAttribute('data-theme');
        }
    }

    function alternarTema() {
        temaOscuro = !temaOscuro;
        localStorage.setItem('site-theme', temaOscuro ? 'dark' : 'light');
        aplicarTema();
    }

    onMount(() => {
        temaOscuro = leerTemaInicial();

        aplicarTema();

        const onKeyDown = (event) => {
            if (event.key === 'Escape' && menuAbierto) {
                cerrarMenu();
            }
        };

        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    });

    $: if (typeof document !== 'undefined') {
        aplicarTema();
    }

    $: $page.url.pathname, cerrarMenu();
</script>

<svelte:head>
    <link rel="stylesheet" href={`${base}/css/pantallas-grandes.css`} />
</svelte:head>

<button
    id="nav-toggle"
    class="nav-toggle"
    type="button"
    aria-label="Abrir menú de navegación"
    aria-expanded={menuAbierto}
    aria-controls="nav-menu"
    on:click={alternarMenu}
>
    ☰
</button>

<div
    id="nav-backdrop"
    class="nav-backdrop"
    aria-hidden={!menuAbierto}
    hidden={!menuAbierto}
    on:click={cerrarMenu}
></div>

<nav
    id="nav-menu"
    class="nav-menu"
    aria-hidden={!menuAbierto}
    aria-label="Navegación principal"
    hidden={!menuAbierto}
>
    {#each links as link}
        <a href={link.href} data-nav-link aria-current={esRutaActual(link.href) ? 'page' : undefined} on:click={cerrarMenu}>
            {link.label}
        </a>
    {/each}
</nav>

<button
    id="theme-toggle"
    class="theme-toggle"
    type="button"
    aria-label="Alternar tema"
    aria-pressed={temaOscuro}
    title={temaOscuro ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
    on:click={alternarTema}
>
    {temaOscuro ? '☀️' : '🌙'}
</button>

<slot />

<style>
    :global(html) {
        background-color: var(--overscroll-bg, #eef5ff);
        overscroll-behavior-y: none;
    }

    :global(body) {
        min-height: 100dvh;
    }

    /* Redondo y del mismo tamaño que el botón del menú, en todas las páginas */
    :global(#theme-toggle.theme-toggle) {
        flex: none;
        display: grid;
        place-items: center;
        width: clamp(36px, 2.9vw, 42px);
        height: clamp(36px, 2.9vw, 42px);
        padding: 0;
        font-size: 1.1rem;
        line-height: 1;
    }
</style>
