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
        <a class="carrera-btn" href={`${base}/listado`}>Malla Interactiva</a>
        <a class="carrera-btn" href={`${base}/multimalla`}>Multi-malla</a>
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
                        <li><strong>Malla Interactiva:</strong> para planificar con una sola malla.</li>
                        <li><strong>Multi-malla:</strong> para llevar dos planes a la vez, por ejemplo una doble titulación o un magíster. Te muestra qué ramos y electivos sirven para ambos.</li>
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
                        Dentro de cada malla, el botón <strong>? Guía</strong> te muestra zona por zona qué hace cada cosa y para qué sirve.
                    </p>

                    <h3>Dónde se guarda tu plan</h3>
                    <p>
                        Solo en este navegador. En la Malla Interactiva se guarda solo; en la Multi-malla, cuando presionas <strong>Guardar configuración</strong>. Si vas a cambiar de equipo o quieres un respaldo, usa <strong>Descargar plan</strong> y después <strong>Cargar plan</strong>.
                    </p>

                    <h3>Sobre los datos</h3>
                    <p>
                        Los semestres en que se dicta cada ramo salen de los últimos dos años en que se impartió. Son referenciales: confírmalos antes de inscribir.
                    </p>

                    <h3>Detrás de esta app</h3>
                    <p>
                        Aquí el creador de la página. Este proyecto nació porque quería ver con mayor facilidad mi avance en la carrera. Como vi otras páginas que permitían hacer esto (no diré el nombre, pero empieza con F y termina con ederico Santa María dkdk), quise intentar crear algo similar con lo que aprendí en un curso.
                    </p>
                    <p>
                        Lo empecé en las vacaciones de invierno de 2025 y lo continué durante el verano de 2026. Al final, le puse tanto empeño que decidí extenderlo a más carreras. La información fue obtenida de fuentes públicas en línea, extrayéndola directamente del HTML con ayuda de Python para hacerlo más rápido.
                    </p>
                    <p>
                        En general, estos datos son referenciales, así que igual confirmen la información si algo no les cuadra (por la fuente de donde los extraje y por cómo lo hice debería estar bien, pero por si acaso). Además, pronto abriré algún medio para que puedan reportar errores o proponer ideas nuevas que se podrían implementar 😎.
                    </p>
                    <p>
                        Espero que esto le sirva a otras personas que también encuentran difícil visualizar su avance y quieran planificarse mejor para los próximos semestres, además de explorar opciones como una doble titulación con algún magíster (iré agregando los que faltan poco a poco, pero como ya empezó el semestre, puede que me demore).
                    </p>
                </div>
            </div>
        </div>
    {/if}
</section>
