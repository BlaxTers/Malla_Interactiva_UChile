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
        { href: `${base}/listado`, label: 'Malla' },
        { href: `${base}/multimalla`, label: 'Multimalla' },
        { href: `${base}/horario`, label: 'Horario' },
        { href: `${base}/avance`, label: 'Avance' }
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

    <button
        id="theme-toggle"
        class="tema"
        type="button"
        role="switch"
        aria-label="Modo oscuro"
        aria-checked={temaOscuro}
        title={temaOscuro ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
        on:click={alternarTema}
    >
        Tema
        <span class="tema-interruptor" aria-hidden="true">
            <svg class:activo={!temaOscuro} viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
            </svg>
            <svg class:activo={temaOscuro} viewBox="0 0 24 24">
                <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z" />
            </svg>
        </span>
    </button>
</nav>

<slot />

<style>
    :global(html) {
        background-color: var(--overscroll-bg, #eef5ff);
        overscroll-behavior-y: none;
    }

    :global(body) {
        min-height: 100dvh;
    }

    /* Los colores salen de la página en que se está: azul, rojo o verde */
    .tema {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-top: 4px;
        padding: 12px 10px 4px;
        border: 0;
        border-top: 1px solid var(--card-border, var(--color-border));
        background: none;
        color: var(--card-text, var(--color-text-dark));
        font: inherit;
        font-weight: 650;
        cursor: pointer;
    }

    .tema-interruptor {
        display: flex;
        padding: 3px;
        border: 1px solid var(--card-border, var(--color-border));
        border-radius: 999px;
    }

    .tema-interruptor svg {
        box-sizing: border-box;
        width: 28px;
        height: 28px;
        padding: 6px;
        border-radius: 50%;
        fill: none;
        stroke: currentColor;
        stroke-width: 2;
        stroke-linecap: round;
        stroke-linejoin: round;
        opacity: 0.5;
        transition: background 0.2s ease, opacity 0.2s ease;
    }

    .tema-interruptor svg.activo {
        background: color-mix(in srgb, currentColor 16%, transparent);
        opacity: 1;
    }
</style>
