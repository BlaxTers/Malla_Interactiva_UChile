<svelte:head>
    <title>Inicio | Malla Interactiva UChile</title>
    <link rel="stylesheet" href={`${base}/css/index.css`} />
</svelte:head>

<script>
    import { base } from '$app/paths';

    let modalInfoAbierto = false;

    function abrirModalInfo() {
        modalInfoAbierto = true;
    }

    function cerrarModalInfo() {
        modalInfoAbierto = false;
    }

    function cerrarModalInfoPorFondo(event) {
        if (event.currentTarget === event.target) {
            cerrarModalInfo();
        }
    }
</script>

<section class="home-page">
    <button
        id="home-info-btn"
        class="home-info-btn"
        type="button"
        on:click={abrirModalInfo}
    >
        ¿Cómo funciona?
    </button>

    <h1>Malla Interactiva UChile</h1>
    <p>Selecciona el modo que deseas utilizar.</p>

    <div class="carreras">
        <a class="carrera-btn" href={`${base}/listado`}>
            Malla
            <span>Planifica tus ramos semestre a semestre.</span>
        </a>
        <a class="carrera-btn" href={`${base}/multimalla`}>
            Multimalla
            <span>Combina dos mallas en un solo plan.</span>
        </a>
        <a class="carrera-btn" href={`${base}/horario`}>
            Horario
            <span>Prueba cómo quedaría tu semana.</span>
        </a>
        <a class="carrera-btn" href={`${base}/avance`}>
            Avance
            <span>Ve tu plan completo y tacha lo que apruebas.</span>
        </a>
    </div>

    {#if modalInfoAbierto}
        <div
            class="home-info-modal-overlay"
            role="presentation"
            on:click={cerrarModalInfoPorFondo}
            on:keydown={(event) => event.key === 'Escape' && cerrarModalInfo()}
        >
            <div
                class="home-info-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="home-info-modal-title"
            >
                <div class="home-info-modal-header">
                    <h2 id="home-info-modal-title">Cómo funciona</h2>
                    <button
                        class="home-info-close"
                        type="button"
                        aria-label="Cerrar información"
                        on:click={cerrarModalInfo}
                    >
                        ×
                    </button>
                </div>

                <div class="home-info-modal-body">
                    <p>
                        Esta página te ayuda a planificar tu carrera semestre a semestre: eliges los ramos que vas a tomar y ves cuáles se van abriendo.
                    </p>

                    <h3>¿Qué modo uso?</h3>
                    <ul>
                        <li><strong>Malla:</strong> para planificar con una sola malla.</li>
                        <li><strong>Multimalla:</strong> para llevar dos planes a la vez, por ejemplo una doble titulación o un magíster. Te muestra qué ramos y electivos sirven para ambos.</li>
                        <li><strong>Horario:</strong> para probar cómo quedaría tu semana, según los horarios que ha tenido cada ramo en los últimos años.</li>
                        <li><strong>Avance:</strong> para ver completo un plan que ya armaste e ir tachando los ramos que apruebas.</li>
                    </ul>

                    <h3>Cómo se usa</h3>
                    <ol>
                        <li>Elige tu malla.</li>
                        <li>Agrega los ramos que ya hiciste o vas a tomar este semestre: haz clic en cada uno o, en el celular, tócalo y presiona <strong>Agregar</strong>.</li>
                        <li>Pasa el mouse sobre un ramo (o tócalo) para ver qué necesita y qué abre.</li>
                        <li>Avanza al semestre siguiente con la flecha → y mira qué ramos se abrieron.</li>
                        <li>En los electivos, presiona ⚙ (o <strong>Elegir electivo</strong> en el celular) y elige el ramo que quieres.</li>
                    </ol>
                    <p>
                        En Malla, Multimalla y Horario, el botón <strong>? Guía</strong> te muestra zona por zona qué hace cada cosa y para qué sirve.
                    </p>

                    <h3>Dónde se guarda tu plan</h3>
                    <p>
                        Solo en este navegador. En Malla se guarda solo; en Multimalla, cuando presionas <strong>Guardar configuración</strong>. Si vas a cambiar de equipo o quieres un respaldo, usa <strong>Descargar plan</strong> y después <strong>Cargar plan</strong>.
                    </p>

                    <h3>Sobre los datos</h3>
                    <p>
                        Los semestres en que se dicta cada ramo salen de los últimos dos años en que se impartió. Son referenciales: confírmalos antes de inscribir.
                    </p>
                </div>
            </div>
        </div>
    {/if}
</section>
