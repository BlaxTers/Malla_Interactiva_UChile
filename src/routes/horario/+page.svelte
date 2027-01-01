<svelte:head>
    <title>Horario tentativo | Malla Interactiva UChile</title>
    <link rel="stylesheet" href={`${base}/css/listado.css`} />
    <link rel="stylesheet" href={`${base}/css/guia.css`} />
    <link rel="stylesheet" href={`${base}/css/avisos.css`} />
    <link rel="stylesheet" href={`${base}/css/horario.css`} />
</svelte:head>

<script>
    import { base } from '$app/paths';
    import { onMount } from 'svelte';

    onMount(() => {
        import(/* @vite-ignore */ `${base}/js/horario.js`)
            .then((horario) => horario.initHorario())
            .catch((error) => {
                console.error('Error cargando horario.js:', error);
            });
    });
</script>

<div class="top-controls"></div>

<main class="page-wrap horario-pagina">
    <h1>Horario tentativo</h1>
    <p class="horario-aclaracion">
        Se arma con los horarios que se han publicado para cada ramo en los últimos años. El de tu semestre puede ser distinto: confírmalo en U-Campus.
    </p>

    <div id="horario-epocas" class="horario-epocas" role="group" aria-label="Época del año">
        <button type="button" data-epoca="otono" aria-pressed="false">Otoño</button>
        <button type="button" data-epoca="primavera" aria-pressed="false">Primavera</button>
        <button type="button" data-epoca="verano" aria-pressed="false">Verano</button>
    </div>

    <div class="horario-layout">
        <section class="horario-panel" aria-label="Ramos">
            <label class="horario-buscar">
                <span>Agregar ramo</span>
                <input id="horario-buscar" type="search" placeholder="Código o nombre" autocomplete="off" disabled />
            </label>
            <div id="horario-resultados" class="horario-resultados" hidden></div>
            <div id="horario-ramos" class="horario-ramos"></div>
            <p id="horario-resumen" class="horario-resumen"></p>
            <div id="horario-traer" class="horario-traer"></div>
            <div id="horario-borrar" class="horario-borrar"></div>
        </section>

        <section class="horario-panel horario-semana" aria-label="Horario de la semana">
            <div class="horario-ajustes">
                <label>
                    Choques permitidos
                    <select id="horario-tope" title="Cuántas veces se pueden topar dos bloques en la semana. Los controles no cuentan.">
                        <option value="libre">Sin límite</option>
                        <option value="limitado">Hasta 2</option>
                    </select>
                </label>
                <label id="horario-controles" hidden>
                    <input type="checkbox" />
                    Mostrar controles
                </label>
            </div>
            <div id="horario-grilla" class="horario-grilla"></div>
        </section>
    </div>
</main>
