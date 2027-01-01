<svelte:head>
    <title>{data.carrera.nombre} | Malla Interactiva UChile</title>
    <link rel="stylesheet" href={`${base}/css/malla.css`} />
    <link rel="stylesheet" href={`${base}/css/guia.css`} />
    <link rel="stylesheet" href={`${base}/css/avisos.css`} />
    <link rel="stylesheet" href={`${base}/css/celular.css`} />
</svelte:head>

<script>
    import { base } from '$app/paths';
    import { onMount } from 'svelte';
    import { obtenerSimbolosRamo, tituloSemestre } from '$lib/utils/malla.js';

    export let data;

    $: numColumnas = data.ramosAgrupados.reduce((total, grupo) => total + grupo.ancho, 0);

    const leyenda = [
        { clase: 'simbolo simbolo-especial', texto: '⭐', label: 'AUTOR / Créditos' },
        { clase: 'simbolo simbolo-estacion simbolo-otonio', texto: 'O', label: 'Solo Otoño' },
        { clase: 'simbolo simbolo-estacion simbolo-primavera', texto: 'P', label: 'Solo Primavera' },
        { clase: 'simbolo simbolo-estacion simbolo-verano', texto: 'V', label: 'Verano' }
    ];

    function serializarDatosCarrera() {
        return {
            carrera: data.carrera,
            ramos: data.ramos,
            electivos: data.electivos,
            configElectivos: data.configElectivos,
            catalogo: data.catalogo,
            catalogoEquivalentes: data.catalogoEquivalentes
        };
    }

    onMount(() => {
        let teardown = () => {};
        const headerHandlers = [];

        async function activarInteractividad() {
            window.datosCarrera = serializarDatosCarrera();

            const [
                ramosGrid,
                ramoInfo,
                seleccion,
                generador,
                botones,
                electivos,
                opciones,
                guia,
                guiaPasos
            ] = await Promise.all([
                import(/* @vite-ignore */ `${base}/js/ramosGrid.js`),
                import(/* @vite-ignore */ `${base}/js/ramoInfo.js`),
                import(/* @vite-ignore */ `${base}/js/seleccion.js`),
                import(/* @vite-ignore */ `${base}/js/generador.js`),
                import(/* @vite-ignore */ `${base}/js/botones.js`),
                import(/* @vite-ignore */ `${base}/js/electivos.js`),
                import(/* @vite-ignore */ `${base}/js/opciones.js`),
                import(/* @vite-ignore */ `${base}/js/guia.js`),
                import(/* @vite-ignore */ `${base}/js/guiaPasos.js`)
            ]);

            opciones.initMenuOpciones();
            ramosGrid.posicionarRamosPorSemestre();
            await seleccion.actualizarEstadosRamos();
            seleccion.agregarListenersDeRamo();
            generador.anotarPlanSinAvisar();
            generador.cargarRamosEnGenerador();
            botones.actualizarTextoSemestre();
            botones.initBotonesMalla?.();
            electivos.initElectivos();
            ramoInfo.initRamoInfo();
            guia.initGuia(guiaPasos.GUIAS.malla);

            const btnSiguiente = document.querySelector('#siguiente-semestre');
            const btnAnterior = document.querySelector('#anterior-semestre');
            const btnToggleGenerador = document.querySelector('#toggle-generador');
            const headersSemestre = Array.from(document.querySelectorAll('.semestre-header'));

            if (btnSiguiente) {
                btnSiguiente.addEventListener('click', botones.siguienteSemestre);
            }
            if (btnAnterior) {
                btnAnterior.addEventListener('click', botones.anteriorSemestre);
            }
            if (btnToggleGenerador) {
                btnToggleGenerador.addEventListener('click', botones.toggleGenerador);
            }

            headersSemestre.forEach((header) => {
                const semestre = header.dataset.semestre;
                if (!semestre) return;
                const handler = () => seleccion.toggleSeleccionSemestre(semestre);
                header.addEventListener('click', handler);
                headerHandlers.push({ element: header, handler });
            });

            const onOpciones = async () => {
                await seleccion.actualizarEstadosRamos();
                generador.cargarRamosEnGenerador();
                botones.actualizarTextoSemestre();
            };
            window.addEventListener('app-opciones-cambiadas', onOpciones);

            teardown = () => {
                if (btnSiguiente) {
                    btnSiguiente.removeEventListener('click', botones.siguienteSemestre);
                }
                if (btnAnterior) {
                    btnAnterior.removeEventListener('click', botones.anteriorSemestre);
                }
                if (btnToggleGenerador) {
                    btnToggleGenerador.removeEventListener('click', botones.toggleGenerador);
                }
                headerHandlers.forEach(({ element, handler }) => {
                    element.removeEventListener('click', handler);
                });
                window.removeEventListener('app-opciones-cambiadas', onOpciones);
            };
        }

        activarInteractividad().catch((error) => {
            console.error('Error activando interactividad de malla:', error);
        });

        return () => teardown();
    });
</script>

<h1 class="page-title">Malla Interactiva de {data.carrera.nombre}</h1>

<div class="malla-area">
    <div class="mini-leyenda" aria-label="Leyenda de símbolos">
        {#each leyenda as item}
            <span class="leyenda-item"><span class={item.clase}>{item.texto}</span> {item.label}</span>
        {/each}
    </div>

    <div class="malla-y-generador">
        <div class="malla-container">
            <div class="malla-header" style={`--num-cols: ${numColumnas};`}>
                {#each data.ramosAgrupados as grupo}
                    <div class="semestre-header" style={`grid-column: ${grupo.columnIndex + 1} / span ${grupo.ancho};`} data-semestre={grupo.semestre} data-columna={grupo.columnIndex + 1} data-ancho={grupo.ancho} title={Number(grupo.semestre) === 0 ? 'El plan no dice en qué semestre van. Toca para seleccionarlos o quitarlos todos' : 'Seleccionar/deseleccionar ramos de esta columna'}>
                        {tituloSemestre(grupo.semestre)}
                    </div>
                {/each}
            </div>

            <div class="malla-grid" style={`--num-cols: ${numColumnas};`}>
                {#each data.ramosAgrupados as grupo}
                    {#each grupo.ramos as ramo}
                        <div
                            class="ramo-bloque"
                            style={`grid-column-start: ${ramo.columnIndex + 1}; grid-row-start: ${ramo.rowIndex + 1};`}
                            data-semestre={grupo.semestre}
                            data-nombre={ramo.nombre}
                            data-codigo={ramo.codigo}
                            data-creditos={ramo.creditos}
                            data-requisitos={ramo.requisitos || ''}
                            data-equivalencias={ramo.equivalencias || ''}
                            data-url-programa={ramo.url_programa || ''}
                            data-estaciones={Array.isArray(ramo.estaciones) ? ramo.estaciones.join(',') : ''}
                            data-ultimo-anio={ramo.ultimo_anio || ''}
                            data-es-electivo={ramo.es_electivo ? 'true' : undefined}
                            data-bloque-id={ramo.bloque_id || undefined}
                            data-plantilla-codigo={ramo.es_electivo ? ramo.codigo : undefined}
                            data-plantilla-nombre={ramo.es_electivo ? ramo.nombre : undefined}
                            data-plantilla-creditos={ramo.es_electivo ? ramo.creditos : undefined}
                            data-ramo-seleccionado={ramo.es_electivo ? '' : undefined}
                            data-nota={ramo.nota || undefined}
                        >
                            {#if obtenerSimbolosRamo(ramo).length > 0}
                                <div class="ramo-simbolos">
                                    {#each obtenerSimbolosRamo(ramo) as simbolo}
                                        <span class={simbolo.clase} title={simbolo.titulo}>{simbolo.texto}</span>
                                    {/each}
                                </div>
                            {/if}

                            <div class="codigo" title={ramo.es_electivo ? '' : ramo.codigo}>
                                {ramo.es_electivo ? '' : ramo.codigo}
                            </div>
                            <div class="nombre" title={ramo.nombre}>{ramo.nombre}</div>
                            <div class="creditos" title={`${ramo.creditos} créditos`}>{ramo.creditos} créditos</div>

                            {#if ramo.es_electivo}
                                <button
                                    class="btn-config-electivo"
                                    type="button"
                                    title="Configurar electivo"
                                    aria-label="Configurar electivo"
                                    data-bloque-id={ramo.bloque_id || undefined}
                                    data-plantilla-codigo={ramo.codigo}
                                    data-plantilla-nombre={ramo.nombre}
                                    data-plantilla-creditos={ramo.creditos}
                                >
                                    ⚙
                                </button>
                            {/if}
                        </div>
                    {/each}
                {/each}
            </div>
        </div>

        <div class="generador-contenedor">
            <button id="toggle-ramo-info" class="btn-info-leyenda btn-info-generador" type="button">
                Ver detalles de ramos
            </button>
            <button id="toggle-generador" class="btn-toggle-generador" type="button">&lt;</button>

            <div class="generador-malla">
                <h2>Arma tu semestre</h2>
                <p id="semestre-actual">Seleccione los ramos del semestre 1:</p>
                <div class="semestre-ramos"></div>
                <div id="creditos-semestre-actual">Créditos del semestre: 0</div>
                <button id="ver-horario" type="button" title="Abre estos ramos en el horario tentativo, en otra pestaña">Ver horario tentativo</button>
                <div class="navegacion-semestres">
                    <button id="anterior-semestre" class="btn-navegacion" type="button">←</button>
                    <button id="seleccionar-semestre" type="button">Seleccionar Semestre</button>
                    <button id="siguiente-semestre" class="btn-navegacion" type="button">→</button>
                </div>
                <button id="agregar-verano" type="button">Agregar semestre de verano</button>
                <button id="resetear-generador" type="button" style="margin-top:10px;">Resetear mi malla</button>
                <div class="archivo-plan">
                    <button id="ver-avance" type="button" title="Abre tu plan completo en otra pestaña, para ir marcando lo que apruebas">Ver mi avance</button>
                    <button id="descargar-plan" type="button" title="Descarga tu plan en un archivo, para respaldarlo o llevarlo a otro equipo">Descargar plan</button>
                    <button id="cargar-plan" type="button" title="Abre un plan que descargaste antes">Cargar plan</button>
                    <button id="pasar-a-multimalla" type="button" title="Combina este plan con otra malla. El plan de esta malla queda igual.">Pasar a Multimalla</button>
                </div>
                <div class="pool-fuera-malla">
                    <div class="pool-fuera-header">
                        <strong>Ramos no usados</strong>
                        <button id="agregar-ramo-fuera" type="button">Agregar desde catálogo</button>
                    </div>
                    <div id="pool-ramos-fuera-lista" class="pool-fuera-lista"></div>
                </div>
                <div id="modal-semestres" class="modal-semestres oculto">
                    <div class="modal-contenido">
                        <h3>Selecciona un semestre</h3>
                        <div id="lista-semestres"></div>
                        <button id="cerrar-modal-semestres" type="button">Cerrar</button>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>
