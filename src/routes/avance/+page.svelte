<svelte:head>
    <title>Mi avance | Malla Interactiva UChile</title>
    <link rel="stylesheet" href={`${base}/css/listado.css`} />
    <link rel="stylesheet" href={`${base}/css/guia.css`} />
    <link rel="stylesheet" href={`${base}/css/avisos.css`} />
    <link rel="stylesheet" href={`${base}/css/avance.css`} />
</svelte:head>

<script>
    import { base } from '$app/paths';
    import { afterNavigate } from '$app/navigation';

    // También corre al pasar de un plan a la lista, que es esta misma página
    afterNavigate(() => {
        import(/* @vite-ignore */ `${base}/js/avance.js`)
            .then((avance) => avance.initAvance())
            .catch((error) => {
                console.error('Error cargando avance.js:', error);
            });
    });
</script>

<div class="top-controls"></div>

<main id="avance" class="page-wrap avance-pagina">
    <h1>Mi avance</h1>
    <p id="avance-titulo" class="avance-titulo"></p>
    <p id="avance-resumen" class="avance-resumen" aria-live="polite"></p>
    <div id="avance-acciones" class="avance-acciones"></div>
    <p id="avance-ayuda" class="avance-ayuda"></p>
    <div id="avance-contenido"></div>
</main>
