import { cargarCarrerasPorCategoria, cargarDatosCarrera } from './dataLoader.js';
import { crearEstadoAlumno, cumpleRequisito, requisitosFueraDeMalla, verificarRequisitos } from './requisitos.js';
import { expandirRamosAprobadosConPlantillasEspeciales, encontrarPlantillasConRamo, quitarTildes, engancharCierrePorFondo, pintarCodigos, urlHistorial } from './utils.js';
import { getOpciones, initMenuOpciones } from './opciones.js';
import { limpiarPlan } from './limpieza.js';
import {
    agregarLineasDeAviso, avisarEstacionesNuevas, avisarRamosQuitados, avisoEstacion, notaRequisitosFuera, ocultarAviso,
    mostrarAviso
} from './avisos.js';
import { descargarPlan, elegirPlan } from './archivoPlan.js';
import { guardarAprobados, leerAprobados, verAvance } from './aprobados.js';
import { leerPlanGuardado } from './estado.js';
import { agregarBotonGuia, initGuia } from './guia.js';
import { GUIAS } from './guiaPasos.js';
import { abrirFicha, accionesDeRamo, actualizarBarra, fueConElDedo } from './celular.js';
import { borrarFlechas, dibujarFlechas } from './flechas.js';
import { verHorarioDelSemestre } from './irAHorario.js';

const CONFIGS_KEY = 'multimalla_configs_v1';
const ELECTIVOS_AUTO_SYNC_KEY = 'multimalla_electivos_auto_sync_v1';
const ELECTIVOS_INTERSECT_KEY = 'multimalla_electivos_intersect_v1';
const MULTIMALLA_AUTO_GUARDADO_KEY = 'multimalla_auto_guardado_v1';
const MULTIMALLA_PREGUNTAR_REPETIDA_KEY = 'multimalla_preguntar_repetida_v1';
const MULTIMALLA_BORRADOR_KEY = 'multimalla_borrador_v1';
const MULTIMALLA_SYNC_SCROLL_KEY = 'multimalla_sync_scroll_v1';
const FILTROS_GLOBALES_KEY = 'malla_filtros_global_v1';
const FILTROS_GLOBALES_EVENT = 'malla:filtros-globales-actualizados';

const estado = {
    primera: null,
    segunda: null,
    carreras: {},
    porCodigo: new Map(),
    semestreActual: 1,
    maxSemestre: 1,
    split: 50,
    configActualId: '',
    configActualTitulo: '',
    seleccionados: new Map(),
    semestresVeranoActivos: [],
    ramosFueraMalla: [],
    electivosSeleccionados: {
        c1: {},
        c2: {}
    },
    detalle1: null,
    detalle2: null,
    catalogoEquivalentes: {},
    sincronizandoElectivo: false
};

const slotsContainer = document.getElementById('slots-seleccion');
const carrerasContainer = document.getElementById('carreras-contenedor');
const continuarBtn = document.getElementById('continuar-btn');
const avisoPlanTraido = document.getElementById('aviso-plan-traido');
const menuView = document.getElementById('menu-multimalla');
const paso2View = document.getElementById('paso-2');
const volverMenuBtn = document.getElementById('volver-menu-btn');
const abrirCargarBtn = document.getElementById('abrir-cargar-btn');
const modalCargar = document.getElementById('modal-cargar');
const cerrarCargarBtn = document.getElementById('cerrar-cargar-btn');
const listaConfigs = document.getElementById('lista-configs');

const splitDivider = document.getElementById('split-divider');
const splitContainer = document.getElementById('mallas-split');
const mallaIzquierdaPanel = document.getElementById('malla-izquierda-panel');
const mallaDerechaPanel = document.getElementById('malla-derecha-panel');
const mallaIzquierdaTitulo = document.getElementById('malla-izquierda-titulo');
const mallaDerechaTitulo = document.getElementById('malla-derecha-titulo');
const mallaIzquierda = document.getElementById('malla-izquierda');
const mallaDerecha = document.getElementById('malla-derecha');
const generadorSemestreTexto = document.getElementById('generador-semestre-texto');
const generadorLista = document.getElementById('generador-lista');
const generadorCreditos = document.getElementById('generador-creditos');
const generadorAnterior = document.getElementById('generador-anterior');
const generadorCentro = document.getElementById('generador-centro');
const generadorSiguiente = document.getElementById('generador-siguiente');
const generadorVerano = document.getElementById('generador-verano');
const toggleGeneradorBtn = document.getElementById('toggle-generador');
const generadorMallaPanel = document.getElementById('generador-malla-mm');
const agregarRamoFueraBtn = document.getElementById('agregar-ramo-fuera-mm');
const poolRamosFueraLista = document.getElementById('pool-ramos-fuera-lista-mm');
const guardarConfigBtn = document.getElementById('guardar-config-btn');
const resetearConfigBtn = document.getElementById('resetear-config-btn');
const toggleInfoBtn = document.getElementById('toggle-ramo-info');
const swapMallasBtn = document.getElementById('swap-mallas-btn');
const syncScrollBtn = document.getElementById('sync-scroll-btn');
const modalSemestres = document.getElementById('modal-semestres-mm');
const listaSemestres = document.getElementById('lista-semestres-mm');
const cerrarModalSemestresBtn = document.getElementById('cerrar-modal-semestres-mm');
const navToggleBtn = document.getElementById('nav-toggle');
const navMenu = document.getElementById('nav-menu');
const navBackdrop = document.getElementById('nav-backdrop');
const pestanas = { c1: document.getElementById('pestana-c1'), c2: document.getElementById('pestana-c2') };

let modoInfoActivo = false;
let movimientoSincronizado = localStorage.getItem(MULTIMALLA_SYNC_SCROLL_KEY) === 'true';
let sincronizandoScroll = false;
let swapAnimacionTimeout = null;

function limpiarRamosRequeridosVisual() {
    document.querySelectorAll('.ramo-chip.requerido, .pool-item-mm.requerido').forEach((el) => {
        el.classList.remove('requerido');
    });
    document.querySelectorAll('.ramo-chip.abre, .pool-item-mm.abre').forEach((el) => {
        el.classList.remove('abre');
    });
    borrarFlechas();
}

function getFiltrosGlobales() {
    try {
        const data = JSON.parse(localStorage.getItem(FILTROS_GLOBALES_KEY) || '{}');
        return {
            ocultarNoDisponibles: !!data.ocultarNoDisponibles,
            ocultarDescontinuados: !!data.ocultarDescontinuados
        };
    } catch {
        return {
            ocultarNoDisponibles: false,
            ocultarDescontinuados: false
        };
    }
}

function setFiltrosGlobales(parcial) {
    const actual = getFiltrosGlobales();
    const siguiente = { ...actual, ...parcial };
    localStorage.setItem(FILTROS_GLOBALES_KEY, JSON.stringify(siguiente));
    window.dispatchEvent(new CustomEvent(FILTROS_GLOBALES_EVENT, { detail: siguiente }));
    return siguiente;
}

function normalizarListaElectivo(lista = [], bloqueId = '', plantillaCodigo = '') {
    if (Array.isArray(lista)) {
        return lista
            .filter((item) => item && item.codigo)
            .map((item) => ({
                ...item,
                codigo: item.codigo,
                nombre: item.nombre || item.codigo,
                creditos: Number(item.creditos || 0),
                bloqueId: item.bloqueId || bloqueId,
                plantillaCodigo: item.plantillaCodigo || plantillaCodigo
            }));
    }

    if (lista && typeof lista === 'object' && lista.codigo) {
        return [{
            ...lista,
            codigo: lista.codigo,
            nombre: lista.nombre || lista.codigo,
            creditos: Number(lista.creditos || 0),
            bloqueId: lista.bloqueId || bloqueId,
            plantillaCodigo: lista.plantillaCodigo || plantillaCodigo
        }];
    }

    return [];
}

function normalizarElectivosSeleccionados(raw = {}) {
    const normalizarLado = (ladoRaw = {}) => {
        const salida = {};
        if (!ladoRaw || typeof ladoRaw !== 'object') {
            return salida;
        }

        for (const [plantillaCodigo, valor] of Object.entries(ladoRaw)) {
            const lista = normalizarListaElectivo(valor, '', plantillaCodigo);
            if (lista.length) {
                salida[plantillaCodigo] = lista;
            }
        }
        return salida;
    };

    return {
        c1: normalizarLado(raw.c1),
        c2: normalizarLado(raw.c2)
    };
}

function obtenerListaElectivoPlantilla(lado, plantillaCodigo) {
    const valor = estado.electivosSeleccionados?.[lado]?.[plantillaCodigo];
    return normalizarListaElectivo(valor, '', plantillaCodigo);
}

function setListaElectivoPlantilla(lado, plantillaCodigo, lista) {
    const normalizada = normalizarListaElectivo(lista, '', plantillaCodigo);
    if (!normalizada.length) {
        delete estado.electivosSeleccionados[lado][plantillaCodigo];
        return;
    }
    estado.electivosSeleccionados[lado][plantillaCodigo] = normalizada;
}

function initMenuNavegacion() {
    if (!navToggleBtn || !navMenu || !navBackdrop) {
        return;
    }

    // En SvelteKit el layout global ya controla el menu de navegacion.
    if (navMenu.hasAttribute('hidden') || navBackdrop.hasAttribute('hidden')) {
        return;
    }

    const abrir = () => {
        navMenu.classList.remove('hidden');
        navBackdrop.classList.remove('hidden');
        navMenu.setAttribute('aria-hidden', 'false');
        navToggleBtn.setAttribute('aria-expanded', 'true');
    };

    const cerrar = () => {
        navMenu.classList.add('hidden');
        navBackdrop.classList.add('hidden');
        navMenu.setAttribute('aria-hidden', 'true');
        navToggleBtn.setAttribute('aria-expanded', 'false');
    };

    navToggleBtn.addEventListener('click', (event) => {
        event.stopPropagation();
        if (navMenu.classList.contains('hidden')) {
            abrir();
        } else {
            cerrar();
        }
    });

    navMenu.addEventListener('click', (event) => {
        event.stopPropagation();
    });

    navBackdrop.addEventListener('click', cerrar);

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && !navMenu.classList.contains('hidden')) {
            cerrar();
        }
    });

    navMenu.querySelectorAll('[data-nav-link]').forEach((link) => {
        link.addEventListener('click', cerrar);
    });

    document.addEventListener('click', () => {
        if (!navMenu.classList.contains('hidden')) {
            cerrar();
        }
    });
}

function getAutoSyncElectivos() {
    const raw = localStorage.getItem(ELECTIVOS_AUTO_SYNC_KEY);
    if (raw === null) {
        return true;
    }
    return raw !== 'false';
}

function setAutoSyncElectivos(activo) {
    localStorage.setItem(ELECTIVOS_AUTO_SYNC_KEY, activo ? 'true' : 'false');
}

function getIntersectElectivos() {
    const raw = localStorage.getItem(ELECTIVOS_INTERSECT_KEY);
    if (raw === null) {
        return false;
    }
    return raw === 'true';
}

function setIntersectElectivos(activo) {
    localStorage.setItem(ELECTIVOS_INTERSECT_KEY, activo ? 'true' : 'false');
}

function getAutoGuardadoMultimalla() {
    return localStorage.getItem(MULTIMALLA_AUTO_GUARDADO_KEY) === 'true';
}

function setAutoGuardadoMultimalla(activo) {
    localStorage.setItem(MULTIMALLA_AUTO_GUARDADO_KEY, activo ? 'true' : 'false');
}

function getPreguntarRepetidaMultimalla() {
    const raw = localStorage.getItem(MULTIMALLA_PREGUNTAR_REPETIDA_KEY);
    if (raw === null) {
        return true;
    }
    return raw !== 'false';
}

function setPreguntarRepetidaMultimalla(activo) {
    localStorage.setItem(MULTIMALLA_PREGUNTAR_REPETIDA_KEY, activo ? 'true' : 'false');
}

function setMovimientoSincronizadoPersistente(activo) {
    localStorage.setItem(MULTIMALLA_SYNC_SCROLL_KEY, activo ? 'true' : 'false');
}

function crearModalParRepetido() {
    if (document.getElementById('modal-par-repetido')) {
        return;
    }

    const modal = document.createElement('div');
    modal.id = 'modal-par-repetido';
    modal.className = 'modal-cargar hidden';
    modal.setAttribute('aria-hidden', 'true');
    modal.innerHTML = `
        <div class="modal-cargar-contenido modal-par-repetido-contenido">
            <div class="modal-header">
                <h3>Configuración repetida</h3>
                <button id="cerrar-modal-par-repetido" class="modal-cerrar" type="button">×</button>
            </div>
            <p id="texto-modal-par-repetido" class="modal-par-repetido-texto"></p>
            <label class="option-item modal-par-repetido-check">
                <input type="checkbox" id="chk-par-repetido-no-preguntar">
                <span>No volver a preguntar para pares repetidos</span>
            </label>
            <div class="modal-par-repetido-acciones">
                <button id="btn-par-repetido-cargar" type="button">Cargar existente</button>
                <button id="btn-par-repetido-nuevo" type="button">Crear nueva</button>
            </div>
        </div>
    `;

    document.body.appendChild(modal);
}

function preguntarParRepetidoPersonalizado(config) {
    crearModalParRepetido();

    const modal = document.getElementById('modal-par-repetido');
    const texto = document.getElementById('texto-modal-par-repetido');
    const chkNoPreguntar = document.getElementById('chk-par-repetido-no-preguntar');
    const btnCargar = document.getElementById('btn-par-repetido-cargar');
    const btnNuevo = document.getElementById('btn-par-repetido-nuevo');
    const btnCerrar = document.getElementById('cerrar-modal-par-repetido');

    texto.textContent = `Ya existe una configuración para este par: "${config.titulo}".`;
    chkNoPreguntar.checked = false;

    modal.classList.remove('hidden');
    modal.setAttribute('aria-hidden', 'false');

    return new Promise((resolve) => {
        let cerrado = false;

        const cerrar = (usarExistente) => {
            if (cerrado) {
                return;
            }
            cerrado = true;

            modal.classList.add('hidden');
            modal.setAttribute('aria-hidden', 'true');

            btnCargar.removeEventListener('click', onCargar);
            btnNuevo.removeEventListener('click', onNuevo);
            btnCerrar.removeEventListener('click', onNuevo);
            modal.removeEventListener('click', onOverlay);

            resolve({
                usarExistente,
                noPreguntar: chkNoPreguntar.checked
            });
        };

        const onCargar = () => cerrar(true);
        const onNuevo = () => cerrar(false);
        const onOverlay = (event) => {
            if (event.target === modal) {
                cerrar(false);
            }
        };

        btnCargar.addEventListener('click', onCargar);
        btnNuevo.addEventListener('click', onNuevo);
        btnCerrar.addEventListener('click', onNuevo);
        modal.addEventListener('click', onOverlay);
    });
}

function crearModalPrimerGuardado() {
    if (document.getElementById('modal-primer-guardado')) {
        return;
    }

    const modal = document.createElement('div');
    modal.id = 'modal-primer-guardado';
    modal.className = 'modal-cargar hidden';
    modal.setAttribute('aria-hidden', 'true');
    modal.innerHTML = `
        <div class="modal-cargar-contenido modal-primer-guardado-contenido">
            <div class="modal-header">
                <h3>Guardar configuración</h3>
                <button id="cerrar-modal-primer-guardado" class="modal-cerrar" type="button">×</button>
            </div>
            <label class="option-item option-inline" for="input-primer-guardado-nombre">
                <span>Nombre de la configuración</span>
                <input type="text" id="input-primer-guardado-nombre" class="modal-primer-guardado-input">
            </label>
            <label id="fila-primer-guardado-auto" class="option-item modal-primer-guardado-auto hidden">
                <input type="checkbox" id="chk-primer-guardado-auto">
                <span>Activar auto-guardado para multimalla</span>
            </label>
            <div class="modal-primer-guardado-acciones">
                <button id="btn-primer-guardado-cancelar" type="button">Cancelar</button>
                <button id="btn-primer-guardado-guardar" type="button">Guardar</button>
            </div>
        </div>
    `;

    document.body.appendChild(modal);
}

function preguntarPrimerGuardadoPersonalizado(tituloDefault, mostrarAutoGuardado) {
    crearModalPrimerGuardado();

    const modal = document.getElementById('modal-primer-guardado');
    const inputNombre = document.getElementById('input-primer-guardado-nombre');
    const filaAuto = document.getElementById('fila-primer-guardado-auto');
    const chkAuto = document.getElementById('chk-primer-guardado-auto');
    const btnGuardar = document.getElementById('btn-primer-guardado-guardar');
    const btnCancelar = document.getElementById('btn-primer-guardado-cancelar');
    const btnCerrar = document.getElementById('cerrar-modal-primer-guardado');

    inputNombre.value = tituloDefault;
    if (mostrarAutoGuardado) {
        filaAuto.classList.remove('hidden');
        chkAuto.checked = false;
    } else {
        filaAuto.classList.add('hidden');
        chkAuto.checked = getAutoGuardadoMultimalla();
    }

    modal.classList.remove('hidden');
    modal.setAttribute('aria-hidden', 'false');
    requestAnimationFrame(() => inputNombre.focus());

    return new Promise((resolve) => {
        let cerrado = false;

        const cerrar = (aceptar) => {
            if (cerrado) {
                return;
            }
            cerrado = true;

            modal.classList.add('hidden');
            modal.setAttribute('aria-hidden', 'true');

            btnGuardar.removeEventListener('click', onGuardar);
            btnCancelar.removeEventListener('click', onCancelar);
            btnCerrar.removeEventListener('click', onCancelar);
            inputNombre.removeEventListener('keydown', onInputKeyDown);
            modal.removeEventListener('click', onOverlay);

            if (!aceptar) {
                resolve({ cancelado: true });
                return;
            }

            resolve({
                cancelado: false,
                titulo: normalizarTituloConfig(inputNombre.value, tituloDefault),
                configurarAutoGuardado: mostrarAutoGuardado,
                activarAutoGuardado: chkAuto.checked
            });
        };

        const onGuardar = () => cerrar(true);
        const onCancelar = () => cerrar(false);
        const onInputKeyDown = (event) => {
            if (event.key === 'Enter') {
                event.preventDefault();
                cerrar(true);
            }
        };
        const onOverlay = (event) => {
            if (event.target === modal) {
                cerrar(false);
            }
        };

        btnGuardar.addEventListener('click', onGuardar);
        btnCancelar.addEventListener('click', onCancelar);
        btnCerrar.addEventListener('click', onCancelar);
        inputNombre.addEventListener('keydown', onInputKeyDown);
        modal.addEventListener('click', onOverlay);
    });
}

function crearModalConfirmacionSimple() {
    if (document.getElementById('modal-confirmacion-simple')) {
        return;
    }

    const modal = document.createElement('div');
    modal.id = 'modal-confirmacion-simple';
    modal.className = 'modal-cargar hidden';
    modal.setAttribute('aria-hidden', 'true');
    modal.innerHTML = `
        <div class="modal-cargar-contenido modal-confirmacion-simple-contenido">
            <div class="modal-header">
                <h3 id="titulo-modal-confirmacion-simple">Confirmación</h3>
                <button id="cerrar-modal-confirmacion-simple" class="modal-cerrar" type="button">×</button>
            </div>
            <p id="texto-modal-confirmacion-simple" class="modal-confirmacion-simple-texto"></p>
            <div class="modal-confirmacion-simple-acciones">
                <button id="btn-modal-confirmacion-cancelar" type="button">Cancelar</button>
                <button id="btn-modal-confirmacion-aceptar" type="button">Aceptar</button>
            </div>
        </div>
    `;

    document.body.appendChild(modal);
}

function preguntarConfirmacionSimple({ titulo = 'Confirmación', mensaje = '¿Deseas continuar?' } = {}) {
    crearModalConfirmacionSimple();

    const modal = document.getElementById('modal-confirmacion-simple');
    const tituloEl = document.getElementById('titulo-modal-confirmacion-simple');
    const textoEl = document.getElementById('texto-modal-confirmacion-simple');
    const btnAceptar = document.getElementById('btn-modal-confirmacion-aceptar');
    const btnCancelar = document.getElementById('btn-modal-confirmacion-cancelar');
    const btnCerrar = document.getElementById('cerrar-modal-confirmacion-simple');

    tituloEl.textContent = titulo;
    textoEl.textContent = mensaje;

    modal.classList.remove('hidden');
    modal.setAttribute('aria-hidden', 'false');

    return new Promise((resolve) => {
        let cerrado = false;

        const cerrar = (aceptar) => {
            if (cerrado) {
                return;
            }
            cerrado = true;

            modal.classList.add('hidden');
            modal.setAttribute('aria-hidden', 'true');

            btnAceptar.removeEventListener('click', onAceptar);
            btnCancelar.removeEventListener('click', onCancelar);
            btnCerrar.removeEventListener('click', onCancelar);
            modal.removeEventListener('click', onOverlay);

            resolve(aceptar);
        };

        const onAceptar = () => cerrar(true);
        const onCancelar = () => cerrar(false);
        const onOverlay = (event) => {
            if (event.target === modal) {
                cerrar(false);
            }
        };

        btnAceptar.addEventListener('click', onAceptar);
        btnCancelar.addEventListener('click', onCancelar);
        btnCerrar.addEventListener('click', onCancelar);
        modal.addEventListener('click', onOverlay);
    });
}

function initOpcionesMultimalla() {
    const menu = document.getElementById('menu-opciones');
    if (!menu || menu.querySelector('#opt-mm-auto-guardado')) {
        return;
    }

    const seccion = document.createElement('div');
    seccion.className = 'opciones-multimalla-seccion';
    seccion.innerHTML = `
        <h3>Opciones Multimalla</h3>
        <label class="option-item">
            <input type="checkbox" id="opt-mm-auto-guardado">
            <span>Auto-guardar configuración multimalla</span>
        </label>
        <label class="option-item">
            <input type="checkbox" id="opt-mm-preguntar-repetida">
            <span>Preguntar al repetir las mismas dos mallas</span>
        </label>
    `;

    menu.appendChild(seccion);

    const chkAuto = seccion.querySelector('#opt-mm-auto-guardado');
    const chkRepetida = seccion.querySelector('#opt-mm-preguntar-repetida');

    const sync = () => {
        chkAuto.checked = getAutoGuardadoMultimalla();
        chkRepetida.checked = getPreguntarRepetidaMultimalla();
    };

    chkAuto.addEventListener('change', () => setAutoGuardadoMultimalla(chkAuto.checked));
    chkRepetida.addEventListener('change', () => setPreguntarRepetidaMultimalla(chkRepetida.checked));
    window.addEventListener('app-opciones-cambiadas', sync);
    sync();
}

function normalizarTituloConfig(titulo, respaldo) {
    const limpio = String(titulo || '').trim();
    return limpio || respaldo;
}

function generarTituloUnico(tituloBase, configs = [], idActual = '') {
    const base = normalizarTituloConfig(tituloBase, 'Configuración multimalla');
    const usados = new Set(
        configs
            .filter((config) => String(config?.id || '') !== String(idActual || ''))
            .map((config) => String(config?.titulo || '').trim())
    );

    if (!usados.has(base)) {
        return base;
    }

    let contador = 1;
    let candidato = `${base} (${contador})`;
    while (usados.has(candidato)) {
        contador += 1;
        candidato = `${base} (${contador})`;
    }

    return candidato;
}

function coincideParCarreras(config, codigo1, codigo2) {
    const a = config?.carrera1;
    const b = config?.carrera2;
    return (a === codigo1 && b === codigo2) || (a === codigo2 && b === codigo1);
}

function tryAutoGuardarMultimalla() {
    ocultarAviso();
    anotarEstacionesMultimalla();
    guardarBorradorMultimalla();

    if (!getAutoGuardadoMultimalla()) return;
    if (!estado.configActualId) return;
    guardarConfiguracionActual({ silencioso: true });
}

function guardarBorradorMultimalla() {
    if (!estado.primera || !estado.segunda) {
        return;
    }

    const borrador = {
        url: window.location.search,
        configId: estado.configActualId,
        configTitulo: estado.configActualTitulo,
        carrera1: estado.primera.carr_codigo,
        carrera2: estado.segunda.carr_codigo,
        split: estado.split,
        semestreActual: estado.semestreActual,
        seleccionados: [...estado.seleccionados.values()],
        semestresVeranoActivos: [...(estado.semestresVeranoActivos || [])],
        ramosFueraMalla: [...(estado.ramosFueraMalla || [])],
        electivosSeleccionados: JSON.parse(JSON.stringify(estado.electivosSeleccionados || { c1: {}, c2: {} })),
        actualizadoEn: new Date().toISOString()
    };

    sessionStorage.setItem(MULTIMALLA_BORRADOR_KEY, JSON.stringify(borrador));
}

// El borrador solo sirve para no perder el avance al recargar (F5) esta misma pestaña.
// Al elegir dos carreras desde el menú se parte en blanco, o desde la configuración escogida.
function leerBorradorSiEsRecarga() {
    if (performance.getEntriesByType('navigation')[0]?.type !== 'reload') {
        return null;
    }
    try {
        const borrador = JSON.parse(sessionStorage.getItem(MULTIMALLA_BORRADOR_KEY) || 'null');
        return borrador?.url === window.location.search ? borrador : null;
    } catch {
        return null;
    }
}

function aplicarPlanGuardado(plan) {
    const seleccionados = Array.isArray(plan.seleccionados) ? plan.seleccionados : [];
    estado.split = Number(plan.split || 50);
    estado.semestreActual = Math.max(1, Number(plan.semestreActual) || 1);
    estado.seleccionados = new Map(seleccionados.map((s) => [s.codigo, s]));
    estado.semestresVeranoActivos = normalizarSemestresVeranoActivos([
        ...(plan.semestresVeranoActivos || []),
        ...seleccionados.map((s) => s.semestre),
        estado.semestreActual
    ]);
    estado.ramosFueraMalla = Array.isArray(plan.ramosFueraMalla) ? plan.ramosFueraMalla : [];
    estado.electivosSeleccionados = normalizarElectivosSeleccionados(plan.electivosSeleccionados || {});
    aplicarSplit(estado.split);
}

function obtenerCatalogoMultimalla() {
    return estado.detalle1?.datosCarrera?.catalogo || estado.detalle2?.datosCarrera?.catalogo || {};
}

function codigoExisteEnMallaMultimalla(codigo) {
    if (!codigo) {
        return false;
    }

    return Array.from(document.querySelectorAll('.ramo-chip')).some((chip) => (chip.dataset.codigo || '') === codigo);
}

function obtenerRamosFueraMallaOrdenados() {
    return [...(estado.ramosFueraMalla || [])].sort((a, b) => String(a.codigo || '').localeCompare(String(b.codigo || '')));
}

function eliminarRamoFueraMalla(codigo, opciones = {}) {
    const { quitarSeleccion = true, mostrarMensaje = false } = opciones;

    const indice = (estado.ramosFueraMalla || []).findIndex((ramo) => ramo.codigo === codigo);
    if (indice < 0) {
        return false;
    }

    const copia = copiarPlanMultimalla();
    estado.ramosFueraMalla.splice(indice, 1);

    if (quitarSeleccion) {
        quitarRamosDelPlanMultimalla([codigo], copia);
    } else {
        renderEstadoSeleccion();
        tryAutoGuardarMultimalla();
    }

    return true;
}

function consumirRamoFueraMallaPorElectivo(codigo) {
    // El ramo sigue en el plan si ya estaba: solo deja de ser "fuera de malla".
    eliminarRamoFueraMalla(codigo, { quitarSeleccion: false });
}

function agregarRamoFueraMallaDesdeCatalogo(codigo) {
    const catalogo = obtenerCatalogoMultimalla();
    const info = catalogo?.[codigo];
    if (!info) {
        return false;
    }

    if (codigoExisteEnMallaMultimalla(codigo)) {
        return false;
    }

    if ((estado.ramosFueraMalla || []).some((ramo) => ramo.codigo === codigo)) {
        return false;
    }

    estado.ramosFueraMalla.push({
        codigo,
        nombre: info.nombre || codigo,
        creditos: Number(info.creditos || 0),
        requisitos: info.requisitos || '',
        equivalencias: info.equivalencias || '',
        estaciones: Array.isArray(info.estaciones) ? info.estaciones : [],
        ultimo_anio: Number(info.ultimo_anio || 0),
        nota: info.nota || ''
    });

    renderEstadoSeleccion();
    tryAutoGuardarMultimalla();
    return true;
}

function agregarRamoFueraPoolASemestreActual(codigo) {
    const ramo = (estado.ramosFueraMalla || []).find((item) => item.codigo === codigo);
    if (!ramo) {
        return;
    }

    const seleccionadoExistente = estado.seleccionados.get(codigo);
    if (seleccionadoExistente && !seleccionadoExistente.esElectivo && !seleccionadoExistente.fueraMalla) {
        return;
    }

    if (seleccionadoExistente) {
        seleccionadoExistente.semestre = estado.semestreActual;
        renderEstadoSeleccion();
        tryAutoGuardarMultimalla();
        return;
    }

    const opciones = getOpciones();
    const disp1 = getDisponibilidad(estado.detalle1);
    const disp2 = getDisponibilidad(estado.detalle2);
    const estadoAlumno = calcularEstadoAlumno();
    const estadoReq = {
        ramos_aprobados: new Set(estadoAlumno.aprobados || []),
        creditos: Number(estadoAlumno.creditos || 0)
    };

    const disponible =
        disp1.disponibles.has(codigo) ||
        disp2.disponibles.has(codigo) ||
        (!disp1.bloqueados.has(codigo) && !disp2.bloqueados.has(codigo) && cumpleRequisito(ramo.requisitos || '', estadoReq));

    if (!disponible && !opciones.permitirSeleccionarBloqueados) {
        return;
    }

    estado.seleccionados.set(codigo, {
        codigo,
        nombre: ramo.nombre || codigo,
        creditos: Number(ramo.creditos || 0),
        semestre: estado.semestreActual,
        fueraMalla: true
    });

    renderEstadoSeleccion();
    tryAutoGuardarMultimalla();
}

function renderPoolRamosFueraMalla() {
    if (!poolRamosFueraLista) {
        return;
    }

    poolRamosFueraLista.innerHTML = '';
    const items = obtenerRamosFueraMallaOrdenados();

    if (!items.length) {
        const vacio = document.createElement('p');
        vacio.className = 'pool-vacio-mm';
        vacio.textContent = 'No hay ramos fuera de malla agregados.';
        poolRamosFueraLista.appendChild(vacio);
        return;
    }

    const disp1 = getDisponibilidad(estado.detalle1);
    const disp2 = getDisponibilidad(estado.detalle2);
    const estadoAlumno = calcularEstadoAlumno();
    const estadoReq = {
        ramos_aprobados: new Set(estadoAlumno.aprobados || []),
        creditos: Number(estadoAlumno.creditos || 0)
    };
    const opciones = getOpciones();

    items.forEach((item) => {
        const codigo = item.codigo;
        const seleccionado = estado.seleccionados.get(codigo);
        const yaAgregado = !!seleccionado;
        const yaTomado = !!seleccionado && Number(seleccionado.semestre || 0) < Number(estado.semestreActual || 1);
        const enBloqueados = disp1.bloqueados.has(codigo) || disp2.bloqueados.has(codigo);
        const disponiblePorSets = disp1.disponibles.has(codigo) || disp2.disponibles.has(codigo);
        const disponible = disponiblePorSets || (!enBloqueados && cumpleRequisito(item.requisitos || '', estadoReq));

        const fila = document.createElement('div');
        fila.className = 'pool-item-mm';
        fila.dataset.codigo = codigo;
        fila.dataset.nombre = item.nombre || codigo;
        fila.dataset.creditos = String(Number(item.creditos || 0));
        fila.dataset.requisitos = item.requisitos || '';
        fila.dataset.equivalencias = item.equivalencias || '';
        fila.dataset.urlPrograma = item.url_programa || '';
        fila.dataset.nota = item.nota || '';

        if (yaTomado) {
            fila.classList.add('tomado');
        } else if (disponible) {
            fila.classList.add('disponible');
        } else {
            fila.classList.add('bloqueado');
        }

        if (yaAgregado) {
            fila.classList.add('seleccionado');
        }

        fila.addEventListener('click', () => {
            if (!modoInfoActivo && fueConElDedo()) {
                abrirFichaMultimalla({
                    ramoEl: fila,
                    datos: item,
                    bloqueado: !disponible,
                    alternar: () => (seleccionado?.semestre === estado.semestreActual
                        ? quitarRamosDelPlanMultimalla([codigo])
                        : agregarRamoFueraPoolASemestreActual(codigo))
                });
                return;
            }
            if (!modoInfoActivo && !yaAgregado && (disponible || opciones.permitirSeleccionarBloqueados)) {
                agregarRamoFueraPoolASemestreActual(codigo);
                return;
            }
            if (!modoInfoActivo && yaAgregado && (seleccionado?.esElectivo || seleccionado?.fueraMalla)) {
                agregarRamoFueraPoolASemestreActual(codigo);
                return;
            }
            if (!modoInfoActivo) {
                return;
            }
            abrirModalInfoMultimalla({
                codigo,
                nombre: item.nombre || codigo,
                creditos: Number(item.creditos || 0),
                urlPrograma: item.url_programa || '',
                estaciones: Array.isArray(item.estaciones) ? item.estaciones : [],
                ultimoAnio: Number(item.ultimo_anio || 0),
                requisitos: item.requisitos || '',
                equivalencias: item.equivalencias || '',
                nota: item.nota || ''
            });
        });

        fila.addEventListener('pointerenter', (event) => {
            if (event.pointerType === 'touch') {
                return;
            }
            if (!modoInfoActivo) {
                return;
            }
            marcarRamosRequeridosDesdeInfo(codigo, item.requisitos || '');
        });
        fila.addEventListener('pointerleave', (event) => {
            if (!modoInfoActivo) {
                return;
            }
            limpiarRamosRequeridos(event);
        });


        const main = document.createElement('div');
        main.className = 'pool-item-main-mm';
        main.innerHTML = `<strong>${codigo}</strong><p>${item.nombre}</p><span class="creditos">${Number(item.creditos || 0)} cr</span>`;

        const acciones = document.createElement('div');
        acciones.className = 'pool-acciones-mm';

        const btnQuitar = document.createElement('button');
        btnQuitar.type = 'button';
        btnQuitar.textContent = '🗑';
        btnQuitar.title = 'Quitar del pool';
        btnQuitar.setAttribute('aria-label', 'Quitar del pool');
        btnQuitar.addEventListener('click', (event) => {
            event.stopPropagation();
            eliminarRamoFueraMalla(codigo, { quitarSeleccion: true, mostrarMensaje: true });
        });

        acciones.append(btnQuitar);
        fila.append(main, acciones);
        poolRamosFueraLista.appendChild(fila);
    });
}

function abrirModalAgregarRamoFueraMalla() {
    const anterior = document.getElementById('modal-catalogo-fuera-mm');
    if (anterior) {
        anterior.remove();
    }

    const modal = document.createElement('div');
    modal.id = 'modal-catalogo-fuera-mm';
    modal.className = 'modal-overlay';
    modal.innerHTML = `
        <div class="modal-contenido modal-catalogo-fuera-mm">
            <div class="modal-header">
                <h3>Agregar ramo fuera de malla</h3>
                <button class="modal-cerrar" aria-label="Cerrar">✕</button>
            </div>
            <input type="text" class="electivos-busca" placeholder="Busca por código o nombre...">
            <button type="button" class="filtros-toggle-btn-mm" aria-expanded="false">⚙ Filtros</button>
            <div class="electivos-filtros-mm">
                <label id="filtro-no-disponibles-pool-mm"><input type="checkbox" id="chk-no-disponibles-pool-mm"> Ocultar ramos no disponibles</label>
                <label id="filtro-descontinuados-pool-mm"><input type="checkbox" id="chk-descontinuados-pool-mm"> Ocultar ramos descontinuados y cursos validados</label>
            </div>
            <div class="catalogo-fuera-lista-mm electivos-lista"></div>
        </div>
    `;
    document.body.appendChild(modal);

    const input = modal.querySelector('.electivos-busca');
    const lista = modal.querySelector('.catalogo-fuera-lista-mm');
    const chkNoDisponibles = modal.querySelector('#chk-no-disponibles-pool-mm');
    const chkDescontinuados = modal.querySelector('#chk-descontinuados-pool-mm');
    const btnToggleFiltros = modal.querySelector('.filtros-toggle-btn-mm');
    const contenedorFiltros = modal.querySelector('.electivos-filtros-mm');
    const filtroNoDisponibles = modal.querySelector('#filtro-no-disponibles-pool-mm');
    const filtroDescontinuados = modal.querySelector('#filtro-descontinuados-pool-mm');
    const catalogo = obtenerCatalogoMultimalla();
    const entradas = Object.entries(catalogo || {}).map(([codigo, info]) => ({
        codigo,
        nombre: info?.nombre || codigo,
        creditos: Number(info?.creditos || 0),
        ultimoAnio: Number(info?.ultimo_anio || 0)
    })).sort((a, b) => a.codigo.localeCompare(b.codigo));

    const mostrarTooltip = (elemento, texto) => {
        let tooltip = document.getElementById('electivos-tooltip');
        if (!tooltip) {
            tooltip = document.createElement('div');
            tooltip.id = 'electivos-tooltip';
            document.body.appendChild(tooltip);
        }
        tooltip.textContent = texto;
        const rect = elemento.getBoundingClientRect();
        tooltip.style.top = `${rect.bottom + 8}px`;
        tooltip.style.left = `${rect.left + window.scrollX}px`;
        tooltip.style.display = 'block';
    };

    const ocultarTooltip = () => {
        const tooltip = document.getElementById('electivos-tooltip');
        if (tooltip) {
            tooltip.style.display = 'none';
        }
    };

    const setFiltrosVisibles = (visible) => {
        if (!contenedorFiltros || !btnToggleFiltros) {
            return;
        }
        contenedorFiltros.classList.toggle('is-collapsed', !visible);
        btnToggleFiltros.setAttribute('aria-expanded', visible ? 'true' : 'false');
        btnToggleFiltros.classList.toggle('activo', visible);
    };

    setFiltrosVisibles(false);
    btnToggleFiltros?.addEventListener('click', () => {
        const visible = contenedorFiltros?.classList.contains('is-collapsed');
        setFiltrosVisibles(!!visible);
    });

    const filtrosGlobales = getFiltrosGlobales();
    chkNoDisponibles.checked = !!filtrosGlobales.ocultarNoDisponibles;
    chkDescontinuados.checked = !!filtrosGlobales.ocultarDescontinuados;

    const render = () => {
        const anioActual = new Date().getFullYear();
        const termino = quitarTildes((input?.value || '').trim().toLowerCase());
        const base = entradas.filter((item) => {
            const enMalla = codigoExisteEnMallaMultimalla(item.codigo);
            const enPool = (estado.ramosFueraMalla || []).some((ramo) => ramo.codigo === item.codigo);
            const noDisponible = enMalla || enPool;
            const descontinuado = !item.ultimoAnio || (anioActual - item.ultimoAnio > 2);

            if (!termino) {
                if (chkNoDisponibles.checked && noDisponible) return false;
                if (chkDescontinuados.checked && descontinuado) return false;
                return true;
            }
            const codigo = quitarTildes(item.codigo.toLowerCase());
            const nombre = quitarTildes(item.nombre.toLowerCase());
            if (!(codigo.includes(termino) || nombre.includes(termino))) return false;
            if (chkNoDisponibles.checked && noDisponible) return false;
            if (chkDescontinuados.checked && descontinuado) return false;
            return true;
        });

        const visibles = base;
        lista.innerHTML = '';

        if (!visibles.length) {
            const vacio = document.createElement('p');
            vacio.className = 'pool-vacio-mm';
            vacio.textContent = 'No se encontraron ramos para ese filtro.';
            lista.appendChild(vacio);
            return;
        }

        visibles.forEach((item) => {
            const fila = document.createElement('div');
            fila.className = 'electivo-item';

            fila.innerHTML = `<strong>${item.codigo}</strong><p>${item.nombre}</p><span class="creditos">${item.creditos} cr</span>`;

            const enMalla = codigoExisteEnMallaMultimalla(item.codigo);
            const enPool = (estado.ramosFueraMalla || []).some((ramo) => ramo.codigo === item.codigo);

            if (enMalla || enPool) {
                fila.classList.add('no-seleccionable');
            } else {
                fila.addEventListener('click', () => {
                    const agregado = agregarRamoFueraMallaDesdeCatalogo(item.codigo);
                    if (agregado) {
                        render();
                    }
                });
            }
            lista.appendChild(fila);
        });
    };

    input.addEventListener('input', render);
    chkNoDisponibles.addEventListener('change', () => {
        setFiltrosGlobales({ ocultarNoDisponibles: chkNoDisponibles.checked });
        render();
    });
    chkDescontinuados.addEventListener('change', () => {
        setFiltrosGlobales({ ocultarDescontinuados: chkDescontinuados.checked });
        render();
    });

    const onFiltrosGlobalesActualizados = (event) => {
        const filtros = event.detail || getFiltrosGlobales();
        chkNoDisponibles.checked = !!filtros.ocultarNoDisponibles;
        chkDescontinuados.checked = !!filtros.ocultarDescontinuados;
        render();
    };

    window.addEventListener(FILTROS_GLOBALES_EVENT, onFiltrosGlobalesActualizados);
    const cleanupFiltros = () => {
        window.removeEventListener(FILTROS_GLOBALES_EVENT, onFiltrosGlobalesActualizados);
    };

    const tooltipMsgNoSel = 'Ramos no seleccionables: Son ramos que ya se encuentran en la malla o no son seleccionables por otras condiciones del bloque de electivos.';
    const tooltipMsgDescontinuados = `Ramos descontinuados o validados: Son los ramos que no se han dictado desde ${new Date().getFullYear() - 2} o son cursos validados respectivamente.`;
    let timeoutNoSel = null;
    let timeoutDescontinuados = null;

    filtroNoDisponibles.addEventListener('mouseenter', () => {
        timeoutNoSel = setTimeout(() => mostrarTooltip(filtroNoDisponibles, tooltipMsgNoSel), 500);
    });
    filtroNoDisponibles.addEventListener('mouseleave', () => {
        clearTimeout(timeoutNoSel);
        ocultarTooltip();
    });

    filtroDescontinuados.addEventListener('mouseenter', () => {
        timeoutDescontinuados = setTimeout(() => mostrarTooltip(filtroDescontinuados, tooltipMsgDescontinuados), 500);
    });
    filtroDescontinuados.addEventListener('mouseleave', () => {
        clearTimeout(timeoutDescontinuados);
        ocultarTooltip();
    });

    modal.querySelector('.modal-cerrar')?.addEventListener('click', () => {
        cleanupFiltros();
        modal.remove();
    });
    modal.addEventListener('click', (event) => {
        if (event.target === modal) {
            cleanupFiltros();
            modal.remove();
        }
    });

    render();
}

function aRomano(numero) {
    const romanos = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV'];
    return romanos[numero] || String(numero);
}

function esSemestreVerano(semestre) {
    const valor = Number(semestre || 0);
    return Number.isFinite(valor) && Math.abs((valor % 1) - 0.5) < 0.001;
}

function obtenerSemestreBase(semestre) {
    const valor = Number(semestre || 1);
    return Math.max(1, Math.floor(valor));
}

function formatearSemestreEtiqueta(semestre) {
    if (esSemestreVerano(semestre)) {
        return `${obtenerSemestreBase(semestre)}-V`;
    }
    return String(Math.max(1, Number(semestre || 1)));
}

function esSemestreParRegular(semestre) {
    const base = obtenerSemestreBase(semestre);
    return !esSemestreVerano(semestre) && base % 2 === 0;
}

function tieneSemestreVeranoActivo(baseSemestre) {
    const objetivo = Number(baseSemestre || 0) + 0.5;
    return (estado.semestresVeranoActivos || []).some((sem) => Math.abs(Number(sem || 0) - objetivo) < 0.001);
}

function normalizarSemestresVeranoActivos(lista = []) {
    const unicos = new Set();
    for (const valor of lista) {
        const sem = Number(valor || 0);
        if (esSemestreVerano(sem)) {
            unicos.add(sem);
        }
    }
    return [...unicos].sort((a, b) => a - b);
}

function agregarSemestreVeranoActivo(semestreVerano) {
    const lista = [...(estado.semestresVeranoActivos || []), Number(semestreVerano || 0)];
    estado.semestresVeranoActivos = normalizarSemestresVeranoActivos(lista);
}

function quitarSemestreVeranoActivo(semestreVerano) {
    const objetivo = Number(semestreVerano || 0);
    estado.semestresVeranoActivos = normalizarSemestresVeranoActivos(
        (estado.semestresVeranoActivos || []).filter((sem) => Math.abs(Number(sem || 0) - objetivo) >= 0.001)
    );
}

function obtenerSemestreMaximoNavegable() {
    return Number.POSITIVE_INFINITY;
}

function obtenerSemestreSiguiente(semestreActual) {
    const actual = Number(semestreActual || 1);
    if (esSemestreVerano(actual)) {
        return obtenerSemestreBase(actual) + 1;
    }

    if (esSemestreParRegular(actual) && tieneSemestreVeranoActivo(actual)) {
        return actual + 0.5;
    }

    return actual + 1;
}

function obtenerSemestreAnterior(semestreActual) {
    const actual = Number(semestreActual || 1);
    if (esSemestreVerano(actual)) {
        return obtenerSemestreBase(actual);
    }

    const previo = Math.max(1, actual - 1);
    if (esSemestreParRegular(previo) && tieneSemestreVeranoActivo(previo)) {
        return previo + 0.5;
    }

    return previo;
}

function eliminarSemestreVeranoActual() {
    if (!esSemestreVerano(estado.semestreActual)) {
        return;
    }

    const copia = copiarPlanMultimalla();
    const semestreVerano = Number(estado.semestreActual || 0);
    const codigos = [...estado.seleccionados.values()]
        .filter((item) => Number(item.semestre || 0) === semestreVerano)
        .map((item) => item.codigo);

    quitarSemestreVeranoActivo(semestreVerano);

    estado.semestreActual = obtenerSemestreSiguiente(semestreVerano);
    quitarRamosDelPlanMultimalla(codigos, copia);
}

function obtenerPlantillasElectivos(configElectivos = {}) {
    const plantillas = [];
    const validacionesEspeciales = configElectivos._validaciones_especiales || {};
    const idsEsp = new Set();

    if (validacionesEspeciales?.bloque_principal) {
        idsEsp.add(validacionesEspeciales.bloque_principal);
    }

    if (validacionesEspeciales?.bloque_otras) {
        idsEsp.add(validacionesEspeciales.bloque_otras);
    }

    for (const codigoPlantilla in configElectivos) {
        if (codigoPlantilla.startsWith('_')) {
            continue;
        }

        const info = configElectivos[codigoPlantilla];
        const esEspecial = idsEsp.has(info.bloque_id);
        const nota = esEspecial && validacionesEspeciales.nota ? validacionesEspeciales.nota : '';

        plantillas.push({
            codigo: codigoPlantilla,
            nombre: info.nombre_alt || info.nombre,
            creditos: Number(info.creditos || 0),
            semestre: Number(info.semestre ?? 1),
            bloque_id: info.bloque_id || '',
            plantilla_codigo: codigoPlantilla,
            plantilla_nombre: info.nombre_alt || info.nombre,
            plantilla_creditos: Number(info.creditos || 0),
            requisitos: '',
            equivalencias: '',
            url_programa: '',
            estaciones: [],
            ultimo_anio: 0,
            es_electivo: true,
            nota
        });
    }

    return plantillas;
}

function normalizarRamos(ramos = {}, configElectivos = {}) {
    const obligatorios = Object.values(ramos).map((ramo) => ({
        codigo: ramo.codigo,
        nombre: ramo.nombre,
        creditos: Number(ramo.creditos || 0),
        semestre: Number(ramo.semestre ?? 1),
        requisitos: ramo.requisitos || '',
        equivalencias: ramo.equivalencias || '',
        url_programa: ramo.url_programa || '',
        estaciones: Array.isArray(ramo.estaciones) ? ramo.estaciones : [],
        ultimo_anio: Number(ramo.ultimo_anio || 0),
        es_electivo: false,
        nota: ''
    }));

    return [...obligatorios, ...obtenerPlantillasElectivos(configElectivos)];
}

function obtenerDetallePorLado(lado) {
    return lado === 'c1' ? estado.detalle1 : estado.detalle2;
}

function obtenerLadoOpuesto(lado) {
    return lado === 'c1' ? 'c2' : 'c1';
}

function obtenerRamoDesdeCatalogo(detalle, codigo) {
    if (!detalle?.datosCarrera?.catalogo || !codigo) {
        return null;
    }
    const info = detalle.datosCarrera.catalogo[codigo];
    if (!info) {
        return null;
    }
    return {
        codigo,
        nombre: info.nombre || codigo,
        creditos: Number(info.creditos || 0),
        requisitos: info.requisitos || '',
        equivalencias: info.equivalencias || '',
        url_programa: info.url_programa || '',
        estaciones: Array.isArray(info.estaciones) ? info.estaciones : [],
        ultimo_anio: Number(info.ultimo_anio || 0),
        nota: info.nota || ''
    };
}

function obtenerRamosValidosElectivo(detalle, bloqueId) {
    const bloque = detalle?.datosCarrera?.electivos?.[bloqueId];
    if (!bloque) {
        return [];
    }

    const salida = [];
    for (const ramoInfo of bloque.ramos_validos || []) {
        const codigo = ramoInfo?.codigo;
        if (!codigo) continue;
        const ramo = obtenerRamoDesdeCatalogo(detalle, codigo);
        if (ramo) {
            salida.push(ramo);
        }
    }
    return salida;
}

function obtenerContextoElectivosEspeciales(detalle, lado, bloqueId, plantillaCodigo) {
    const validaciones = detalle?.datosCarrera?.configElectivos?._validaciones_especiales;
    if (!validaciones || bloqueId !== validaciones.bloque_principal) {
        return null;
    }

    const bloquePrincipalId = validaciones.bloque_principal;
    const bloqueOtrasId = validaciones.bloque_otras;
    if (!bloquePrincipalId || !bloqueOtrasId) {
        return null;
    }

    const ramosEspecialidad = obtenerRamosValidosElectivo(detalle, bloquePrincipalId);
    const ramosOtras = obtenerRamosValidosElectivo(detalle, bloqueOtrasId);
    if (!ramosEspecialidad.length || !ramosOtras.length) {
        return null;
    }

    const codigosEspecialidad = new Set(ramosEspecialidad.map((ramo) => ramo.codigo));
    const codigosOtrasEspecialidades = new Set(ramosOtras.map((ramo) => ramo.codigo));

    const ramosCombinados = [];
    const codigosAgregados = new Set();
    for (const ramo of [...ramosEspecialidad, ...ramosOtras]) {
        if (codigosAgregados.has(ramo.codigo)) {
            continue;
        }
        codigosAgregados.add(ramo.codigo);
        ramosCombinados.push(ramo);
    }

    const limiteCreditosOtras = Number(validaciones.creditos_otras_max || 0);
    let creditosOtrasBase = 0;

    const seleccionadosLado = Object.values(estado.electivosSeleccionados[lado] || {}).flatMap((valor) =>
        normalizarListaElectivo(valor)
    );
    for (const seleccionado of seleccionadosLado) {
        if ((seleccionado.bloqueId || '') !== bloquePrincipalId) {
            continue;
        }
        if (codigosOtrasEspecialidades.has(seleccionado.codigo) && !codigosEspecialidad.has(seleccionado.codigo)) {
            creditosOtrasBase += Number(seleccionado.creditos || 0);
        }
    }

    const seleccionadosActuales = obtenerListaElectivoPlantilla(lado, plantillaCodigo);
    for (const seleccionadoActual of seleccionadosActuales) {
        if (
            (seleccionadoActual.bloqueId || '') === bloquePrincipalId &&
            codigosOtrasEspecialidades.has(seleccionadoActual.codigo) &&
            !codigosEspecialidad.has(seleccionadoActual.codigo)
        ) {
            creditosOtrasBase -= Number(seleccionadoActual.creditos || 0);
        }
    }

    return {
        ramos: ramosCombinados,
        codigosEspecialidad,
        codigosOtrasEspecialidades,
        limiteCreditosOtras,
        creditosOtrasBase: Math.max(0, creditosOtrasBase)
    };
}

function obtenerChipElectivo(lado, plantillaCodigo) {
    if (!plantillaCodigo) {
        return null;
    }
    return document.querySelector(`.ramo-chip[data-lado="${lado}"][data-plantilla-codigo="${plantillaCodigo}"]`);
}

function crearIndiceRamos(ramos) {
    const salida = {};
    for (const ramo of ramos) {
        salida[ramo.codigo] = {
            nombre: ramo.nombre,
            creditos: Number(ramo.creditos || 0),
            requisitos: ramo.requisitos || '',
            equivalencias: ramo.equivalencias || ''
        };
    }
    return salida;
}

function crearSlot(titulo, carrera, clave) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `slot-btn${carrera ? ' filled' : ''}`;
    button.dataset.slot = clave;

    const slotTitulo = document.createElement('span');
    slotTitulo.className = 'slot-titulo';
    slotTitulo.textContent = titulo;

    const slotValor = document.createElement('span');
    slotValor.className = 'slot-valor';
    slotValor.textContent = carrera ? carrera.nombre : 'Vacío';

    button.append(slotTitulo, slotValor);

    button.addEventListener('click', () => {
        if (!carrera) {
            return;
        }

        estado[clave] = null;
        renderSeleccion();
        pintarSeleccionCarreras();
    });

    return button;
}

function renderSeleccion() {
    slotsContainer.innerHTML = '';
    slotsContainer.append(
        crearSlot('Primera malla', estado.primera, 'primera'),
        crearSlot('Segunda malla', estado.segunda, 'segunda')
    );

    continuarBtn.disabled = !(estado.primera && estado.segunda);

    const traida = getMallaTraida();
    avisoPlanTraido.hidden = !traida;
    avisoPlanTraido.textContent = traida
        ? `Traes tu plan de ${traida.nombre}. ${estado.primera && estado.segunda ? 'Continúa para combinarlo.' : 'Elige la otra malla para combinarlo.'}`
        : '';
}

// La malla desde la que se llegó con "Pasar a Multimalla", si tiene un plan y sigue elegida
function getMallaTraida() {
    const codigo = new URLSearchParams(window.location.search).get('desde');
    const malla = [estado.primera, estado.segunda].find((m) => m && m.carr_codigo === codigo);
    return malla && leerPlanGuardado(codigo).ramosEnGenerador?.length ? malla : null;
}

// Convierte el plan de una malla al formato de la multimalla. `lado` es dónde quedó esa malla.
function convertirPlanDeMalla(plan, lado, datosMalla, datosOtra) {
    const electivos = {};
    const plantillaDe = new Map();
    for (const [bloqueId, plantillas] of Object.entries(plan.ramosElectivos || {})) {
        for (const [plantillaCodigo, ramos] of Object.entries(plantillas)) {
            electivos[plantillaCodigo] = ramos.map((ramo) => ({ ...ramo, bloqueId, plantillaCodigo }));
            ramos.forEach((ramo) => plantillaDe.set(ramo.codigo, plantillaCodigo));
        }
    }
    // Una tarjeta de electivo agregada sin elegir ramo se guarda con su propio código
    Object.keys(datosMalla.configElectivos || {}).forEach((codigo) => plantillaDe.set(codigo, codigo));

    // Lo que no era de la primera malla puede ser parte de la otra
    const enOtra = new Set(normalizarRamos(datosOtra.ramos, datosOtra.configElectivos).map((ramo) => ramo.codigo));
    const fuera = plan.ramosFueraMalla || [];
    const codigosFuera = new Set(fuera.map((ramo) => ramo.codigo));

    const ubicar = (codigo) => {
        if (plantillaDe.has(codigo)) {
            return { lado, plantillaCodigo: plantillaDe.get(codigo), esElectivo: true };
        }
        if (!codigosFuera.has(codigo)) {
            return { lado, plantillaCodigo: '', esElectivo: false };
        }
        return enOtra.has(codigo)
            ? { lado: obtenerLadoOpuesto(lado), plantillaCodigo: '', esElectivo: false }
            : { fueraMalla: true };
    };

    return {
        split: 50,
        semestreActual: plan.semestreActual || 1,
        seleccionados: plan.ramosEnGenerador.map(({ codigo, nombre, creditos, semestre }) => ({
            codigo, nombre, creditos: Number(creditos || 0), semestre, ...ubicar(codigo)
        })),
        semestresVeranoActivos: plan.semestresVeranoActivos || [],
        ramosFueraMalla: fuera.filter((ramo) => !enOtra.has(ramo.codigo)),
        electivosSeleccionados: { c1: {}, c2: {}, [lado]: electivos }
    };
}

function agregarConfigGuardada(titulo, plan) {
    const configs = getConfigsGuardadas();
    const config = {
        ...plan,
        id: String(Date.now()),
        titulo: generarTituloUnico(titulo, configs),
        actualizadoEn: new Date().toISOString()
    };
    setConfigsGuardadas([config, ...configs]);
    return config.id;
}

async function continuarAPaso2() {
    const traida = getMallaTraida();
    if (!traida || !estado.primera || !estado.segunda) {
        return irPaso2();
    }

    const { primera, segunda } = estado;
    const [datos1, datos2] = await Promise.all([primera, segunda].map((m) => cargarDatosCarrera(m.carr_codigo)));
    const esPrimera = traida === primera;
    const plan = convertirPlanDeMalla(
        leerPlanGuardado(traida.carr_codigo),
        esPrimera ? 'c1' : 'c2',
        esPrimera ? datos1 : datos2,
        esPrimera ? datos2 : datos1
    );
    const id = agregarConfigGuardada(`${primera.nombre} + ${segunda.nombre}`, {
        carrera1: primera.carr_codigo,
        carrera2: segunda.carr_codigo,
        ...plan
    });
    guardarAprobados(`multimalla:${id}`, leerAprobados(`malla:${traida.carr_codigo}`));
    return irPaso2(id);
}

function seleccionarCarrera(carrera) {
    if (estado.primera?.carr_codigo === carrera.carr_codigo) {
        estado.primera = null;
    } else if (estado.segunda?.carr_codigo === carrera.carr_codigo) {
        estado.segunda = null;
    } else if (!estado.primera) {
        estado.primera = carrera;
    } else if (!estado.segunda) {
        estado.segunda = carrera;
    } else {
        estado.segunda = carrera;
    }

    renderSeleccion();
    pintarSeleccionCarreras();
}

function pintarSeleccionCarreras() {
    const seleccionados = new Set([estado.primera?.carr_codigo, estado.segunda?.carr_codigo]);

    for (const btn of carrerasContainer.querySelectorAll('.carrera-btn')) {
        btn.classList.toggle('selected', seleccionados.has(btn.dataset.codigo));
    }
}

function renderCarreras() {
    carrerasContainer.innerHTML = '';

    for (const categoria in estado.carreras) {
        const lista = estado.carreras[categoria];
        if (!lista.length) {
            continue;
        }

        const h2 = document.createElement('h2');
        h2.textContent = categoria;

        const grid = document.createElement('div');
        grid.className = 'carreras';

        for (const carrera of lista) {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'carrera-btn';
            button.dataset.codigo = carrera.carr_codigo;
            button.textContent = carrera.nombre;
            button.addEventListener('click', () => seleccionarCarrera(carrera));
            grid.appendChild(button);
        }

        carrerasContainer.append(h2, grid);
    }

    pintarSeleccionCarreras();
}

async function irPaso2(configId = '') {
    if (!estado.primera || !estado.segunda) {
        return;
    }

    let configElegida = configId;

    if (!configElegida && getPreguntarRepetidaMultimalla()) {
        const existentes = getConfigsGuardadas().filter((config) =>
            coincideParCarreras(config, estado.primera.carr_codigo, estado.segunda.carr_codigo)
        );

        if (existentes.length) {
            const masReciente = existentes
                .slice()
                .sort((a, b) => String(b.actualizadoEn || '').localeCompare(String(a.actualizadoEn || '')))[0];

            const decision = await preguntarParRepetidoPersonalizado(masReciente);
            if (decision.noPreguntar) {
                setPreguntarRepetidaMultimalla(false);
            }

            if (decision.usarExistente) {
                configElegida = masReciente.id;
            }
        }
    }

    const params = new URLSearchParams({
        paso: '2',
        carrera1: estado.primera.carr_codigo,
        carrera2: estado.segunda.carr_codigo
    });

    if (configElegida) {
        params.set('config', configElegida);
    }

    window.location.search = params.toString();
}

function obtenerSemestres(detalle) {
    const semestres = new Set();
    detalle.ramos.forEach((r) => semestres.add(Number(r.semestre ?? 1)));
    // Las filas sin número de semestre van al final
    const orden = (semestre) => (semestre > 0 ? semestre : 1000 - semestre);
    return [...semestres].sort((a, b) => orden(a) - orden(b));
}

// Lo que no tiene un semestre conocido, y las dos filas de los minors
const FILAS_SIN_NUMERO = { 0: 'Sin semestre', '-1': 'Obligatorios', '-2': 'Electivos' };

function renderMalla(container, detalle, lado, semestres) {
    container.innerHTML = '';

    for (const semestre of semestres) {
        const row = document.createElement('div');
        row.className = 'semestre-row';

        const header = document.createElement('div');
        header.className = 'semestre-row-header';
        header.textContent = FILAS_SIN_NUMERO[semestre] || `Semestre ${aRomano(semestre)}`;
        header.dataset.semestre = String(semestre);
        header.dataset.lado = lado;
        header.title = `Seleccionar/deseleccionar ramos de ${header.textContent}`;
        header.addEventListener('click', () => toggleSeleccionSemestrePanel(lado, semestre));
        header.addEventListener('mouseenter', () => previsualizarSemestrePanel(lado, semestre));
        header.addEventListener('mouseleave', limpiarPreviewSemestrePanel);

        const ramosRow = document.createElement('div');
        ramosRow.className = 'ramos-row';

        const ramosSem = detalle.ramos.filter((r) => Number(r.semestre) === semestre);

        for (const ramo of ramosSem) {
            const chip = document.createElement('button');
            chip.type = 'button';
            chip.className = 'ramo-chip';
            chip.dataset.codigo = ramo.codigo;
            chip.dataset.lado = lado;
            chip.dataset.semestre = String(semestre);
            chip.dataset.nombre = ramo.nombre || '';
            chip.dataset.creditos = String(ramo.creditos || 0);
            chip.dataset.requisitos = ramo.requisitos || '';
            chip.dataset.equivalencias = ramo.equivalencias || '';
            chip.dataset.urlPrograma = ramo.url_programa || '';
            chip.dataset.estaciones = (ramo.estaciones || []).join(',');
            chip.dataset.nota = ramo.nota || '';
            chip.dataset.ultimoAnio = String(ramo.ultimo_anio || 0);
            chip.title = ramo.requisitos ? `Requisitos: ${ramo.requisitos}` : 'Sin requisitos';

            if (ramo.es_electivo) {
                chip.dataset.esElectivo = 'true';
                chip.dataset.bloqueId = ramo.bloque_id || '';
                chip.dataset.plantillaCodigo = ramo.plantilla_codigo || ramo.codigo;
                chip.dataset.plantillaNombre = ramo.plantilla_nombre || ramo.nombre;
                chip.dataset.plantillaCreditos = String(ramo.plantilla_creditos || ramo.creditos || 0);
                chip.dataset.ramoSeleccionado = '';
            }

            const codigo = document.createElement('div');
            codigo.className = 'codigo';
            codigo.textContent = ramo.es_electivo ? '' : ramo.codigo;

            const label = document.createElement('span');
            label.className = 'ramo-label';
            label.textContent = ramo.nombre;
            label.title = ramo.nombre;

            const meta = document.createElement('small');
            meta.textContent = `${ramo.creditos} créditos`;

            chip.append(codigo, label, meta);

            const simbolos = obtenerSimbolosRamo(ramo);
            if (simbolos.length) {
                const contenedorSimbolos = document.createElement('div');
                contenedorSimbolos.className = 'ramo-simbolos';
                for (const simbolo of simbolos) {
                    const span = document.createElement('span');
                    span.className = `ramo-simbolo ${simbolo.clase || ''}`.trim();
                    span.textContent = simbolo.texto;
                    span.title = simbolo.title;
                    contenedorSimbolos.appendChild(span);
                }
                chip.appendChild(contenedorSimbolos);
            }

            if (ramo.es_electivo) {
                const btnConfig = document.createElement('button');
                btnConfig.type = 'button';
                btnConfig.className = 'btn-config-electivo';
                btnConfig.setAttribute('aria-label', 'Configurar electivo');
                btnConfig.title = 'Configurar electivo';
                btnConfig.textContent = '⚙';
                btnConfig.addEventListener('click', (event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    abrirModalElectivoMultimalla(chip);
                });
                chip.appendChild(btnConfig);
            }


            chip.addEventListener('click', (event) => toggleSeleccionRamo(ramo, chip, event));
            // Se mira con qué se apunta y no qué pantalla hay: un notebook táctil también usa mouse.
            chip.addEventListener('pointerenter', (event) => marcarRamosRequeridos(chip, event));
            chip.addEventListener('pointerleave', limpiarRamosRequeridos);
            ramosRow.appendChild(chip);
        }

        row.append(header, ramosRow);
        container.appendChild(row);
    }
}

function obtenerAccionYChipsSemestrePanel(lado, semestre) {
    const opciones = getOpciones();
    const chips = Array.from(document.querySelectorAll(`.ramo-chip[data-lado="${lado}"][data-semestre="${semestre}"]`));
    if (!chips.length) {
        return { chips, chipsAfectados: [], accion: 'ninguna' };
    }

    const hayFaltanteSeleccionable = chips.some((chip) => {
        const codigo = chip.dataset.codigo;
        if (!codigo) return false;
        if (chip.classList.contains('bloqueado') && !opciones.permitirSeleccionarBloqueados) return false;
        return !estado.seleccionados.has(codigo);
    });

    if (hayFaltanteSeleccionable) {
        const chipsAfectados = chips.filter((chip) => {
            const codigo = chip.dataset.codigo;
            if (!codigo) return false;
            if (chip.classList.contains('bloqueado') && !opciones.permitirSeleccionarBloqueados) return false;
            return !estado.seleccionados.has(codigo);
        });
        return { chips, chipsAfectados, accion: 'seleccionar' };
    }

    const chipsAfectados = chips.filter((chip) => {
        const codigo = chip.dataset.codigo;
        if (!codigo) return false;
        const item = estado.seleccionados.get(codigo);
        return !!item && item.semestre === estado.semestreActual;
    });

    return { chips, chipsAfectados, accion: 'deseleccionar' };
}

function previsualizarSemestrePanel(lado, semestre) {
    limpiarPreviewSemestrePanel();
    const { chipsAfectados } = obtenerAccionYChipsSemestrePanel(lado, semestre);
    chipsAfectados.forEach((chip) => chip.classList.add('preview-semestre'));
}

function limpiarPreviewSemestrePanel() {
    document.querySelectorAll('.ramo-chip.preview-semestre').forEach((chip) => {
        chip.classList.remove('preview-semestre');
    });
}

function toggleSeleccionSemestrePanel(lado, semestre) {
    const { chips, accion } = obtenerAccionYChipsSemestrePanel(lado, semestre);
    if (!chips.length) {
        return;
    }

    const codigos = chips.map((chip) => chip.dataset.codigo).filter(Boolean);

    if (accion === 'seleccionar') {
        chips.forEach((chip) => {
            const opciones = getOpciones();
            const codigo = chip.dataset.codigo;
            if (!codigo) return;
            if (chip.classList.contains('bloqueado') && !opciones.permitirSeleccionarBloqueados) return;
            if (estado.seleccionados.has(codigo)) return;

            estado.seleccionados.set(codigo, {
                codigo,
                nombre: chip.dataset.nombre || codigo,
                creditos: Number(chip.dataset.creditos || 0),
                semestre: estado.semestreActual,
                lado: chip.dataset.lado || '',
                plantillaCodigo: chip.dataset.plantillaCodigo || '',
                esElectivo: chip.dataset.esElectivo === 'true'
            });
        });
    } else if (accion === 'deseleccionar') {
        quitarRamosDelPlanMultimalla(codigos.filter((codigo) =>
            estado.seleccionados.get(codigo)?.semestre === estado.semestreActual
        ));
        return;
    }

    renderEstadoSeleccion();
    tryAutoGuardarMultimalla();
}

function obtenerSimbolosRamo(ramo) {
    const simbolos = [];
    const requisitos = ramo.requisitos || '';
    const tieneAUTOR = requisitos.includes('AUTOR');
    const matchCreditos = requisitos.match(/CR(\d+)/);
    const creditosReq = matchCreditos ? Number(matchCreditos[1]) : 0;

    if (tieneAUTOR || creditosReq > 0) {
        const tooltipTexto = [];
        if (tieneAUTOR) tooltipTexto.push('Tiene requisito de AUTOR');
        if (creditosReq > 0) tooltipTexto.push(`Requiere ${creditosReq} créditos`);
        simbolos.push({
            texto: '⭐',
            clase: 'ramo-simbolo-especial',
            title: tooltipTexto.join(' | ')
        });
    }

    const estaciones = (ramo.estaciones || []).map((e) => e.trim());
    const tieneOtonio = estaciones.includes('Otoño');
    const tienePrimavera = estaciones.includes('Primavera');
    const tieneVerano = estaciones.includes('Verano');

    if (tieneOtonio && !tienePrimavera) {
        simbolos.push({ texto: 'O', clase: 'ramo-simbolo-estacion ramo-simbolo-otonio', title: 'Solo se dicta en Otoño' });
    } else if (tienePrimavera && !tieneOtonio) {
        simbolos.push({ texto: 'P', clase: 'ramo-simbolo-estacion ramo-simbolo-primavera', title: 'Solo se dicta en Primavera' });
    }

    if (tieneVerano) {
        simbolos.push({ texto: 'V', clase: 'ramo-simbolo-estacion ramo-simbolo-verano', title: 'Se dicta en Verano' });
    }

    return simbolos;
}

function calcularEstadoAlumno(
    previos = [...estado.seleccionados.values()].filter((item) => item.semestre < estado.semestreActual)
) {
    const aprobadosBase = previos.map((item) => item.codigo);
    const creditos = previos.reduce((total, item) => total + Number(item.creditos || 0), 0);

    const expandidos1 = expandirRamosAprobadosConPlantillasEspeciales(
        aprobadosBase,
        {},
        estado.detalle1?.datosCarrera
    );

    const expandidos2 = expandirRamosAprobadosConPlantillasEspeciales(
        aprobadosBase,
        {},
        estado.detalle2?.datosCarrera
    );

    const aprobados = Array.from(new Set([...expandidos1, ...expandidos2]));

    return { aprobados, creditos };
}

function parsearRequisitosConEquivalencias(textoRequisitos) {
    if (!textoRequisitos || !textoRequisitos.trim()) {
        return [];
    }

    const texto = textoRequisitos.replace(/[()]/g, '');
    const elementos = texto.split(/[,/]/).map((e) => e.trim()).filter(Boolean);
    const codigos = elementos.filter((elem) => elem !== 'AUTOR' && !elem.startsWith('CR'));
    const opciones = getOpciones();

    return codigos.map((codigo) => {
        const equivalentes = opciones.considerarEquivalentesAprobados ? (estado.catalogoEquivalentes?.[codigo] || []) : [];
        const grupo = [codigo, ...equivalentes];
        return Array.from(new Set(grupo)).filter(Boolean);
    });
}

function extraerCodigosRequisito(textoRequisitos) {
    if (!textoRequisitos || !textoRequisitos.trim()) {
        return [];
    }

    const texto = textoRequisitos.replace(/[()]/g, '');
    const elementos = texto.split(/[,/]/).map((e) => e.trim()).filter(Boolean);
    return elementos.filter((elem) => elem !== 'AUTOR' && !elem.startsWith('CR'));
}

function obtenerRamosQueAbre(codigoRamo) {
    if (!codigoRamo) {
        return new Set();
    }

    const codigosAbiertos = new Set();
    document.querySelectorAll('.ramo-chip, .pool-item-mm').forEach((itemEl) => {
        const codigoObjetivo = itemEl.dataset.codigo;
        if (!codigoObjetivo || codigoObjetivo === codigoRamo) {
            return;
        }

        const codigosReq = extraerCodigosRequisito(itemEl.dataset.requisitos || '');
        if (codigosReq.includes(codigoRamo)) {
            codigosAbiertos.add(codigoObjetivo);
        }
    });

    return codigosAbiertos;
}

function marcarCodigosEnMallaYPool(codigos, clase) {
    for (const codigo of codigos) {
        document.querySelectorAll(`.ramo-chip[data-codigo="${codigo}"], .pool-item-mm[data-codigo="${codigo}"]`).forEach((el) => {
            el.classList.add(clase);
        });
    }
}

function marcarRamosRequeridosDesdeInfo(codigoBase, requisitosTexto = '') {
    const grupos = parsearRequisitosConEquivalencias(requisitosTexto);
    if (grupos.length) {
        const codigosParaMarcar = new Set();

        for (const grupo of grupos) {
            for (const codigo of grupo) {
                codigosParaMarcar.add(codigo);

                const plantillas1 = encontrarPlantillasConRamo(codigo, {}, estado.detalle1?.datosCarrera);
                const plantillas2 = encontrarPlantillasConRamo(codigo, {}, estado.detalle2?.datosCarrera);

                plantillas1.forEach((cod) => codigosParaMarcar.add(cod));
                plantillas2.forEach((cod) => codigosParaMarcar.add(cod));
            }
        }

        marcarCodigosEnMallaYPool(codigosParaMarcar, 'requerido');
    }

    const opciones = getOpciones();
    if (opciones.mostrarRamosQueAbre) {
        const codigosQueAbre = obtenerRamosQueAbre(codigoBase);
        marcarCodigosEnMallaYPool(codigosQueAbre, 'abre');
    }
    dibujarFlechas(codigoBase);
}

function marcarRamosRequeridos(chip, event) {
    if (event.pointerType === 'touch') {
        return;
    }

    marcarRamosRequeridosDesdeInfo(chip.dataset.codigo, chip.dataset.requisitos || '');
}

function limpiarRamosRequeridos(event) {
    if (event.pointerType === 'touch') {
        return;
    }

    limpiarRamosRequeridosVisual();
}

function actualizarVisualChipElectivo(chip, codigo, nombre, creditos, requisitos, equivalencias, urlPrograma, estaciones, ultimoAnio, nota, esPlantilla) {
    chip.dataset.codigo = codigo;
    chip.dataset.nombre = nombre;
    chip.dataset.creditos = String(creditos);
    chip.dataset.requisitos = requisitos || '';
    chip.dataset.equivalencias = equivalencias || '';
    chip.dataset.urlPrograma = urlPrograma || '';
    chip.dataset.estaciones = (estaciones || []).join(',');
    chip.dataset.ultimoAnio = String(ultimoAnio || 0);
    chip.dataset.nota = nota || '';

    const codigoEl = chip.querySelector('.codigo');
    const nombreEl = chip.querySelector('.ramo-label');
    const creditosEl = chip.querySelector('small');

    if (codigoEl) {
        codigoEl.textContent = esPlantilla ? '' : codigo;
        codigoEl.title = esPlantilla ? '' : codigo;
    }
    if (nombreEl) {
        nombreEl.textContent = nombre;
        nombreEl.title = nombre;
    }
    if (creditosEl) {
        creditosEl.textContent = `${creditos} créditos`;
        creditosEl.title = `${creditos} créditos`;
    }

    chip.title = requisitos ? `Requisitos: ${requisitos}` : 'Sin requisitos';

    actualizarSimbolosChip(chip, {
        requisitos: requisitos || '',
        estaciones: Array.isArray(estaciones) ? estaciones : []
    });
}

function actualizarSimbolosChip(chip, ramo = {}) {
    const simbolosPrevios = chip.querySelector('.ramo-simbolos');
    if (simbolosPrevios) {
        simbolosPrevios.remove();
    }

    const simbolos = obtenerSimbolosRamo({
        requisitos: ramo.requisitos || '',
        estaciones: Array.isArray(ramo.estaciones) ? ramo.estaciones : []
    });

    if (!simbolos.length) {
        return;
    }

    const contenedorSimbolos = document.createElement('div');
    contenedorSimbolos.className = 'ramo-simbolos';

    for (const simbolo of simbolos) {
        const span = document.createElement('span');
        span.className = `ramo-simbolo ${simbolo.clase || ''}`.trim();
        span.textContent = simbolo.texto;
        span.title = simbolo.title;
        contenedorSimbolos.appendChild(span);
    }

    const btnConfig = chip.querySelector('.btn-config-electivo');
    if (btnConfig) {
        chip.insertBefore(contenedorSimbolos, btnConfig);
    } else {
        chip.appendChild(contenedorSimbolos);
    }
}

function obtenerSeleccionesElectivoEnGenerador(lado, plantillaCodigo) {
    return [...estado.seleccionados.values()].filter((item) => {
        if (!item || !item.esElectivo) {
            return false;
        }
        return (item.lado || '') === lado && (item.plantillaCodigo || '') === plantillaCodigo;
    });
}

function limpiarChipsExtraElectivo(lado, plantillaCodigo) {
    document.querySelectorAll(`.ramo-chip.ramo-chip-extra[data-lado="${lado}"][data-plantilla-codigo="${plantillaCodigo}"]`).forEach((chipExtra) => {
        chipExtra.remove();
    });
}

function crearChipElectivoExtra({ chipBase, lado, bloqueId, plantillaCodigo, plantillaNombre, plantillaCreditos, ramo }) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'ramo-chip ramo-chip-extra';
    chip.dataset.codigo = ramo.codigo;
    chip.dataset.lado = lado;
    chip.dataset.semestre = chipBase.dataset.semestre || '1';
    chip.dataset.nombre = ramo.nombre || ramo.codigo;
    chip.dataset.creditos = String(Number(ramo.creditos || 0));
    chip.dataset.requisitos = ramo.requisitos || '';
    chip.dataset.equivalencias = ramo.equivalencias || '';
    chip.dataset.urlPrograma = ramo.url_programa || '';
    chip.dataset.estaciones = (ramo.estaciones || []).join(',');
    chip.dataset.nota = ramo.nota || '';
    chip.dataset.ultimoAnio = String(Number(ramo.ultimo_anio || 0));
    chip.dataset.esElectivo = 'true';
    chip.dataset.bloqueId = bloqueId;
    chip.dataset.plantillaCodigo = plantillaCodigo;
    chip.dataset.plantillaNombre = plantillaNombre;
    chip.dataset.plantillaCreditos = String(Number(plantillaCreditos || 0));
    chip.dataset.ramoSeleccionado = ramo.codigo;

    const codigo = document.createElement('div');
    codigo.className = 'codigo';
    codigo.textContent = ramo.codigo;

    const label = document.createElement('span');
    label.className = 'ramo-label';
    label.textContent = ramo.nombre || ramo.codigo;
    label.title = ramo.nombre || ramo.codigo;

    const meta = document.createElement('small');
    meta.textContent = `${Number(ramo.creditos || 0)} créditos`;

    chip.append(codigo, label, meta);
    actualizarSimbolosChip(chip, {
        requisitos: ramo.requisitos || '',
        estaciones: Array.isArray(ramo.estaciones) ? ramo.estaciones : []
    });

    const btnConfig = document.createElement('button');
    btnConfig.type = 'button';
    btnConfig.className = 'btn-config-electivo';
    btnConfig.setAttribute('aria-label', 'Configurar electivo');
    btnConfig.title = 'Configurar electivo';
    btnConfig.textContent = '⚙';
    btnConfig.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        abrirModalElectivoMultimalla(chip);
    });
    chip.appendChild(btnConfig);


    chip.addEventListener('click', (event) => toggleSeleccionRamo(ramo, chip, event));
    // Se mira con qué se apunta y no qué pantalla hay: un notebook táctil también usa mouse.
    chip.addEventListener('pointerenter', (event) => marcarRamosRequeridos(chip, event));
    chip.addEventListener('pointerleave', limpiarRamosRequeridos);

    return chip;
}

function renderizarChipsExtraElectivo(lado, plantillaCodigo) {
    const chipBase = document.querySelector(`.ramo-chip[data-lado="${lado}"][data-plantilla-codigo="${plantillaCodigo}"]:not(.ramo-chip-extra)`);
    if (!chipBase) {
        return;
    }

    limpiarChipsExtraElectivo(lado, plantillaCodigo);

    const lista = obtenerListaElectivoPlantilla(lado, plantillaCodigo);
    if (lista.length <= 1) {
        return;
    }

    const ramosRow = chipBase.closest('.ramos-row');
    if (!ramosRow) {
        return;
    }

    const bloqueId = chipBase.dataset.bloqueId || '';
    const plantillaNombre = chipBase.dataset.plantillaNombre || chipBase.dataset.nombre || plantillaCodigo;
    const plantillaCreditos = Number(chipBase.dataset.plantillaCreditos || chipBase.dataset.creditos || 0);

    for (const ramo of lista.slice(1)) {
        const chipExtra = crearChipElectivoExtra({
            chipBase,
            lado,
            bloqueId,
            plantillaCodigo,
            plantillaNombre,
            plantillaCreditos,
            ramo
        });
        ramosRow.appendChild(chipExtra);
    }
}

// Si la plantilla o alguno de sus electivos estaba en el generador, los ramos que quedan elegidos
// ocupan ese mismo semestre. Sin ninguno elegido, vuelve la plantilla.
function sincronizarGeneradorElectivoConLista(lado, plantillaCodigo, listaNueva, copia) {
    const antes = [...estado.seleccionados.values()];
    const enGenerador = obtenerSeleccionesElectivoEnGenerador(lado, plantillaCodigo);
    if (enGenerador.length) {
        const { semestre } = enGenerador[0];
        const chip = obtenerChipElectivo(lado, plantillaCodigo);
        const objetivo = listaNueva.length ? listaNueva : [{
            codigo: plantillaCodigo,
            nombre: chip?.dataset.plantillaNombre || plantillaCodigo,
            creditos: chip?.dataset.plantillaCreditos
        }];
        const codigosObjetivo = new Set(objetivo.map((ramo) => ramo.codigo));
        const codigosPrevios = new Set(obtenerListaElectivoPlantilla(lado, plantillaCodigo).map((ramo) => ramo.codigo));

        enGenerador
            .filter((item) => !codigosObjetivo.has(item.codigo))
            .forEach((item) => estado.seleccionados.delete(item.codigo));

        objetivo
            .filter((ramo) => !codigosPrevios.has(ramo.codigo) && !estado.seleccionados.has(ramo.codigo))
            .forEach((ramo) => {
                estado.seleccionados.set(ramo.codigo, {
                    codigo: ramo.codigo,
                    nombre: ramo.nombre || ramo.codigo,
                    creditos: Number(ramo.creditos || 0),
                    semestre,
                    lado,
                    plantillaCodigo,
                    esElectivo: true
                });
            });
        quitarDependientesMultimalla(antes, copia);
    }

    // Un ramo que venía de "Ramos no usados" y ya estaba en el plan pasa a ser electivo de esta plantilla
    for (const { codigo } of listaNueva) {
        const item = estado.seleccionados.get(codigo);
        if (item?.fueraMalla) {
            const { fueraMalla, ...resto } = item;
            estado.seleccionados.set(codigo, { ...resto, lado, plantillaCodigo, esElectivo: true });
        }
    }
}

function ramoYaExisteEnPlan(lado, codigo, plantillaActual) {
    const codigosNoElectivos = Array.from(document.querySelectorAll(`.ramo-chip[data-lado="${lado}"]`))
        .filter((chip) => chip.dataset.esElectivo !== 'true')
        .map((chip) => chip.dataset.codigo)
        .filter(Boolean);

    if (codigosNoElectivos.includes(codigo)) {
        return true;
    }

    for (const [plantilla, valor] of Object.entries(estado.electivosSeleccionados[lado] || {})) {
        if (plantilla === plantillaActual) {
            continue;
        }
        const lista = normalizarListaElectivo(valor, '', plantilla);
        if (lista.some((ramo) => ramo.codigo === codigo)) {
            return true;
        }
    }

    return false;
}

function obtenerCodigosElectivosLado(lado, bloqueId = '') {
    const detalle = obtenerDetallePorLado(lado);
    if (!detalle?.datosCarrera?.electivos) {
        return new Set();
    }
    const codigos = new Set();
    for (const [idBloque, infoBloque] of Object.entries(detalle.datosCarrera.electivos)) {
        if (bloqueId && idBloque !== bloqueId) {
            continue;
        }
        for (const ramoInfo of infoBloque?.ramos_validos || []) {
            if (ramoInfo?.codigo) {
                codigos.add(ramoInfo.codigo);
            }
        }
    }
    return codigos;
}

function obtenerBloquesElectivosLado(lado) {
    const detalle = obtenerDetallePorLado(lado);
    if (!detalle?.datosCarrera?.electivos) {
        return [];
    }

    return Object.entries(detalle.datosCarrera.electivos).map(([id, bloque]) => ({
        id,
        nombre: bloque?.nombre || `Bloque ${id.slice(0, 8)}`
    }));
}

function obtenerCodigosComunesConOtraCarrera(lado, codigosLocales, bloqueIdOtraCarrera = '') {
    const codigosOtroLado = obtenerCodigosElectivosLado(obtenerLadoOpuesto(lado), bloqueIdOtraCarrera);
    return new Set(codigosLocales.filter((codigo) => codigosOtroLado.has(codigo)));
}

function calcularCreditosListaElectivo(lista = []) {
    return lista.reduce((acc, item) => acc + Number(item?.creditos || 0), 0);
}

function aplicarSeleccionElectivoEnChip(chip, ramo, opciones = {}) {
    const copia = opciones.copia || copiarPlanMultimalla();
    const lado = chip.dataset.lado;
    const plantillaCodigo = chip.dataset.plantillaCodigo || chip.dataset.codigo;
    const bloqueId = chip.dataset.bloqueId || '';
    const capacidadPlantilla = Number(chip.dataset.plantillaCreditos || chip.dataset.creditos || 0);
    const listaActual = obtenerListaElectivoPlantilla(lado, plantillaCodigo);
    const yaSeleccionado = listaActual.some((item) => item.codigo === ramo.codigo);

    let listaNueva = [];
    if (yaSeleccionado) {
        listaNueva = listaActual.filter((item) => item.codigo !== ramo.codigo);
    } else {
        if (ramoYaExisteEnPlan(lado, ramo.codigo, plantillaCodigo)) {
            return;
        }

        consumirRamoFueraMallaPorElectivo(ramo.codigo);

        const ramoNormalizado = {
            ...ramo,
            bloqueId,
            plantillaCodigo,
            nombre: ramo.nombre || ramo.codigo,
            creditos: Number(ramo.creditos || 0)
        };
        const creditosActuales = calcularCreditosListaElectivo(listaActual);
        if (capacidadPlantilla > 0 && creditosActuales >= capacidadPlantilla && Number(ramoNormalizado.creditos || 0) >= capacidadPlantilla) {
            // Si la plantilla ya cumple el minimo y el nuevo ramo tambien lo cumple,
            // permitir reemplazo directo sin forzar deseleccion manual.
            listaNueva = [ramoNormalizado];
        } else {
        const provisional = [...listaActual, ramoNormalizado];
        const creditosTotales = provisional.reduce((acc, item) => acc + Number(item.creditos || 0), 0);

        if (capacidadPlantilla > 0 && creditosTotales >= capacidadPlantilla) {
            const ordenadas = [...provisional].sort((a, b) => Number(b.creditos || 0) - Number(a.creditos || 0));
            let acumulado = 0;
            const candidatas = [];
            for (const item of ordenadas) {
                const creditosItem = Number(item.creditos || 0);
                if (acumulado + creditosItem > capacidadPlantilla) {
                    continue;
                }
                candidatas.push(item.codigo);
                acumulado += creditosItem;
            }

            const setCandidatas = new Set(candidatas);
            listaNueva = listaActual.filter((item) => setCandidatas.has(item.codigo));
            if (setCandidatas.has(ramoNormalizado.codigo) && !listaNueva.some((item) => item.codigo === ramoNormalizado.codigo)) {
                listaNueva.push(ramoNormalizado);
            }
        } else {
            listaNueva = provisional;
        }
        }
    }

    // Primero el generador: necesita saber qué estaba elegido antes
    sincronizarGeneradorElectivoConLista(lado, plantillaCodigo, listaNueva, copia);
    setListaElectivoPlantilla(lado, plantillaCodigo, listaNueva);

    if (listaNueva.length) {
        const principal = listaNueva[0];
        actualizarVisualChipElectivo(
            chip,
            principal.codigo,
            principal.nombre || principal.codigo,
            Number(principal.creditos || 0),
            principal.requisitos || '',
            principal.equivalencias || '',
            principal.url_programa || '',
            principal.estaciones || [],
            principal.ultimo_anio || 0,
            principal.nota || '',
            false
        );
        chip.dataset.ramoSeleccionado = principal.codigo;
    } else {
        restaurarPlantillaElectivoEnChip(chip, { evitarRender: true, evitarAutoGuardado: true, copia });
    }

    renderizarChipsExtraElectivo(lado, plantillaCodigo);

    if (opciones.sincronizar !== false) {
        sincronizarElectivoConOtraCarrera(lado, ramo, bloqueId, opciones.bloqueDestino || '', copia);
    }

    renderEstadoSeleccion();
    if (!estado.sincronizandoElectivo) {
        tryAutoGuardarMultimalla();
    }
}

function restaurarPlantillaElectivoEnChip(chip, opciones = {}) {
    const copia = opciones.copia || copiarPlanMultimalla();
    const { evitarRender = false, evitarAutoGuardado = false } = opciones;
    const lado = chip.dataset.lado;
    const plantillaCodigo = chip.dataset.plantillaCodigo || chip.dataset.codigo;
    const plantillaNombre = chip.dataset.plantillaNombre || chip.dataset.nombre || plantillaCodigo;
    const plantillaCreditos = Number(chip.dataset.plantillaCreditos || chip.dataset.creditos || 0);

    sincronizarGeneradorElectivoConLista(lado, plantillaCodigo, [], copia);

    actualizarVisualChipElectivo(
        chip,
        plantillaCodigo,
        plantillaNombre,
        plantillaCreditos,
        '',
        '',
        '',
        [],
        0,
        chip.dataset.nota || '',
        true
    );

    chip.dataset.ramoSeleccionado = '';
    setListaElectivoPlantilla(lado, plantillaCodigo, []);
    limpiarChipsExtraElectivo(lado, plantillaCodigo);

    if (!evitarRender) {
        renderEstadoSeleccion();
    }
    if (!evitarAutoGuardado) {
        tryAutoGuardarMultimalla();
    }
}

function sincronizarElectivoConOtraCarrera(ladoOrigen, ramo, bloquePreferido = '', bloqueDestinoPreferido = '', copia) {
    if (estado.sincronizandoElectivo) {
        return;
    }

    const ladoDestino = obtenerLadoOpuesto(ladoOrigen);
    const detalleDestino = obtenerDetallePorLado(ladoDestino);
    if (!detalleDestino) {
        return;
    }

    const chipsDestino = Array.from(document.querySelectorAll(`.ramo-chip[data-lado="${ladoDestino}"][data-es-electivo="true"]`));

    const yaSeleccionadoEnDestino = chipsDestino.some((chip) => chip.dataset.ramoSeleccionado === ramo.codigo);
    if (yaSeleccionadoEnDestino) {
        return;
    }

    const candidatos = chipsDestino.filter((chip) => {
        const bloqueId = chip.dataset.bloqueId || '';
        const ramosValidos = obtenerRamosValidosElectivo(detalleDestino, bloqueId);
        return ramosValidos.some((r) => r.codigo === ramo.codigo);
    });

    if (!candidatos.length) {
        return;
    }

    const bloqueObjetivo = bloqueDestinoPreferido || bloquePreferido || '';
    const candidatosDelBloque = bloqueObjetivo
        ? candidatos.filter((chip) => (chip.dataset.bloqueId || '') === bloqueObjetivo)
        : candidatos;

    if (!candidatosDelBloque.length) {
        return;
    }

    const candidato = candidatosDelBloque.find((chip) => !chip.dataset.ramoSeleccionado);
    if (!candidato) {
        return;
    }

    const ramoDestino = obtenerRamoDesdeCatalogo(detalleDestino, ramo.codigo);
    if (!ramoDestino) {
        return;
    }

    estado.sincronizandoElectivo = true;
    try {
        aplicarSeleccionElectivoEnChip(candidato, ramoDestino, { sincronizar: false, copia });
    } finally {
        estado.sincronizandoElectivo = false;
    }
}

function abrirModalElectivoMultimalla(chip) {
    const lado = chip.dataset.lado;
    const detalle = obtenerDetallePorLado(lado);
    if (!detalle) {
        return;
    }

    const plantillaCodigo = chip.dataset.plantillaCodigo || chip.dataset.codigo;
    const plantillaNombre = chip.dataset.plantillaNombre || chip.dataset.nombre || plantillaCodigo;
    const plantillaCreditos = Number(chip.dataset.plantillaCreditos || chip.dataset.creditos || 0);
    const bloqueId = chip.dataset.bloqueId || '';
    const ladoOpuesto = obtenerLadoOpuesto(lado);

    const anterior = document.querySelector('.modal-electivos-overlay-mm');
    if (anterior) {
        anterior.remove();
    }

    const modal = document.createElement('div');
    modal.className = 'modal-overlay modal-electivos-overlay-mm';
    modal.innerHTML = `
        <div class="modal-contenido modal-electivos-contenido-mm">
            <div class="modal-header">
                <h3>${plantillaNombre}</h3>
                <span class="modal-creditos">${plantillaCreditos} créditos</span>
                <button class="modal-cerrar" aria-label="Cerrar">✕</button>
            </div>
            <input type="text" class="electivos-busca" placeholder="Busca por código o nombre...">
            <button type="button" class="filtros-toggle-btn-mm" aria-expanded="false">⚙ Filtros</button>
            <div class="electivos-filtros-mm">
                <label><input type="checkbox" id="chk-no-sel-mm"> Ocultar ramos no disponibles</label>
                <label><input type="checkbox" id="chk-descontinuados-mm"> Ocultar ramos descontinuados</label>
                <label><input type="checkbox" id="chk-intersect-mm"> Buscar ramos que sirvan en ambas mallas</label>
                <div class="electivos-opciones-intersect-mm">
                    <label><input type="checkbox" id="chk-comunes-mm"> Solo ramos que coinciden en la lista elegida</label>
                    <label><input type="checkbox" id="chk-auto-sync-mm"> Ponerlo también en la otra malla</label>
                    <label class="electivos-select-label-mm" for="sel-bloque-coincide-mm">Electivo de la otra malla con el que se compara</label>
                    <select id="sel-bloque-coincide-mm" class="electivos-select-mm"></select>
                </div>
            </div>
            <div class="electivos-lista"></div>
        </div>
    `;
    document.body.appendChild(modal);
    agregarBotonGuia(modal, GUIAS.electivosMultimalla);

    const lista = modal.querySelector('.electivos-lista');
    const inputBusca = modal.querySelector('.electivos-busca');
    const chkNoSel = modal.querySelector('#chk-no-sel-mm');
    const chkDescontinuados = modal.querySelector('#chk-descontinuados-mm');
    const chkIntersect = modal.querySelector('#chk-intersect-mm');
    const chkComunes = modal.querySelector('#chk-comunes-mm');
    const chkAutoSync = modal.querySelector('#chk-auto-sync-mm');
    const selectBloque = modal.querySelector('#sel-bloque-coincide-mm');
    const btnToggleFiltros = modal.querySelector('.filtros-toggle-btn-mm');
    const contenedorFiltros = modal.querySelector('.electivos-filtros-mm');
    const contenedorIntersect = modal.querySelector('.electivos-opciones-intersect-mm');

    const contextoEspecial = obtenerContextoElectivosEspeciales(detalle, lado, bloqueId, plantillaCodigo);
    const ramosBase = contextoEspecial?.ramos || obtenerRamosValidosElectivo(detalle, bloqueId);
    const bloquesOpuestos = obtenerBloquesElectivosLado(ladoOpuesto);
    const valorInicialBloque =
        bloquesOpuestos.find((b) => b.id === bloqueId)?.id ||
        bloquesOpuestos[0]?.id ||
        '';

    selectBloque.innerHTML = '';
    if (!bloquesOpuestos.length) {
        selectBloque.disabled = true;
        const opt = document.createElement('option');
        opt.value = '';
        opt.textContent = 'La otra malla no tiene electivos';
        selectBloque.appendChild(opt);
    } else {
        bloquesOpuestos.forEach((bloque) => {
            const opt = document.createElement('option');
            opt.value = bloque.id;
            opt.textContent = bloque.nombre;
            selectBloque.appendChild(opt);
        });
        selectBloque.value = valorInicialBloque;
    }

    chkIntersect.checked = getIntersectElectivos();
    chkAutoSync.checked = getAutoSyncElectivos();
    const filtrosGlobales = getFiltrosGlobales();
    chkNoSel.checked = !!filtrosGlobales.ocultarNoDisponibles;
    chkDescontinuados.checked = !!filtrosGlobales.ocultarDescontinuados;

    const actualizarEstadoInterseccion = () => {
        const activo = chkIntersect.checked;
        contenedorIntersect.classList.toggle('deshabilitado', !activo);
        chkComunes.disabled = !activo;
        chkAutoSync.disabled = !activo;
        selectBloque.disabled = !activo || !bloquesOpuestos.length;
        if (!activo) {
            chkComunes.checked = false;
        }
    };
    actualizarEstadoInterseccion();

    const setFiltrosVisibles = (visible) => {
        if (!contenedorFiltros || !btnToggleFiltros) {
            return;
        }
        contenedorFiltros.classList.toggle('is-collapsed', !visible);
        btnToggleFiltros.setAttribute('aria-expanded', visible ? 'true' : 'false');
        btnToggleFiltros.classList.toggle('activo', visible);
    };

    setFiltrosVisibles(false);
    btnToggleFiltros?.addEventListener('click', () => {
        const visible = contenedorFiltros?.classList.contains('is-collapsed');
        setFiltrosVisibles(!!visible);
    });

    const anioActual = new Date().getFullYear();
    const codigosPoolFueraMalla = new Set((estado.ramosFueraMalla || []).map((ramo) => ramo.codigo));

    const renderLista = () => {
        lista.innerHTML = '';

        const seleccionadosActuales = obtenerListaElectivoPlantilla(lado, plantillaCodigo);
        const setSeleccionados = new Set(seleccionadosActuales.map((item) => item.codigo));
        const contextoEspecialActual = obtenerContextoElectivosEspeciales(detalle, lado, bloqueId, plantillaCodigo);
        const ramosOrdenados = [...ramosBase].sort((a, b) => {
            const aPool = codigosPoolFueraMalla.has(a.codigo);
            const bPool = codigosPoolFueraMalla.has(b.codigo);
            if (aPool && !bPool) return -1;
            if (!aPool && bPool) return 1;

            return String(a.codigo || '').localeCompare(String(b.codigo || ''));
        });

        const calcularBloqueosRamo = (codigo, creditos) => {
            if (setSeleccionados.has(codigo)) {
                return {
                    noSeleccionable: false,
                    bloqueadoPorCapacidad: false
                };
            }

            const creditosActuales = calcularCreditosListaElectivo(seleccionadosActuales);
            const bloqueadoPorCapacidad =
                plantillaCreditos > 0 &&
                creditosActuales >= plantillaCreditos &&
                Number(creditos || 0) < plantillaCreditos;

            const bloqueadoPorLimiteOtras = !!contextoEspecialActual &&
                contextoEspecialActual.codigosOtrasEspecialidades.has(codigo) &&
                !contextoEspecialActual.codigosEspecialidad.has(codigo) &&
                (contextoEspecialActual.creditosOtrasBase + Number(creditos || 0) > contextoEspecialActual.limiteCreditosOtras);

            return {
                noSeleccionable: ramoYaExisteEnPlan(lado, codigo, plantillaCodigo) || bloqueadoPorLimiteOtras,
                bloqueadoPorCapacidad
            };
        };

        const sinSeleccion = document.createElement('div');
        sinSeleccion.className = 'electivo-item sin-seleccion';
        sinSeleccion.innerHTML = '<strong>Sin selección</strong><p>Dejar el espacio vacío</p>';
        sinSeleccion.addEventListener('click', () => {
            restaurarPlantillaElectivoEnChip(chip);
            modal.remove();
        });
        lista.appendChild(sinSeleccion);

        const termino = quitarTildes((inputBusca.value || '').trim().toLowerCase());
        const interseccionActiva = chkIntersect.checked;
        const bloqueInterseccion = interseccionActiva ? (selectBloque.value || '') : '';
        const codigosComunes = interseccionActiva
            ? obtenerCodigosComunesConOtraCarrera(lado, ramosOrdenados.map((r) => r.codigo), bloqueInterseccion)
            : new Set();
        const filtrados = ramosOrdenados.filter((ramo) => {
            const codigo = ramo.codigo || '';
            const nombre = ramo.nombre || '';
            const ultimoAnio = Number(ramo.ultimo_anio || 0);
            const descontinuado = !ultimoAnio || (anioActual - ultimoAnio > 2);
            const { noSeleccionable, bloqueadoPorCapacidad } = calcularBloqueosRamo(codigo, ramo.creditos);
            const esComun = codigosComunes.has(codigo);

            if (
                termino &&
                !quitarTildes(codigo.toLowerCase()).includes(termino) &&
                !quitarTildes(nombre.toLowerCase()).includes(termino)
            ) {
                return false;
            }
            if (chkDescontinuados.checked && descontinuado) {
                return false;
            }
            if (chkNoSel.checked && (noSeleccionable || bloqueadoPorCapacidad)) {
                return false;
            }
            if (interseccionActiva && chkComunes.checked && !esComun) {
                return false;
            }
            return true;
        });

        filtrados.forEach((ramo) => {
            const item = document.createElement('div');
            item.className = 'electivo-item';

            const codigo = ramo.codigo || '';
            const nombre = ramo.nombre || '';
            const creditos = Number(ramo.creditos || 0);
            const seleccionadoGlobal = estado.seleccionados.get(codigo);
            const { noSeleccionable, bloqueadoPorCapacidad } = calcularBloqueosRamo(codigo, creditos);
            const esComun = codigosComunes.has(codigo);

            if (noSeleccionable) {
                item.classList.add('no-seleccionable');
            }
            if (bloqueadoPorCapacidad) {
                item.classList.add('bloqueado-capacidad');
            }
            if (setSeleccionados.has(codigo) || !!seleccionadoGlobal?.fueraMalla) {
                item.classList.add('seleccionado');
            }

            const badgeComun = (interseccionActiva && esComun) ? '<span class="electivo-badge-mm">Coincide</span>' : '';
            const badgePool = codigosPoolFueraMalla.has(codigo) ? '<span class="electivo-badge-mm">En pool</span>' : '';
            item.innerHTML = `
                <strong>${codigo}</strong>
                <p>${nombre}</p>
                <span class="creditos">${creditos} cr</span>
                ${badgeComun}
                ${badgePool}
            `;

            item.addEventListener('click', () => {
                if (noSeleccionable || bloqueadoPorCapacidad) {
                    return;
                }
                aplicarSeleccionElectivoEnChip(chip, ramo, {
                    sincronizar: interseccionActiva && chkAutoSync.checked,
                    bloqueDestino: interseccionActiva ? (selectBloque.value || '') : ''
                });

                const creditosActuales = calcularCreditosListaElectivo(obtenerListaElectivoPlantilla(lado, plantillaCodigo));
                if (plantillaCreditos > 0 && creditosActuales >= plantillaCreditos) {
                    cleanupFiltros();
                    modal.remove();
                    return;
                }

                renderLista();
            });

            lista.appendChild(item);
        });
    };

    inputBusca.addEventListener('input', renderLista);
    chkNoSel.addEventListener('change', () => {
        setFiltrosGlobales({ ocultarNoDisponibles: chkNoSel.checked });
        renderLista();
    });
    chkDescontinuados.addEventListener('change', () => {
        setFiltrosGlobales({ ocultarDescontinuados: chkDescontinuados.checked });
        renderLista();
    });

    const onFiltrosGlobalesActualizados = (event) => {
        const filtros = event.detail || getFiltrosGlobales();
        chkNoSel.checked = !!filtros.ocultarNoDisponibles;
        chkDescontinuados.checked = !!filtros.ocultarDescontinuados;
        renderLista();
    };

    window.addEventListener(FILTROS_GLOBALES_EVENT, onFiltrosGlobalesActualizados);
    const cleanupFiltros = () => {
        window.removeEventListener(FILTROS_GLOBALES_EVENT, onFiltrosGlobalesActualizados);
    };

    chkIntersect.addEventListener('change', () => {
        setIntersectElectivos(chkIntersect.checked);
        actualizarEstadoInterseccion();
        renderLista();
    });
    chkComunes.addEventListener('change', renderLista);
    chkAutoSync.addEventListener('change', () => setAutoSyncElectivos(chkAutoSync.checked));
    selectBloque.addEventListener('change', renderLista);

    modal.querySelector('.modal-cerrar')?.addEventListener('click', () => {
        cleanupFiltros();
        modal.remove();
    });
    engancharCierrePorFondo(modal, () => {
        cleanupFiltros();
        modal.remove();
    });

    renderLista();
}

function restaurarElectivosConfigurados() {
    const lados = ['c1', 'c2'];
    for (const lado of lados) {
        const configurados = estado.electivosSeleccionados[lado] || {};
        for (const [plantillaCodigo, valor] of Object.entries(configurados)) {
            const chip = obtenerChipElectivo(lado, plantillaCodigo);
            const lista = normalizarListaElectivo(valor, '', plantillaCodigo);
            if (!chip || !lista.length) {
                limpiarChipsExtraElectivo(lado, plantillaCodigo);
                continue;
            }

            const principal = lista[0];
            actualizarVisualChipElectivo(
                chip,
                principal.codigo,
                principal.nombre || principal.codigo,
                Number(principal.creditos || 0),
                principal.requisitos || '',
                principal.equivalencias || '',
                principal.url_programa || '',
                principal.estaciones || [],
                principal.ultimo_anio || 0,
                principal.nota || '',
                false
            );
            chip.dataset.ramoSeleccionado = principal.codigo;
            renderizarChipsExtraElectivo(lado, plantillaCodigo);
        }
    }
}

function getDisponibilidad(detalle) {
    const opciones = getOpciones();
    const catalogoAplicado = opciones.considerarEquivalentesAprobados ? (estado.catalogoEquivalentes || {}) : {};
    const estadoAlumno = calcularEstadoAlumno();

    const todosLosRamos = { ...detalle.todosLosRamos };
    const catalogo = detalle.datosCarrera?.catalogo || {};
    for (const [codigo, info] of Object.entries(catalogo)) {
        if (!todosLosRamos[codigo]) {
            todosLosRamos[codigo] = {
                nombre: info.nombre || codigo,
                creditos: Number(info.creditos || 0),
                requisitos: info.requisitos || '',
                equivalencias: info.equivalencias || ''
            };
        }
    }

    const { disponibles, bloqueados } = verificarRequisitos(
        estadoAlumno.aprobados,
        estadoAlumno.creditos,
        todosLosRamos,
        catalogoAplicado
    );

    return {
        disponibles: new Set(disponibles),
        bloqueados: new Set(bloqueados)
    };
}

// Con el dedo no hay "pasar el mouse": tocar un ramo muestra sus requisitos y los botones para usarlo
function abrirFichaMultimalla({ ramoEl, datos, bloqueado, alternar, configurar = null, esPlantilla = false }) {
    const { codigo } = datos;
    const opciones = getOpciones();
    const semestre = estado.seleccionados.get(codigo)?.semestre;

    abrirFicha({
        ramoEl,
        ...datos,
        codigo: esPlantilla ? '' : codigo,
        abre: opciones.mostrarRamosQueAbre ? [...obtenerRamosQueAbre(codigo)] : [],
        nombreDe: nombreDeCodigoMultimalla,
        alCerrar: limpiarRamosRequeridosVisual,
        ...accionesDeRamo({
            semestre,
            etiqueta: formatearSemestreEtiqueta(semestre),
            semestreActual: estado.semestreActual,
            bloqueado,
            permitirBloqueados: opciones.permitirSeleccionarBloqueados,
            esElectivo: !!configurar,
            elegido: !esPlantilla,
            alternar,
            configurar,
            verMas: esPlantilla ? null : () => abrirModalInfoMultimalla(datos)
        })
    });
    marcarRamosRequeridosDesdeInfo(codigo, datos.requisitos || '');
}

function toggleSeleccionRamo(ramo, chipEl = null, event = null) {
    if (event?.target?.closest('.btn-config-electivo')) {
        return;
    }

    if (event && !modoInfoActivo && fueConElDedo()) {
        const { codigo, plantillaCodigo } = chipEl.dataset;
        abrirFichaMultimalla({
            ramoEl: chipEl,
            datos: datosDeChip(chipEl),
            bloqueado: chipEl.classList.contains('bloqueado'),
            alternar: () => toggleSeleccionRamo(ramo, chipEl),
            configurar: plantillaCodigo ? () => chipEl.querySelector('.btn-config-electivo').click() : null,
            esPlantilla: codigo === plantillaCodigo
        });
        return;
    }

    if (modoInfoActivo) {
        mostrarInfoRamoDesdeCodigo(chipEl?.dataset.codigo || ramo.codigo);
        return;
    }

    const codigoActual = chipEl?.dataset.codigo || ramo.codigo;
    const nombreActual = chipEl?.dataset.nombre || ramo.nombre;
    const creditosActuales = Number(chipEl?.dataset.creditos || ramo.creditos || 0);

    const actual = estado.seleccionados.get(codigoActual);

    if (actual && actual.semestre < estado.semestreActual) {
        return;
    }

    const disp1 = getDisponibilidad(estado.detalle1);
    const disp2 = getDisponibilidad(estado.detalle2);
    const disponible = disp1.disponibles.has(codigoActual) || disp2.disponibles.has(codigoActual);
    const opciones = getOpciones();

    if (!actual && !disponible && !opciones.permitirSeleccionarBloqueados) {
        return;
    }

    if (!actual) {
        estado.seleccionados.set(codigoActual, {
            codigo: codigoActual,
            nombre: nombreActual,
            creditos: creditosActuales,
            semestre: estado.semestreActual,
            lado: chipEl?.dataset?.lado || '',
            plantillaCodigo: chipEl?.dataset?.plantillaCodigo || '',
            esElectivo: chipEl?.dataset?.esElectivo === 'true'
        });
    } else if (actual.semestre > estado.semestreActual) {
        actual.semestre = estado.semestreActual;
    } else {
        quitarRamosDelPlanMultimalla([codigoActual]);
        return;
    }

    renderEstadoSeleccion();
    tryAutoGuardarMultimalla();
}

function crearModalInfoMultimalla() {
    if (document.getElementById('modal-info-multimalla')) {
        return;
    }

    const modal = document.createElement('div');
    modal.id = 'modal-info-multimalla';
    modal.className = 'modal-cargar modal-info-multimalla hidden';
    modal.setAttribute('aria-hidden', 'true');
    modal.innerHTML = `
        <div class="modal-cargar-contenido modal-info-contenido">
            <div class="modal-header">
                <h3 id="modal-info-mm-titulo">Información del ramo</h3>
                <button id="cerrar-modal-info-mm" class="modal-cerrar" type="button">×</button>
            </div>
            <div class="modal-info-body">
                <div class="info-fila"><span class="info-label">Código:</span><span id="modal-info-mm-codigo" class="info-valor"></span></div>
                <div class="info-fila"><span class="info-label">Créditos:</span><span id="modal-info-mm-creditos" class="info-valor"></span></div>
                <div class="info-fila" id="fila-info-mm-requisitos"><span class="info-label">Requisitos:</span><span id="modal-info-mm-requisitos" class="info-valor"></span></div>
                <div class="info-fila" id="fila-info-mm-equivalencias"><span class="info-label">Equivalencias:</span><span id="modal-info-mm-equivalencias" class="info-valor"></span></div>
                <div class="info-fila" id="fila-info-mm-programa"><span class="info-label">Programa:</span><a id="modal-info-mm-url" class="info-valor info-link" href="#" target="_blank" rel="noopener noreferrer">Ver programa</a></div>
                <div class="info-fila" id="fila-info-mm-historial"><span class="info-label">Historial:</span><a id="modal-info-mm-historial" class="info-valor info-link" href="#" target="_blank" rel="noopener noreferrer" title="Semestres en que se ha dictado. Necesitas tu cuenta de U-Cursos.">Ver en U-Cursos (con tu cuenta)</a></div>
                <div class="info-fila" id="fila-info-mm-ultimo-anio"><span class="info-label">Último año dictado:</span><span id="modal-info-mm-ultimo-anio" class="info-valor"></span></div>
                <div class="info-fila" id="fila-info-mm-estaciones"><span class="info-label">Se dicta en:</span><span id="modal-info-mm-estaciones" class="info-valor"></span></div>
                <div class="info-fila" id="fila-info-mm-nota"><span class="info-label">Nota:</span><span id="modal-info-mm-nota" class="info-valor"></span></div>
            </div>
        </div>
    `;

    document.body.appendChild(modal);

    engancharCierrePorFondo(modal, cerrarModalInfoMultimalla);

    document.getElementById('cerrar-modal-info-mm')?.addEventListener('click', cerrarModalInfoMultimalla);
}

// Datos completos de un ramo del plan, esté o no en alguna de las mallas
function datosDeRamoMultimalla(codigo) {
    const datos1 = estado.detalle1?.datosCarrera;
    const datos2 = estado.detalle2?.datosCarrera;
    return datos1?.ramos?.[codigo] || datos2?.ramos?.[codigo] || obtenerCatalogoMultimalla()[codigo] || {};
}

const nombreDeCodigoMultimalla = (codigo) => datosDeRamoMultimalla(codigo).nombre;

// Comentario cuando el ramo pide algo que hay que elegir aparte
function comentarioRequisitosMultimalla(info) {
    const datos = obtenerDetallePorLado(info.lado || 'c1')?.datosCarrera;
    const enMalla = [...document.querySelectorAll('.ramo-chip')].map((chip) => chip.dataset.codigo);
    const codigos = expandirRamosAprobadosConPlantillasEspeciales(enMalla, {}, datos);
    return notaRequisitosFuera(requisitosFueraDeMalla(info.requisitos, codigos, datos), nombreDeCodigoMultimalla);
}

function abrirModalInfoMultimalla(info) {
    const modal = document.getElementById('modal-info-multimalla');
    if (!modal) {
        return;
    }

    const nombre = info.nombre || 'Sin nombre';
    const codigo = info.codigo || '-';
    const creditos = Number(info.creditos || 0);
    const urlPrograma = info.urlPrograma || info.url_programa || '';
    const ultimoAnio = Number(info.ultimoAnio || info.ultimo_anio || 0);

    document.getElementById('modal-info-mm-titulo').textContent = nombre;
    document.getElementById('modal-info-mm-codigo').textContent = codigo;
    document.getElementById('modal-info-mm-creditos').textContent = `${creditos} créditos`;

    const filaRequisitos = document.getElementById('fila-info-mm-requisitos');
    const filaEquivalencias = document.getElementById('fila-info-mm-equivalencias');
    const filaPrograma = document.getElementById('fila-info-mm-programa');
    const filaUltimoAnio = document.getElementById('fila-info-mm-ultimo-anio');
    const filaNota = document.getElementById('fila-info-mm-nota');
    const filaEstaciones = document.getElementById('fila-info-mm-estaciones');
    const linkPrograma = document.getElementById('modal-info-mm-url');

    const estaciones = Array.isArray(info.estaciones) ? info.estaciones.filter(Boolean) : [];
    if (estaciones.length) {
        filaEstaciones.style.display = 'flex';
        document.getElementById('modal-info-mm-estaciones').textContent = estaciones.join(', ');
    } else {
        filaEstaciones.style.display = 'none';
    }

    if (urlPrograma) {
        filaPrograma.style.display = 'flex';
        linkPrograma.href = urlPrograma;
    } else {
        filaPrograma.style.display = 'none';
        linkPrograma.removeAttribute('href');
    }

    const historial = urlHistorial(codigo);
    document.getElementById('fila-info-mm-historial').style.display = historial ? 'flex' : 'none';
    document.getElementById('modal-info-mm-historial').href = historial || '#';

    if (ultimoAnio > 0) {
        filaUltimoAnio.style.display = 'flex';
        document.getElementById('modal-info-mm-ultimo-anio').textContent = String(ultimoAnio);
    } else {
        filaUltimoAnio.style.display = 'none';
    }

    if (info.requisitos) {
        filaRequisitos.style.display = 'flex';
        pintarCodigos(document.getElementById('modal-info-mm-requisitos'), info.requisitos, nombreDeCodigoMultimalla);
    } else {
        filaRequisitos.style.display = 'none';
    }

    if (info.equivalencias) {
        filaEquivalencias.style.display = 'flex';
        pintarCodigos(document.getElementById('modal-info-mm-equivalencias'), info.equivalencias, nombreDeCodigoMultimalla);
    } else {
        filaEquivalencias.style.display = 'none';
    }

    const nota = [comentarioRequisitosMultimalla(info), info.nota].filter(Boolean).join(' ');
    if (nota) {
        filaNota.style.display = 'flex';
        document.getElementById('modal-info-mm-nota').textContent = nota;
    } else {
        filaNota.style.display = 'none';
    }

    modal.classList.remove('hidden');
    modal.setAttribute('aria-hidden', 'false');
}

function cerrarModalInfoMultimalla() {
    const modal = document.getElementById('modal-info-multimalla');
    if (!modal) {
        return;
    }

    modal.classList.add('hidden');
    modal.setAttribute('aria-hidden', 'true');
}

function datosDeChip(chip) {
    return {
        codigo: chip.dataset.codigo,
        lado: chip.dataset.lado,
        nombre: chip.dataset.nombre,
        creditos: chip.dataset.creditos,
        semestreMalla: Number(chip.dataset.semestre || 0),
        urlPrograma: chip.dataset.urlPrograma || '',
        estaciones: (chip.dataset.estaciones || '').split(',').map((s) => s.trim()).filter(Boolean),
        ultimoAnio: Number(chip.dataset.ultimoAnio || 0),
        requisitos: chip.dataset.requisitos,
        equivalencias: chip.dataset.equivalencias,
        nota: chip.dataset.nota
    };
}

function mostrarInfoRamoDesdeCodigo(codigo) {
    const chip = document.querySelector(`.ramo-chip[data-codigo="${codigo}"]`);
    if (!chip) {
        return;
    }

    abrirModalInfoMultimalla(datosDeChip(chip));
}

function actualizarModoInfoVisual() {
    for (const chip of document.querySelectorAll('.ramo-chip')) {
        chip.classList.toggle('modo-info', modoInfoActivo);
    }
    for (const item of document.querySelectorAll('.pool-item-mm')) {
        item.classList.toggle('modo-info', modoInfoActivo);
    }
}

function toggleModoInfo() {
    modoInfoActivo = !modoInfoActivo;
    if (toggleInfoBtn) {
        toggleInfoBtn.textContent = modoInfoActivo ? 'Salir de ver detalles' : 'Ver detalles de ramos';
        toggleInfoBtn.classList.toggle('activo', modoInfoActivo);
    }
    actualizarModoInfoVisual();
}

function toggleGenerador() {
    if (!generadorMallaPanel || !toggleGeneradorBtn) {
        return;
    }

    if (generadorMallaPanel.classList.contains('oculto')) {
        generadorMallaPanel.classList.remove('oculto');
        toggleGeneradorBtn.textContent = '<';
    } else {
        generadorMallaPanel.classList.add('oculto');
        toggleGeneradorBtn.textContent = '>';
    }
}

function abrirModalSemestres() {
    if (!modalSemestres || !listaSemestres) {
        return;
    }

    listaSemestres.innerHTML = '';

    const semestres = [...new Set([
        ...[...estado.seleccionados.values()].map((r) => Number(r.semestre || 1)),
        ...(estado.semestresVeranoActivos || []),
        Number(estado.semestreActual || 1)
    ])].sort((a, b) => a - b);
    if (!semestres.length) {
        listaSemestres.innerHTML = '<p>No hay semestres con ramos.</p>';
    } else {
        semestres.forEach((sem) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.textContent = `Semestre ${formatearSemestreEtiqueta(sem)}`;
            btn.addEventListener('click', () => {
                estado.semestreActual = sem;
                cerrarModalSemestres();
                renderEstadoSeleccion();
                tryAutoGuardarMultimalla();
            });
            listaSemestres.appendChild(btn);
        });
    }

    modalSemestres.classList.remove('hidden');
    modalSemestres.setAttribute('aria-hidden', 'false');
}

function cerrarModalSemestres() {
    if (!modalSemestres) {
        return;
    }
    modalSemestres.classList.add('hidden');
    modalSemestres.setAttribute('aria-hidden', 'true');
}

function evaluarDisponibilidadChip(disp, chip, estadoAlumno) {
    const codigo = chip.dataset.codigo;

    const esElectivoSeleccionado =
        chip.dataset.esElectivo === 'true' &&
        !!chip.dataset.ramoSeleccionado &&
        chip.dataset.ramoSeleccionado === codigo;

    if (esElectivoSeleccionado) {
        const requisitos = chip.dataset.requisitos || '';
        const estadoReq = {
            ramos_aprobados: new Set(estadoAlumno.aprobados || []),
            creditos: Number(estadoAlumno.creditos || 0)
        };

        return cumpleRequisito(requisitos, estadoReq) ? 'disponible' : 'bloqueado';
    }

    if (disp.disponibles.has(codigo)) {
        return 'disponible';
    }
    if (disp.bloqueados.has(codigo)) {
        return 'bloqueado';
    }

    const estadoReq = {
        ramos_aprobados: new Set(estadoAlumno.aprobados || []),
        creditos: Number(estadoAlumno.creditos || 0)
    };

    return cumpleRequisito(chip.dataset.requisitos || '', estadoReq)
        ? 'disponible'
        : 'bloqueado';
}

function renderEstadoSeleccion() {
    const disp1 = getDisponibilidad(estado.detalle1);
    const disp2 = getDisponibilidad(estado.detalle2);
    const estadoAlumno = calcularEstadoAlumno();

    for (const chip of document.querySelectorAll('.ramo-chip')) {
        const codigo = chip.dataset.codigo;
        const seleccionado = estado.seleccionados.get(codigo);
        const enIzq = chip.dataset.lado === 'c1';
        const disp = enIzq ? disp1 : disp2;
        const disponibilidad = evaluarDisponibilidadChip(disp, chip, estadoAlumno);

        chip.classList.remove('selected', 'tomado', 'disponible', 'bloqueado');

        if (seleccionado) {
            if (seleccionado.semestre < estado.semestreActual) {
                chip.classList.add('tomado');
            } else if (seleccionado.semestre === estado.semestreActual) {
                // Elegido se ve elegido, aunque le falten requisitos: eso ya lo dice "Arma tu semestre"
                chip.classList.add('selected');
            } else {
                if (disponibilidad === 'bloqueado') {
                    chip.classList.add('bloqueado');
                } else {
                    chip.classList.add('disponible');
                }
            }
            continue;
        }

        if (disponibilidad === 'disponible') {
            chip.classList.add('disponible');
        } else if (disponibilidad === 'bloqueado') {
            chip.classList.add('bloqueado');
        }
    }

    generadorSemestreTexto.textContent = `Seleccione los ramos del semestre ${formatearSemestreEtiqueta(estado.semestreActual)}:`;
    if (generadorCentro) {
        generadorCentro.textContent = 'Seleccionar Semestre';
        generadorCentro.disabled = false;
    }

    if (generadorVerano) {
        const semestre = Number(estado.semestreActual || 1);

        generadorVerano.hidden = false;
        generadorVerano.textContent = esSemestreVerano(semestre) ? 'Quitar semestre de verano' : 'Agregar semestre de verano';

        generadorVerano.disabled = !esSemestreVerano(semestre) && !esSemestreParRegular(semestre);
    }

    const seleccionSem = [...estado.seleccionados.values()]
        .filter((item) => item.semestre === estado.semestreActual)
        .sort((a, b) => a.nombre.localeCompare(b.nombre));

    let creditos = 0;
    generadorLista.innerHTML = '';

    if (!seleccionSem.length) {
        const vacio = document.createElement('div');
        vacio.className = 'slot-titulo';
        vacio.textContent = 'Sin ramos seleccionados en este semestre.';
        generadorLista.appendChild(vacio);
    }

    const estadoRequisitos = crearEstadoAlumno(estadoAlumno.aprobados, estadoAlumno.creditos, estado.catalogoEquivalentes);
    for (const item of seleccionSem) {
        creditos += Number(item.creditos || 0);

        const contenedor = document.createElement('div');
        contenedor.className = 'ramo-en-generador-contenido';

        const row = document.createElement('div');
        row.className = 'ramo-en-generador';
        row.textContent = item.nombre;
        row.title = `${item.nombre} (${item.codigo})`;
        const { requisitos, estaciones } = datosDeRamoMultimalla(item.codigo);
        agregarLineasDeAviso(row, {
            faltanRequisitos: !cumpleRequisito(requisitos || '', estadoRequisitos),
            requisitos,
            estacion: avisoEstacion(estaciones, item.semestre)
        });
        row.addEventListener('click', () => quitarRamosDelPlanMultimalla([item.codigo]));

        contenedor.appendChild(row);
        generadorLista.appendChild(contenedor);
    }

    generadorCreditos.textContent = `Créditos del semestre: ${creditos}`;
    actualizarBarra(formatearSemestreEtiqueta(estado.semestreActual), creditos);
    renderPoolRamosFueraMalla();
}

function obtenerTodosLosRamosParaVerificacionMultimalla() {
    const todos = {
        ...(estado.detalle1?.todosLosRamos || {}),
        ...(estado.detalle2?.todosLosRamos || {})
    };

    const catalogo = obtenerCatalogoMultimalla();

    for (const item of estado.seleccionados.values()) {
        if (!todos[item.codigo]) {
            const info = catalogo?.[item.codigo] || {};
            todos[item.codigo] = {
                nombre: item.nombre || info.nombre || item.codigo,
                creditos: Number(item.creditos || info.creditos || 0),
                requisitos: info.requisitos || '',
                equivalencias: info.equivalencias || ''
            };
        }
    }

    return todos;
}

// Quita ramos del plan, junto con los de semestres siguientes que los necesitaban.
// `copia` es el plan antes de empezar el cambio: si ya se tocó otra parte, hay que pasarla.
function quitarRamosDelPlanMultimalla(codigos, copia = copiarPlanMultimalla()) {
    const antes = [...estado.seleccionados.values()];
    codigos.forEach((codigo) => estado.seleccionados.delete(codigo));
    quitarDependientesMultimalla(antes, copia);
    renderEstadoSeleccion();
    tryAutoGuardarMultimalla();
}

// Compara el plan actual con el de `antes` y saca lo que perdió un requisito con los ramos que salieron.
// Con "Permitir seleccionar ramos bloqueados" activo no se arrastra nada: los requisitos no mandan.
function quitarDependientesMultimalla(antes, copia) {
    const despues = [...estado.seleccionados.values()];
    const todosLosRamos = obtenerTodosLosRamosParaVerificacionMultimalla();

    const resultado = getOpciones().permitirSeleccionarBloqueados ? despues : limpiarPlan({
        antes,
        despues,
        semestreActual: estado.semestreActual,
        requisitosDe: (codigo) => todosLosRamos[codigo]?.requisitos || '',
        calcularEstado: (previos) => {
            const { aprobados, creditos } = calcularEstadoAlumno(previos);
            return crearEstadoAlumno(aprobados, creditos, estado.catalogoEquivalentes);
        }
    });

    estado.seleccionados = new Map(resultado.map((item) => [item.codigo, item]));
    avisarRamosQuitados({ antes, despues, resultado, deshacer: () => restaurarPlanMultimalla(copia) });
}

function copiarPlanMultimalla() {
    const { semestreActual, semestresVeranoActivos, ramosFueraMalla, electivosSeleccionados } = estado;
    return JSON.stringify({
        semestreActual,
        semestresVeranoActivos,
        ramosFueraMalla,
        electivosSeleccionados,
        seleccionados: [...estado.seleccionados.values()]
    });
}

// Vuelve a dejar todo como en la copia, incluidos los electivos que se ven en las mallas
function restaurarPlanMultimalla(copia) {
    document.querySelector('.modal-electivos-overlay-mm')?.remove();
    estado.seleccionados = new Map();
    document.querySelectorAll('.ramo-chip[data-es-electivo="true"]:not(.ramo-chip-extra)').forEach((chip) => {
        restaurarPlantillaElectivoEnChip(chip, { evitarRender: true, evitarAutoGuardado: true });
    });
    const { seleccionados, ...resto } = JSON.parse(copia);
    Object.assign(estado, resto, { seleccionados: new Map(seleccionados.map((item) => [item.codigo, item])) });
    restaurarElectivosConfigurados();
    anotarEstacionesMultimalla({ soloAnotar: true });
    renderEstadoSeleccion();
    tryAutoGuardarMultimalla();
}

function anotarEstacionesMultimalla(opciones) {
    avisarEstacionesNuevas(
        [...estado.seleccionados.values()],
        (codigo) => datosDeRamoMultimalla(codigo).estaciones,
        opciones
    );
}

function aplicarSplit(valor) {
    estado.split = Math.max(30, Math.min(70, Number(valor) || 50));
    splitContainer.style.setProperty('--left-width', `${estado.split}%`);
    alinearFilasSemestres();
}

function alinearFilasSemestres() {
    const filasIzq = Array.from(mallaIzquierda.querySelectorAll('.semestre-row'));
    const filasDer = Array.from(mallaDerecha.querySelectorAll('.semestre-row'));

    const tituloIzq = mallaIzquierdaPanel?.querySelector('h2');
    const tituloDer = mallaDerechaPanel?.querySelector('h2');

    if (tituloIzq && tituloDer) {
        tituloIzq.style.minHeight = '0px';
        tituloDer.style.minHeight = '0px';
        const maxTitulo = Math.max(tituloIzq.offsetHeight, tituloDer.offsetHeight);
        tituloIzq.style.minHeight = `${maxTitulo}px`;
        tituloDer.style.minHeight = `${maxTitulo}px`;
    }

    filasIzq.forEach((fila) => {
        fila.style.minHeight = '0px';
    });

    filasDer.forEach((fila) => {
        fila.style.minHeight = '0px';
    });
}

function actualizarEstadoBotonSync() {
    if (!syncScrollBtn) {
        return;
    }

    syncScrollBtn.classList.toggle('activo', movimientoSincronizado);
    syncScrollBtn.setAttribute('aria-pressed', movimientoSincronizado ? 'true' : 'false');
    syncScrollBtn.setAttribute('aria-label', movimientoSincronizado ? 'Desactivar movimiento sincronizado' : 'Activar movimiento sincronizado');
    syncScrollBtn.textContent = '🔗 Movimiento sincronizado';
}

function sincronizarScroll(origen, destino) {
    if (!movimientoSincronizado || sincronizandoScroll) {
        return;
    }

    const maxOrigen = Math.max(0, origen.scrollHeight - origen.clientHeight);
    const maxDestino = Math.max(0, destino.scrollHeight - destino.clientHeight);
    const progreso = maxOrigen > 0 ? origen.scrollTop / maxOrigen : 0;
    const scrollObjetivo = Math.max(0, Math.min(maxDestino, progreso * maxDestino));

    if (Math.abs(destino.scrollTop - scrollObjetivo) < 1) {
        return;
    }

    sincronizandoScroll = true;
    destino.scrollTop = scrollObjetivo;
    requestAnimationFrame(() => {
        sincronizandoScroll = false;
    });
}

function initSincronizacionScroll() {
    if (!mallaIzquierda || !mallaDerecha) {
        return;
    }

    mallaIzquierda.addEventListener('scroll', () => sincronizarScroll(mallaIzquierda, mallaDerecha), { passive: true });
    mallaDerecha.addEventListener('scroll', () => sincronizarScroll(mallaDerecha, mallaIzquierda), { passive: true });
    actualizarEstadoBotonSync();
}

// En pantallas angostas se ve una carrera a la vez
function elegirPestana(lado) {
    splitContainer.dataset.visible = lado;
    Object.entries(pestanas).forEach(([clave, boton]) => boton.setAttribute('aria-pressed', String(clave === lado)));
}

function renderizarPanelesMallas() {
    if (!estado.detalle1 || !estado.detalle2) {
        return;
    }

    const semestres1 = obtenerSemestres(estado.detalle1);
    const semestres2 = obtenerSemestres(estado.detalle2);

    mallaIzquierdaTitulo.textContent = estado.detalle1.carrera.nombre;
    mallaDerechaTitulo.textContent = estado.detalle2.carrera.nombre;
    pestanas.c1.textContent = estado.detalle1.carrera.nombre;
    pestanas.c2.textContent = estado.detalle2.carrera.nombre;

    renderMalla(mallaIzquierda, estado.detalle1, 'c1', semestres1);
    renderMalla(mallaDerecha, estado.detalle2, 'c2', semestres2);

    const max1 = semestres1[semestres1.length - 1] || 1;
    const max2 = semestres2[semestres2.length - 1] || 1;
    estado.maxSemestre = Math.max(1, max1, max2);
    estado.semestreActual = Math.max(1, Number(estado.semestreActual) || 1);

    restaurarElectivosConfigurados();
    renderEstadoSeleccion();

    requestAnimationFrame(() => {
        alinearFilasSemestres();
        if (movimientoSincronizado) {
            const maxDerecha = Math.max(0, mallaDerecha.scrollHeight - mallaDerecha.clientHeight);
            mallaDerecha.scrollTop = Math.min(mallaIzquierda.scrollTop, maxDerecha);
        }
    });
}

function intercambiarMallas() {
    if (!estado.detalle1 || !estado.detalle2) {
        return;
    }

    const primeraPrev = estado.primera;
    const detallePrev = estado.detalle1;
    const electivosPrev = estado.electivosSeleccionados.c1 || {};

    estado.primera = estado.segunda;
    estado.segunda = primeraPrev;
    estado.detalle1 = estado.detalle2;
    estado.detalle2 = detallePrev;
    estado.electivosSeleccionados.c1 = estado.electivosSeleccionados.c2 || {};
    estado.electivosSeleccionados.c2 = electivosPrev;
    // Los ramos del plan recuerdan de qué lado son: también se dan vuelta
    for (const item of estado.seleccionados.values()) {
        if (item.lado) {
            item.lado = obtenerLadoOpuesto(item.lado);
        }
    }

    if (swapAnimacionTimeout) {
        clearTimeout(swapAnimacionTimeout);
    }
    splitContainer.classList.add('is-swapping');
    swapAnimacionTimeout = setTimeout(() => {
        splitContainer.classList.remove('is-swapping');
        swapAnimacionTimeout = null;
    }, 260);

    renderizarPanelesMallas();
    tryAutoGuardarMultimalla();
}

function toggleMovimientoSincronizado() {
    movimientoSincronizado = !movimientoSincronizado;
    setMovimientoSincronizadoPersistente(movimientoSincronizado);
    actualizarEstadoBotonSync();

    if (movimientoSincronizado) {
        const maxDerecha = Math.max(0, mallaDerecha.scrollHeight - mallaDerecha.clientHeight);
        mallaDerecha.scrollTop = Math.min(mallaIzquierda.scrollTop, maxDerecha);
    }
}

function resetearSeleccionMultimalla() {
    estado.seleccionados.clear();
    estado.semestresVeranoActivos = [];
    estado.ramosFueraMalla = [];
    estado.electivosSeleccionados = { c1: {}, c2: {} };
    estado.semestreActual = 1;
    document.querySelectorAll('.ramo-chip[data-es-electivo="true"]').forEach((chip) => {
        restaurarPlantillaElectivoEnChip(chip);
    });
    renderEstadoSeleccion();
    tryAutoGuardarMultimalla();
}

async function confirmarResetMultimalla() {
    const confirmado = await preguntarConfirmacionSimple({
        titulo: 'Resetear mi malla',
        mensaje: '¿Seguro que quieres resetear tu malla? Se eliminarán todos los ramos seleccionados.'
    });

    if (!confirmado) {
        return;
    }

    resetearSeleccionMultimalla();
}

function initSplitDrag() {
    if (!splitDivider || !splitContainer) {
        return;
    }

    let dragging = false;
    let splitCambio = false;

    const mover = (clientX) => {
        const rect = splitContainer.getBoundingClientRect();
        if (!rect.width) return;
        const relativo = clientX - rect.left;
        const porcentaje = (relativo / rect.width) * 100;
        const previo = estado.split;
        aplicarSplit(porcentaje);
        if (Math.abs((estado.split || 0) - (previo || 0)) > 0.01) {
            splitCambio = true;
        }
    };

    splitDivider.addEventListener('pointerdown', (e) => {
        dragging = true;
        splitCambio = false;
        splitDivider.setPointerCapture(e.pointerId);
        mover(e.clientX);
    });

    splitDivider.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        mover(e.clientX);
    });

    const detener = (e) => {
        if (!dragging) return;
        dragging = false;
        try {
            splitDivider.releasePointerCapture(e.pointerId);
        } catch {
        }
        if (splitCambio) {
            tryAutoGuardarMultimalla();
        }
    };

    splitDivider.addEventListener('pointerup', detener);
    splitDivider.addEventListener('pointercancel', detener);
}

function getConfigsGuardadas() {
    try {
        const configs = JSON.parse(localStorage.getItem(CONFIGS_KEY) || '[]');
        if (!Array.isArray(configs)) {
            return [];
        }

        return configs.map((config) => {
            const split = Math.max(30, Math.min(70, Number(config?.split) || 50));
            const semestreActual = Math.max(1, Number(config?.semestreActual) || 1);
            const seleccionados = Array.isArray(config?.seleccionados) ? config.seleccionados : [];
            const semestresVeranoDesdeSeleccion = seleccionados
                .map((item) => Number(item?.semestre || 0))
                .filter((sem) => esSemestreVerano(sem));
            const semestresVeranoActivos = normalizarSemestresVeranoActivos([
                ...(Array.isArray(config?.semestresVeranoActivos) ? config.semestresVeranoActivos : []),
                ...semestresVeranoDesdeSeleccion
            ]);
            const electivosSeleccionados = normalizarElectivosSeleccionados(config?.electivosSeleccionados || {});
            const ramosFueraMalla = Array.isArray(config?.ramosFueraMalla) ? config.ramosFueraMalla : [];

            return {
                ...config,
                split,
                semestreActual,
                seleccionados,
                semestresVeranoActivos,
                electivosSeleccionados,
                ramosFueraMalla
            };
        });
    } catch {
        return [];
    }
}

function setConfigsGuardadas(configs) {
    localStorage.setItem(CONFIGS_KEY, JSON.stringify(configs));
}

async function guardarConfiguracionActual(opciones = {}) {
    const { silencioso = false } = opciones;

    if (!estado.primera || !estado.segunda) {
        return false;
    }

    const tituloDefault = `${estado.primera.nombre} + ${estado.segunda.nombre}`;
    let tituloFinal = estado.configActualTitulo || tituloDefault;
    let idFinal = estado.configActualId || '';
    const configs = getConfigsGuardadas();

    const esPrimeraVez = !idFinal;

    if (esPrimeraVez) {
        if (silencioso) {
            return false;
        }

        const mostrarAutoGuardado = localStorage.getItem(MULTIMALLA_AUTO_GUARDADO_KEY) === null;
        const tituloSugerido = generarTituloUnico(tituloDefault, configs, idFinal);
        const decision = await preguntarPrimerGuardadoPersonalizado(tituloSugerido, mostrarAutoGuardado);
        if (decision.cancelado) {
            return false;
        }

        tituloFinal = decision.titulo;
        if (decision.configurarAutoGuardado) {
            setAutoGuardadoMultimalla(decision.activarAutoGuardado);
        }

        idFinal = String(Date.now());
    }

    const tituloUnico = generarTituloUnico(tituloFinal, configs, idFinal);

    const config = {
        id: idFinal,
        titulo: tituloUnico,
        carrera1: estado.primera.carr_codigo,
        carrera2: estado.segunda.carr_codigo,
        split: estado.split,
        semestreActual: estado.semestreActual,
        seleccionados: [...estado.seleccionados.values()],
        semestresVeranoActivos: [...(estado.semestresVeranoActivos || [])],
        ramosFueraMalla: [...(estado.ramosFueraMalla || [])],
        electivosSeleccionados: JSON.parse(JSON.stringify(estado.electivosSeleccionados || { c1: {}, c2: {} })),
        actualizadoEn: new Date().toISOString()
    };

    const idx = configs.findIndex((c) => c.id === config.id);
    if (idx >= 0) {
        configs[idx] = config;
    } else {
        configs.unshift(config);
    }

    setConfigsGuardadas(configs);
    estado.configActualId = config.id;
    estado.configActualTitulo = config.titulo;

    guardarBorradorMultimalla();

    return true;
}

function descargarPlanMultimalla() {
    guardarBorradorMultimalla();
    const { url, configId, configTitulo, actualizadoEn, ...plan } = JSON.parse(sessionStorage.getItem(MULTIMALLA_BORRADOR_KEY));
    descargarPlan({
        tipo: 'multimalla',
        titulo: configTitulo || `${estado.primera.nombre} + ${estado.segunda.nombre}`,
        plan,
        aprobados: configId ? leerAprobados(`multimalla:${configId}`) : []
    });
}

// El avance se guarda por configuración, así que el plan tiene que estar guardado antes de abrirlo
async function verAvanceMultimalla() {
    if (!estado.seleccionados.size) {
        mostrarAviso({ texto: 'Primero agrega ramos a tu plan', discreto: true });
        return;
    }

    const guardada = getConfigsGuardadas().find((config) => config.id === estado.configActualId);
    const alDia = JSON.stringify(guardada?.seleccionados) === JSON.stringify([...estado.seleccionados.values()]);
    if (guardada && !alDia && !await preguntarConfirmacionSimple({
        titulo: 'Ver mi avance',
        mensaje: 'Tienes cambios sin guardar. ¿Guardarlos en esta configuración y ver tu avance?'
    })) {
        return;
    }
    if (!alDia && !await guardarConfiguracionActual()) {
        return;
    }
    verAvance(`multimalla:${estado.configActualId}`);
}

// El plan del archivo entra como una configuración guardada más: no pisa las que ya existen
function cargarPlanMultimalla() {
    elegirPlan({
        tipo: 'multimalla',
        alFallar: (texto) => mostrarAviso({ texto }),
        alLeer: async ({ titulo, plan, aprobados }) => {
            const carrera1 = estado.porCodigo.get(plan.carrera1);
            const carrera2 = estado.porCodigo.get(plan.carrera2);
            if (!carrera1 || !carrera2) {
                throw new Error('Este plan usa una malla que no está en la página.');
            }

            if (estado.seleccionados.size && !await preguntarConfirmacionSimple({
                titulo: 'Cargar plan',
                mensaje: '¿Abrir el plan del archivo? Lo que no hayas guardado del plan actual se pierde.'
            })) {
                return;
            }

            const id = agregarConfigGuardada(titulo, plan);
            guardarAprobados(`multimalla:${id}`, aprobados || []);
            estado.primera = carrera1;
            estado.segunda = carrera2;
            await irPaso2(id);
        }
    });
}

function abrirModalCargar() {
    renderListaConfigs();
    modalCargar.classList.remove('hidden');
    modalCargar.setAttribute('aria-hidden', 'false');
}

function cerrarModalCargar() {
    modalCargar.classList.add('hidden');
    modalCargar.setAttribute('aria-hidden', 'true');
}

function renderListaConfigs() {
    const configs = getConfigsGuardadas();
    listaConfigs.innerHTML = '';

    if (!configs.length) {
        const vacio = document.createElement('div');
        vacio.className = 'slot-titulo';
        vacio.textContent = 'No hay configuraciones guardadas todavía.';
        listaConfigs.appendChild(vacio);
        return;
    }

    for (const config of configs) {
        const item = document.createElement('div');
        item.className = 'config-item';

        const titulo = document.createElement('div');
        titulo.className = 'config-item-titulo';
        titulo.textContent = config.titulo;

        const acciones = document.createElement('div');
        acciones.className = 'config-item-acciones';

        const btnCargar = document.createElement('button');
        btnCargar.type = 'button';
        btnCargar.textContent = 'Cargar';
        btnCargar.addEventListener('click', () => {
            const carrera1 = estado.porCodigo.get(config.carrera1);
            const carrera2 = estado.porCodigo.get(config.carrera2);

            if (!carrera1 || !carrera2) {
                return;
            }

            estado.primera = carrera1;
            estado.segunda = carrera2;
            renderSeleccion();
            pintarSeleccionCarreras();
            cerrarModalCargar();
            irPaso2(config.id);
        });

        const btnEliminar = document.createElement('button');
        btnEliminar.type = 'button';
        btnEliminar.className = 'btn-eliminar-config';
        btnEliminar.title = 'Eliminar configuración';
        btnEliminar.setAttribute('aria-label', `Eliminar configuración ${config.titulo}`);
        btnEliminar.textContent = '🗑';
        btnEliminar.addEventListener('click', async () => {
            const confirmar = await preguntarConfirmacionSimple({
                titulo: 'Eliminar configuración',
                mensaje: `¿Seguro que quieres eliminar la configuración "${config.titulo}"?`
            });
            if (!confirmar) {
                return;
            }

            const restantes = getConfigsGuardadas().filter((c) => c.id !== config.id);
            setConfigsGuardadas(restantes);
            guardarAprobados(`multimalla:${config.id}`, []);

            if (estado.configActualId === config.id) {
                estado.configActualId = '';
                estado.configActualTitulo = '';
            }
            renderListaConfigs();
        });

        acciones.appendChild(btnCargar);
        acciones.appendChild(btnEliminar);
        item.append(titulo, acciones);
        listaConfigs.appendChild(item);
    }
}

async function mostrarPaso2(codigo1, codigo2, configId = '') {
    const borrador = leerBorradorSiEsRecarga();
    if (borrador) {
        // Las mallas pudieron intercambiarse después de abrir la página
        codigo1 = borrador.carrera1;
        codigo2 = borrador.carrera2;
    }

    // Un plan guardado se abre con las carreras en el orden en que se guardó
    const guardada = !borrador && configId && getConfigsGuardadas().find((c) => c.id === configId);
    if (guardada && coincideParCarreras(guardada, codigo1, codigo2)) {
        codigo1 = guardada.carrera1;
        codigo2 = guardada.carrera2;
    }

    const carrera1 = estado.porCodigo.get(codigo1);
    const carrera2 = estado.porCodigo.get(codigo2);

    if (!carrera1 || !carrera2) {
        return;
    }

    estado.primera = carrera1;
    estado.segunda = carrera2;

    const [datos1, datos2] = await Promise.all([
        cargarDatosCarrera(carrera1.carr_codigo),
        cargarDatosCarrera(carrera2.carr_codigo)
    ]);

    const ramos1 = normalizarRamos(datos1.ramos, datos1.configElectivos);
    const ramos2 = normalizarRamos(datos2.ramos, datos2.configElectivos);

    estado.detalle1 = {
        carrera: datos1.carrera,
        datosCarrera: datos1,
        ramos: ramos1,
        todosLosRamos: crearIndiceRamos(ramos1)
    };

    estado.detalle2 = {
        carrera: datos2.carrera,
        datosCarrera: datos2,
        ramos: ramos2,
        todosLosRamos: crearIndiceRamos(ramos2)
    };

    estado.catalogoEquivalentes = datos1.catalogoEquivalentes || datos2.catalogoEquivalentes || {};

    const semestres1 = obtenerSemestres(estado.detalle1);
    const semestres2 = obtenerSemestres(estado.detalle2);
    const max1 = semestres1[semestres1.length - 1] || 1;
    const max2 = semestres2[semestres2.length - 1] || 1;
    estado.maxSemestre = Math.max(1, max1, max2);
    estado.semestreActual = 1;
    estado.configActualId = '';
    estado.configActualTitulo = '';
    estado.seleccionados = new Map();
    estado.semestresVeranoActivos = [];
    estado.ramosFueraMalla = [];
    estado.electivosSeleccionados = { c1: {}, c2: {} };

    menuView.classList.add('hidden');
    paso2View.classList.remove('hidden');

    aplicarSplit(50);

    if (borrador) {
        estado.configActualId = borrador.configId || '';
        estado.configActualTitulo = borrador.configTitulo || '';
        aplicarPlanGuardado(borrador);
    } else if (configId) {
        const config = getConfigsGuardadas().find((c) => c.id === configId);
        if (config && config.carrera1 === carrera1.carr_codigo && config.carrera2 === carrera2.carr_codigo) {
            estado.configActualId = config.id;
            estado.configActualTitulo = config.titulo || '';
            aplicarPlanGuardado(config);
        }
    }

    renderizarPanelesMallas();
    anotarEstacionesMultimalla({ soloAnotar: true });
}

function bindEventos() {
    continuarBtn.addEventListener('click', continuarAPaso2);

    volverMenuBtn?.addEventListener('click', () => {
        window.location.href = 'multimalla.html';
    });

    abrirCargarBtn?.addEventListener('click', abrirModalCargar);
    document.getElementById('ver-horario')?.addEventListener('click', () => {
        const delSemestre = [...estado.seleccionados.values()].filter((item) => item.semestre === estado.semestreActual);
        verHorarioDelSemestre(delSemestre.map((item) => item.codigo), estado.semestreActual);
    });
    document.getElementById('ver-avance')?.addEventListener('click', verAvanceMultimalla);
    document.getElementById('descargar-plan')?.addEventListener('click', descargarPlanMultimalla);
    document.getElementById('cargar-plan')?.addEventListener('click', cargarPlanMultimalla);
    document.getElementById('cargar-plan-inicio')?.addEventListener('click', cargarPlanMultimalla);
    cerrarCargarBtn?.addEventListener('click', cerrarModalCargar);
    modalCargar?.addEventListener('click', (e) => {
        if (e.target === modalCargar) {
            cerrarModalCargar();
        }
    });

    generadorAnterior?.addEventListener('click', () => {
        estado.semestreActual = Math.max(1, obtenerSemestreAnterior(estado.semestreActual));
        renderEstadoSeleccion();
        tryAutoGuardarMultimalla();
    });

    generadorCentro?.addEventListener('click', abrirModalSemestres);

    generadorSiguiente?.addEventListener('click', () => {
        estado.semestreActual = Math.min(obtenerSemestreMaximoNavegable(), obtenerSemestreSiguiente(estado.semestreActual));
        renderEstadoSeleccion();
        tryAutoGuardarMultimalla();
    });

    generadorVerano?.addEventListener('click', () => {
        const semestre = Number(estado.semestreActual || 1);

        if (esSemestreVerano(semestre)) {
            eliminarSemestreVeranoActual();
            return;
        }

        if (!esSemestreParRegular(semestre)) {
            return;
        }

        const verano = semestre + 0.5;
        agregarSemestreVeranoActivo(verano);
        estado.semestreActual = verano;
        renderEstadoSeleccion();
        tryAutoGuardarMultimalla();
    });

    cerrarModalSemestresBtn?.addEventListener('click', cerrarModalSemestres);
    modalSemestres?.addEventListener('click', (e) => {
        if (e.target === modalSemestres) {
            cerrarModalSemestres();
        }
    });

    toggleGeneradorBtn?.addEventListener('click', toggleGenerador);
    agregarRamoFueraBtn?.addEventListener('click', abrirModalAgregarRamoFueraMalla);

    guardarConfigBtn?.addEventListener('click', guardarConfiguracionActual);

    resetearConfigBtn?.addEventListener('click', confirmarResetMultimalla);

    swapMallasBtn?.addEventListener('click', intercambiarMallas);
    syncScrollBtn?.addEventListener('click', toggleMovimientoSincronizado);

    toggleInfoBtn?.addEventListener('click', toggleModoInfo);
    Object.entries(pestanas).forEach(([lado, boton]) => boton.addEventListener('click', () => elegirPestana(lado)));

    window.addEventListener('resize', () => {
        alinearFilasSemestres();
    });

    initSincronizacionScroll();
}

async function init() {
    try {
        initMenuNavegacion();
        initMenuOpciones();
        initOpcionesMultimalla();

        estado.carreras = await cargarCarrerasPorCategoria();

        for (const categoria in estado.carreras) {
            for (const carrera of estado.carreras[categoria]) {
                estado.porCodigo.set(carrera.carr_codigo, carrera);
            }
        }

        estado.primera = estado.porCodigo.get(new URLSearchParams(window.location.search).get('desde')) || null;
        renderSeleccion();
        renderCarreras();

        crearModalInfoMultimalla();
        initSplitDrag();
        bindEventos();

        window.addEventListener('app-opciones-cambiadas', () => {
            if (!paso2View.classList.contains('hidden')) {
                renderEstadoSeleccion();
            }
        });

        const params = new URLSearchParams(window.location.search);
        const paso = params.get('paso');
        const carrera1 = params.get('carrera1');
        const carrera2 = params.get('carrera2');
        const configId = params.get('config') || '';

        if (paso === '2' && carrera1 && carrera2) {
            await mostrarPaso2(carrera1, carrera2, configId);
        }

        initGuia(menuView.classList.contains('hidden') ? GUIAS.multimalla : GUIAS.multimallaInicio);
    } catch (error) {
        console.error(error);
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
