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
        aria-label="Información sobre la app"
        on:click={abrirModalInfo}
    >
        i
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
                    <h2 id="home-info-modal-title">Información de la app</h2>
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
                    <p><strong>Malla interactiva:</strong></p>
                    <p>
                        Puedes seleccionar licenciaturas, títulos profesionales, magísteres y, próximamente, minors. Entra a un plan y revisa sus requisitos pasando el mouse sobre cada ramo.
                    </p>
                    <p>
                        También puedes revisar el listado de electivos disponibles presionando el botón de configuración en una de las plantillas de electivos y seleccionando alguno para ver sus requisitos y otra información. Puedes filtrar los ramos electivos que puedes tomar o aquellos que no han sido descontinuados (es decir, que tienen datos en los últimos dos años).
                    </p>

                    <p><strong>Multimalla:</strong></p>
                    <p>
                        Arma tu malla a partir de dos carreras. Puedes configurar los electivos como en Malla Interactiva y, además, ver los ramos que sirven como electivos para ambas carreras seleccionando esta opción en los filtros. De esta forma, se mostrarán los ramos que aparecen en ambas listas como “Coincide”, y también podrás filtrar únicamente por estos.
                    </p>
                    <p>
                        Además, puedes guardar tu configuración manualmente con un nombre para revisarla después, o guardarla automáticamente tras el primer guardado manual.
                    </p>

                    <p><strong>Modo información:</strong></p>
                    <p>
                        Muestra detalles de cada ramo, como requisitos, equivalencias, semestres en los que están disponibles, el programa y otros datos útiles.
                    </p>

                    <p><strong>Íconos:</strong></p>
                    <p>
                        Muestra los semestres en los que el ramo está disponible: si es que el ramo solo se da en otoño (O), si solo se da en primavera (P) o si es que se da en verano (V). Estos datos se obtienen a partir de los últimos dos años en que se han impartido los ramos. Como son solo referenciales, se recomienda revisar cada ramo en detalle en caso de que necesites cursarlo.
                    </p>
                    <p>
                        También se muestra un símbolo de estrella (⭐) si el ramo tiene requisitos por créditos o requisitos de AUTOR.
                    </p>

                    <p><strong>Opciones:</strong></p>
                    <ul>
                        <li><strong>No considerar AUTOR en requisitos:</strong> permite ignorar AUTOR para analizar más claramente los requisitos formales.</li>
                        <li><strong>Considerar equivalentes como aprobados:</strong> si aprobaste un ramo, se consideran sus equivalentes como aprobados.</li>
                        <li><strong>Auto-aprobar plantillas cortas:</strong> auto-selecciona ciertas plantillas de electivos con pocos ramos.</li>
                        <li><strong>Permitir seleccionar ramos bloqueados por requisitos.</strong></li>
                        <li><strong>Mostrar ramos que abre:</strong> marca los ramos que se habilitan al aprobar el ramo que estás mirando.</li>
                    </ul>

                    <p><strong>Detrás de esta app:</strong></p>
                    <p>
                        Aquí el creador de la página. Este proyecto nació porque quería ver con mayor facilidad mi avance en la carrera. Como vi otras páginas que permitían hacer esto (no diré el nombre, pero empieza con F y termina con ederico Santa María dkdk), quise intentar crear algo similar con lo que aprendí en un curso.
                    </p>
                    <p>
                        Lo empecé en las vacaciones de invierno del año pasado y lo continué durante este verano. Al final, le puse tanto empeño que decidí extenderlo a más carreras. La información fue obtenida de fuentes públicas en línea, extrayéndola directamente del HTML con ayuda de Python para hacerlo más rápido.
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
