<svelte:head>
    <title>Multimalla | Malla Interactiva UChile</title>
    <link rel="stylesheet" href={`${base}/css/multimalla.css`} />
</svelte:head>

<script>
    import { base } from '$app/paths';
    import { onMount } from 'svelte';

    export let data;

    onMount(() => {
        let activa = true;

        if (data?.carrerasFiltradas && typeof data.carrerasFiltradas === 'object') {
            window.__CARRERAS_FILTRADAS__ = data.carrerasFiltradas;
        }

        import(/* @vite-ignore */ `${base}/js/multimalla.js`).catch((error) => {
            if (activa) {
                console.error('Error cargando multimalla.js:', error);
            }
        });

        return () => {
            activa = false;
        };
    });
</script>

<main class="page-wrap" id="menu-multimalla">
    <h1>Multi-malla</h1>
    <p>Selecciona dos carreras para armar tu multi-malla.</p>

    <section class="panel-seleccion" aria-label="Carreras seleccionadas">
        <div class="panel-seleccion-header">
            <h2>Tu seleccion</h2>
            <button id="abrir-cargar-btn" class="btn-cargar" type="button">Cargar</button>
        </div>
        <div class="slots" id="slots-seleccion"></div>
        <button id="continuar-btn" class="continuar-btn" type="button" disabled>Continuar a la siguiente seccion</button>
    </section>

    <section id="carreras-contenedor" class="carreras-contenedor" aria-label="Listado de carreras">
    </section>
</main>

<main class="page-wrap hidden" id="paso-2">
    <h1>Multi-malla</h1>
    <p class="resumen-paso2">Compara ambas mallas por semestre y arma tu malla personalizada al lado derecho.</p>
    <div class="mini-leyenda" aria-label="Leyenda de simbolos">
        <span class="leyenda-item"><span class="ramo-simbolo ramo-simbolo-especial">⭐</span> AUTOR / Creditos</span>
        <span class="leyenda-item"><span class="ramo-simbolo ramo-simbolo-estacion ramo-simbolo-otonio">O</span> Solo Otono</span>
        <span class="leyenda-item"><span class="ramo-simbolo ramo-simbolo-estacion ramo-simbolo-primavera">P</span> Solo Primavera</span>
        <span class="leyenda-item"><span class="ramo-simbolo ramo-simbolo-estacion ramo-simbolo-verano">V</span> Verano</span>
        <div class="controles-mallas" aria-label="Controles de mallas">
            <button id="swap-mallas-btn" class="btn-info-leyenda" type="button" aria-label="Intercambiar mallas">⇄ Intercambiar mallas</button>
            <button id="sync-scroll-btn" class="btn-info-leyenda" type="button" aria-label="Desactivar movimiento sincronizado" aria-pressed="true">🔗 Movimiento sincronizado</button>
        </div>
    </div>

    <section class="multimalla-layout">
        <div class="mallas-y-split">
            <div class="mallas-split" id="mallas-split">
                <section class="malla-panel" id="malla-izquierda-panel">
                    <h2 id="malla-izquierda-titulo">Carrera 1</h2>
                    <div class="malla-rows" id="malla-izquierda"></div>
                </section>

                <div id="split-divider" class="split-divider" role="separator" aria-label="Mover division" aria-orientation="vertical"></div>

                <section class="malla-panel" id="malla-derecha-panel">
                    <h2 id="malla-derecha-titulo">Carrera 2</h2>
                    <div class="malla-rows" id="malla-derecha"></div>
                </section>
            </div>
        </div>

        <div class="generador-contenedor multimalla-generador-contenedor" aria-label="Generador multimalla">
            <button id="toggle-ramo-info" class="btn-info-leyenda btn-info-generador" type="button">Modo informacion</button>
            <button id="toggle-generador" class="btn-toggle-generador" type="button">&lt;</button>
            <div class="generador-malla" id="generador-malla-mm">
                <h2>Arma tu Malla</h2>
                <p id="generador-semestre-texto">Seleccione los ramos del semestre 1:</p>
                <div id="generador-lista" class="semestre-ramos"></div>
                <div id="generador-creditos" class="generador-creditos">Creditos del semestre: 0</div>

                <div class="navegacion-semestres">
                    <button id="generador-anterior" class="btn-navegacion" type="button">←</button>
                    <button id="generador-centro" type="button" disabled>Seleccionar Semestre</button>
                    <button id="generador-siguiente" class="btn-navegacion" type="button">→</button>
                </div>

                <div class="acciones-generador-mm">
                    <button id="generador-verano" type="button" hidden>Agregar verano</button>
                    <button id="guardar-config-btn" type="button">Guardar configuracion</button>
                    <button id="resetear-config-btn" type="button">Resetear mi malla</button>
                </div>

                <div class="pool-fuera-malla-mm">
                    <div class="pool-fuera-header-mm">
                        <strong>Ramos no usados</strong>
                        <button id="agregar-ramo-fuera-mm" type="button">Agregar desde catalogo</button>
                    </div>
                    <div id="pool-ramos-fuera-lista-mm" class="pool-fuera-lista-mm"></div>
                </div>
            </div>
        </div>
    </section>
</main>

<div id="modal-cargar" class="modal-cargar hidden" aria-hidden="true">
    <div class="modal-cargar-contenido">
        <div class="modal-header">
            <h3>Configuraciones guardadas</h3>
            <button id="cerrar-cargar-btn" class="modal-cerrar" type="button">×</button>
        </div>
        <div id="lista-configs" class="lista-configs"></div>
    </div>
</div>

<div id="modal-semestres-mm" class="modal-semestres-mm hidden" aria-hidden="true">
    <div class="modal-semestres-contenido-mm">
        <h3>Selecciona un semestre</h3>
        <div id="lista-semestres-mm"></div>
        <button id="cerrar-modal-semestres-mm" type="button">Cerrar</button>
    </div>
</div>

<div class="sr-only" aria-hidden="true">
    Usa click en una carrera para seleccionar en orden: primera y luego segunda. Puedes hacer click en los huecos para deseleccionar.
</div>
