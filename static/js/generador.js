import { estadoGlobal, guardarRamosSeleccionados, guardarRamosEnGenerador, guardarRamosFueraMalla, copiarPlan } from './estado.js';
import { actualizarEstadosRamos } from './seleccion.js';
import { quitarRamosDelPlan, actualizarCreditosSemestre, formatearSemestreEtiqueta } from './botones.js';
import { avisoEstacion, avisarEstacionesNuevas, agregarLineasDeAviso } from './avisos.js';
import { quitarTildes, engancharCierrePorFondo } from './utils.js';
import { isModoInfoActivo, mostrarInfoRamoDesdeDatos, nombreDeCodigo } from './ramoInfo.js';
import { abrirFicha, accionesDeRamo, fueConElDedo } from './celular.js';
import { borrarFlechas, dibujarFlechas } from './flechas.js';
import { verificarRequisitos } from './requisitos.js';
import { expandirRamosAprobadosConPlantillasEspeciales, encontrarPlantillasConRamo } from './utils.js';
import { getOpciones } from './opciones.js';

const FILTROS_GLOBALES_KEY = 'malla_filtros_global_v1';
const FILTROS_GLOBALES_EVENT = 'malla:filtros-globales-actualizados';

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

// Crea un ramo en el generador
export const crearRamoGenerador = (nombre, codigo, onEliminar) => {
    const contenedor = document.createElement("div");
    contenedor.classList.add("ramo-en-generador-contenido");

    const ramo = document.createElement("div");
    ramo.classList.add("ramo-en-generador");
    ramo.dataset.nombre = nombre;
    ramo.dataset.codigo = codigo;
    ramo.textContent = nombre;
    ramo.addEventListener("click", onEliminar);

    contenedor.append(ramo);
    return contenedor;
};

export const cargarUnRamoEnGenerador = (nombre, codigo, semestre) => {
    let semestreDiv = document.querySelector(`.s-${semestre}`);
    if (!semestreDiv) {
        semestreDiv = document.createElement("div");
        semestreDiv.classList.add("ramos-en-generador", `s-${semestre}`);
        document.querySelector(".semestre-ramos").appendChild(semestreDiv);
    }

    const ramoContenido = crearRamoGenerador(nombre, codigo, () => quitarRamosDelPlan([codigo]));

    semestreDiv.appendChild(ramoContenido);
    return ramoContenido.querySelector('.ramo-en-generador');
};

// Datos completos de un ramo del plan, esté o no en la malla
function datosDeRamo(codigo) {
    const { ramos = {}, catalogo = {} } = window.datosCarrera || {};
    return ramos[codigo] || catalogo[codigo] || {};
}

// Deja el plan actual como punto de partida: no se avisa por ramos que ya estaban
export const anotarPlanSinAvisar = () =>
    avisarEstacionesNuevas(estadoGlobal.ramosEnGenerador, (codigo) => datosDeRamo(codigo).estaciones, { soloAnotar: true });

// Carga los ramos en el generador
export const cargarRamosEnGenerador = () => {
    const semestreRamos = document.querySelector(".semestre-ramos");
    semestreRamos.innerHTML = '';
    const { ramosEnGenerador, semestreActual } = estadoGlobal;
    const delSemestre = ramosEnGenerador.filter(r => r.semestre == semestreActual);
    const { bloqueados } = obtenerDisponibilidadPool(delSemestre.map(r => ({ ...datosDeRamo(r.codigo), ...r })));
    delSemestre.forEach(r => {
        const ramoEl = cargarUnRamoEnGenerador(r.nombre, r.codigo, r.semestre);
        const { requisitos, estaciones } = datosDeRamo(r.codigo);
        agregarLineasDeAviso(ramoEl, {
            faltanRequisitos: bloqueados.has(r.codigo),
            requisitos,
            estacion: avisoEstacion(estaciones, r.semestre)
        });
    });
    avisarEstacionesNuevas(ramosEnGenerador, (codigo) => datosDeRamo(codigo).estaciones);
    if (!semestreRamos.children.length) {
        const vacio = document.createElement('p');
        vacio.className = 'pool-vacio';
        vacio.textContent = 'Sin ramos seleccionados en este semestre.';
        semestreRamos.appendChild(vacio);
    }
    actualizarCreditosSemestre();
    renderPoolRamosFueraMalla();
};

function codigoExisteEnMalla(codigo) {
    if (!codigo) return false;
    return !!document.querySelector(`.ramo-bloque[data-codigo="${codigo}"]`);
}

function obtenerRamosFueraMallaOrdenados() {
    return [...(estadoGlobal.ramosFueraMalla || [])].sort((a, b) => String(a.codigo || '').localeCompare(String(b.codigo || '')));
}

function calcularEstadoAlumnoParaPool() {
    let ramosAprobados = estadoGlobal.ramosEnGenerador
        .filter((r) => Number(r.semestre) < Number(estadoGlobal.semestreActual))
        .map((r) => r.codigo);

    ramosAprobados = expandirRamosAprobadosConPlantillasEspeciales(
        ramosAprobados,
        estadoGlobal.ramosElectivos,
        window.datosCarrera
    );

    let creditos = 0;
    ramosAprobados.forEach((codigo) => {
        const ramoDiv = document.querySelector(`.ramo-bloque[data-codigo="${codigo}"]`);
        const creditosDom = ramoDiv?.dataset?.creditos;
        const creditosGenerador = estadoGlobal.ramosEnGenerador.find((r) => r.codigo === codigo)?.creditos;
        const creditosPool = estadoGlobal.ramosFueraMalla?.find((r) => r.codigo === codigo)?.creditos;
        creditos += parseInt(creditosDom, 10) || parseInt(creditosGenerador, 10) || parseInt(creditosPool, 10) || 0;
    });

    return {
        ramos_aprobados: ramosAprobados,
        creditos
    };
}

function obtenerTodosLosRamosParaDisponibilidadPool(items) {
    const ramos = {};
    document.querySelectorAll('.ramo-bloque').forEach((ramoDiv) => {
        const codigo = ramoDiv.dataset.codigo;
        if (!codigo) return;
        ramos[codigo] = {
            nombre: ramoDiv.dataset.nombre,
            requisitos: ramoDiv.dataset.requisitos || '',
            equivalencias: ramoDiv.dataset.equivalencias || ''
        };
    });

    items.forEach((item) => {
        const codigo = item.codigo;
        if (!codigo) return;
        ramos[codigo] = {
            nombre: item.nombre || codigo,
            requisitos: item.requisitos || '',
            equivalencias: item.equivalencias || ''
        };
    });

    return ramos;
}

function obtenerDisponibilidadPool(items) {
    try {
        const estado = calcularEstadoAlumnoParaPool();
        const ramos = obtenerTodosLosRamosParaDisponibilidadPool(items);
        const opciones = getOpciones();
        const catalogoEquivalentes = opciones.considerarEquivalentesAprobados ? (window.datosCarrera?.catalogoEquivalentes || {}) : {};
        const datos = verificarRequisitos(estado.ramos_aprobados, estado.creditos, ramos, catalogoEquivalentes);
        return {
            disponibles: new Set(datos?.disponibles || []),
            bloqueados: new Set(datos?.bloqueados || [])
        };
    } catch (error) {
        console.error('Error al calcular disponibilidad del pool:', error);
        return {
            disponibles: new Set(),
            bloqueados: new Set()
        };
    }
}

function parsearRequisitosConEquivalencias(textoRequisitos) {
    if (!textoRequisitos || !textoRequisitos.trim()) {
        return [];
    }

    const texto = textoRequisitos.replace(/[()]/g, '');
    const elementos = texto.split(/[,/]/).map((e) => e.trim()).filter(Boolean);
    const codigos = elementos.filter((elem) => elem !== 'AUTOR' && !elem.startsWith('CR'));
    const opciones = getOpciones();
    const catalogoEquivalentes = opciones.considerarEquivalentesAprobados ? (window.datosCarrera?.catalogoEquivalentes || {}) : {};

    return codigos.map((codigo) => {
        const equivalentes = catalogoEquivalentes[codigo] || [];
        return Array.from(new Set([codigo, ...equivalentes])).filter(Boolean);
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
    document.querySelectorAll('.ramo-bloque, .pool-item').forEach((itemEl) => {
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
    codigos.forEach((codigo) => {
        document.querySelectorAll(`.ramo-bloque[data-codigo="${codigo}"], .pool-item[data-codigo="${codigo}"]`).forEach((el) => {
            el.classList.add(clase);
        });
    });
}

function marcarRamosRequeridosDesdeInfo(codigoBase, requisitosTexto = '') {
    const grupos = parsearRequisitosConEquivalencias(requisitosTexto);
    if (grupos.length) {
        const codigosParaMarcar = new Set();

        grupos.forEach((grupo) => {
            grupo.forEach((codigo) => {
                codigosParaMarcar.add(codigo);
                const plantillas = encontrarPlantillasConRamo(codigo, estadoGlobal.ramosElectivos, window.datosCarrera);
                plantillas.forEach((codigoPlantilla) => codigosParaMarcar.add(codigoPlantilla));
            });
        });

        marcarCodigosEnMallaYPool(codigosParaMarcar, 'requerido');
    }

    const opciones = getOpciones();
    if (opciones.mostrarRamosQueAbre) {
        const codigosQueAbre = obtenerRamosQueAbre(codigoBase);
        marcarCodigosEnMallaYPool(codigosQueAbre, 'abre');
    }
    dibujarFlechas(codigoBase);
}

function limpiarRamosRequeridos() {
    document.querySelectorAll('.ramo-bloque.requerido, .pool-item.requerido').forEach((el) => {
        el.classList.remove('requerido');
    });
    document.querySelectorAll('.ramo-bloque.abre, .pool-item.abre').forEach((el) => {
        el.classList.remove('abre');
    });
    borrarFlechas();
}

function renderPoolRamosFueraMalla() {
    const contenedor = document.getElementById('pool-ramos-fuera-lista');
    if (!contenedor) return;

    contenedor.innerHTML = '';
    const items = obtenerRamosFueraMallaOrdenados();

    if (!items.length) {
        const vacio = document.createElement('p');
        vacio.className = 'pool-vacio';
        vacio.textContent = 'No hay ramos fuera de malla agregados.';
        contenedor.appendChild(vacio);
        return;
    }

    const disponibilidad = obtenerDisponibilidadPool(items);
    const opciones = getOpciones();

    items.forEach((item) => {
        const codigo = item.codigo;
        const enGenerador = estadoGlobal.ramosEnGenerador.find((r) => r.codigo === codigo);
        const yaTomado = !!enGenerador && Number(enGenerador.semestre || 0) < Number(estadoGlobal.semestreActual || 1);
        const disponible = disponibilidad.disponibles.has(codigo) || !disponibilidad.bloqueados.has(codigo);

        const fila = document.createElement('div');
        fila.className = 'pool-item';
        fila.dataset.codigo = codigo;
        fila.dataset.nombre = item.nombre || codigo;
        fila.dataset.creditos = String(Number(item.creditos || 0));
        fila.dataset.requisitos = item.requisitos || '';
        fila.dataset.equivalencias = item.equivalencias || '';
        fila.dataset.nota = item.nota || '';

        if (isModoInfoActivo()) {
            fila.classList.add('modo-info');
        }

        if (yaTomado) {
            fila.classList.add('tomado');
        } else if (disponible) {
            fila.classList.add('disponible');
        } else {
            fila.classList.add('bloqueado');
        }

        if (enGenerador && !yaTomado) {
            fila.classList.add('seleccionado');
        }

        fila.addEventListener('click', () => {
            if (isModoInfoActivo()) {
                mostrarInfoRamoDesdeDatos(item);
                return;
            }

            if (fueConElDedo()) {
                abrirFicha({
                    ramoEl: fila,
                    ...item,
                    abre: opciones.mostrarRamosQueAbre ? [...obtenerRamosQueAbre(codigo)] : [],
                    nombreDe: nombreDeCodigo,
                    alCerrar: limpiarRamosRequeridos,
                    ...accionesDeRamo({
                        semestre: enGenerador?.semestre,
                        etiqueta: formatearSemestreEtiqueta(enGenerador?.semestre),
                        semestreActual: estadoGlobal.semestreActual,
                        bloqueado: !disponible,
                        permitirBloqueados: opciones.permitirSeleccionarBloqueados,
                        alternar: () => (enGenerador?.semestre === estadoGlobal.semestreActual
                            ? quitarRamosDelPlan([codigo])
                            : agregarRamoFueraMallaASemestreActual(codigo)),
                        verMas: () => mostrarInfoRamoDesdeDatos(item)
                    })
                });
                marcarRamosRequeridosDesdeInfo(codigo, item.requisitos || '');
                return;
            }

            if (!enGenerador && !disponible && !opciones.permitirSeleccionarBloqueados) {
                return;
            }

            agregarRamoFueraMallaASemestreActual(item.codigo);
        });

        fila.addEventListener('mouseenter', () => {
            if (!isModoInfoActivo()) {
                return;
            }
            marcarRamosRequeridosDesdeInfo(codigo, item.requisitos || '');
        });

        fila.addEventListener('mouseleave', () => {
            if (!isModoInfoActivo()) {
                return;
            }
            limpiarRamosRequeridos();
        });

        const main = document.createElement('div');
        main.className = 'pool-item-main';
        main.innerHTML = `<strong>${item.codigo}</strong><p>${item.nombre}</p><span class="creditos">${Number(item.creditos || 0)} cr</span>`;

        const acciones = document.createElement('div');
        acciones.className = 'pool-acciones';

        const btnQuitar = document.createElement('button');
        btnQuitar.type = 'button';
        btnQuitar.textContent = '🗑';
        btnQuitar.title = 'Quitar del pool';
        btnQuitar.setAttribute('aria-label', 'Quitar del pool');
        btnQuitar.addEventListener('click', (event) => {
            event.stopPropagation();
            quitarRamoFueraMalla(item.codigo, { quitarDelGenerador: true });
        });

        acciones.append(btnQuitar);
        fila.append(main, acciones);
        contenedor.appendChild(fila);
    });
}

function quitarRamoFueraMalla(codigo, opciones = {}) {
    const { quitarDelGenerador = false } = opciones;
    const indice = (estadoGlobal.ramosFueraMalla || []).findIndex((ramo) => ramo.codigo === codigo);
    if (indice < 0) return false;

    const copia = copiarPlan();
    estadoGlobal.ramosFueraMalla.splice(indice, 1);

    if (quitarDelGenerador) {
        quitarRamosDelPlan([codigo], copia);
    }

    guardarRamosFueraMalla();
    cargarRamosEnGenerador();
    actualizarEstadosRamos();
    return true;
}

function agregarRamoFueraMallaASemestreActual(codigo) {
    const ramo = (estadoGlobal.ramosFueraMalla || []).find((item) => item.codigo === codigo);
    if (!ramo) return;

    const existente = estadoGlobal.ramosEnGenerador.find((r) => r.codigo === codigo);
    if (existente) {
        existente.semestre = estadoGlobal.semestreActual;
    } else {
        estadoGlobal.ramosEnGenerador.push({
            nombre: ramo.nombre,
            codigo: ramo.codigo,
            semestre: estadoGlobal.semestreActual,
            creditos: Number(ramo.creditos || 0),
            fueraMalla: true
        });
    }

    if (!estadoGlobal.ramosSeleccionados.some(r => r.codigo === codigo)) {
        estadoGlobal.ramosSeleccionados.push({ nombre: ramo.nombre, codigo: ramo.codigo });
    }

    guardarRamosSeleccionados();
    guardarRamosEnGenerador();
    actualizarEstadosRamos();
}

function agregarRamoFueraMallaDesdeCatalogo(codigo) {
    const catalogo = window.datosCarrera?.catalogo || {};
    const info = catalogo[codigo];
    if (!info) {
        return false;
    }

    if (codigoExisteEnMalla(codigo)) {
        return false;
    }

    if ((estadoGlobal.ramosFueraMalla || []).some((ramo) => ramo.codigo === codigo)) {
        return false;
    }

    estadoGlobal.ramosFueraMalla.push({
        codigo,
        nombre: info.nombre || codigo,
        creditos: Number(info.creditos || 0),
        requisitos: info.requisitos || '',
        equivalencias: info.equivalencias || '',
        estaciones: Array.isArray(info.estaciones) ? info.estaciones : [],
        ultimo_anio: Number(info.ultimo_anio || 0),
        nota: info.nota || ''
    });

    guardarRamosFueraMalla();
    cargarRamosEnGenerador();
    return true;
}

export function consumirRamoFueraMallaPorElectivo(codigo) {
    // El ramo sigue en el plan si ya estaba: solo deja de ser "fuera de malla".
    return quitarRamoFueraMalla(codigo);
}

export function abrirModalAgregarRamoFueraMalla() {
    const anterior = document.getElementById('modal-catalogo-fuera');
    if (anterior) anterior.remove();

    const modal = document.createElement('div');
    modal.id = 'modal-catalogo-fuera';
    modal.className = 'modal-overlay';
    modal.innerHTML = `
      <div class="modal-contenido modal-catalogo-fuera">
        <div class="modal-header">
          <h3>Agregar ramo fuera de malla</h3>
          <button class="modal-cerrar" aria-label="Cerrar">✕</button>
        </div>
        <input type="text" class="electivos-busca" placeholder="Busca por código o nombre...">
                <button type="button" class="filtros-toggle-btn" aria-expanded="false">⚙ Filtros</button>
        <div class="electivos-filtros">
          <label id="filtro-no-disponibles-pool"><input type="checkbox" id="chk-no-disponibles-pool"> Ocultar ramos no disponibles</label>
          <label id="filtro-descontinuados-pool"><input type="checkbox" id="chk-descontinuados-pool"> Ocultar ramos descontinuados y cursos validados</label>
        </div>
                <div class="catalogo-fuera-lista electivos-lista"></div>
      </div>
    `;
    document.body.appendChild(modal);

    const input = modal.querySelector('.electivos-busca');
    const lista = modal.querySelector('.catalogo-fuera-lista');
    const chkNoDisponibles = modal.querySelector('#chk-no-disponibles-pool');
    const chkDescontinuados = modal.querySelector('#chk-descontinuados-pool');
    const btnToggleFiltros = modal.querySelector('.filtros-toggle-btn');
    const contenedorFiltros = modal.querySelector('.electivos-filtros');
    const filtroNoDisponibles = modal.querySelector('#filtro-no-disponibles-pool');
    const filtroDescontinuados = modal.querySelector('#filtro-descontinuados-pool');
    const catalogo = window.datosCarrera?.catalogo || {};
    const entradas = Object.entries(catalogo).map(([codigo, info]) => ({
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
            const enMalla = codigoExisteEnMalla(item.codigo);
            const enPool = (estadoGlobal.ramosFueraMalla || []).some((ramo) => ramo.codigo === item.codigo);
            const noDisponible = enMalla || enPool;
            const descontinuado = !item.ultimoAnio || (anioActual - item.ultimoAnio > 2);

            if (termino) {
                const match = quitarTildes(item.codigo.toLowerCase()).includes(termino) ||
                    quitarTildes(item.nombre.toLowerCase()).includes(termino);
                if (!match) return false;
            }

            if (chkNoDisponibles.checked && noDisponible) return false;
            if (chkDescontinuados.checked && descontinuado) return false;
            return true;
        });

        const visibles = base;
        lista.innerHTML = '';

        if (!visibles.length) {
            const vacio = document.createElement('p');
            vacio.className = 'pool-vacio';
            vacio.textContent = 'No se encontraron ramos para ese filtro.';
            lista.appendChild(vacio);
            return;
        }

        visibles.forEach((item) => {
            const fila = document.createElement('div');
            fila.className = 'electivo-item';

            fila.innerHTML = `<strong>${item.codigo}</strong><p>${item.nombre}</p><span class="creditos">${item.creditos} cr</span>`;

            const enMalla = codigoExisteEnMalla(item.codigo);
            const enPool = (estadoGlobal.ramosFueraMalla || []).some((ramo) => ramo.codigo === item.codigo);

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
    engancharCierrePorFondo(modal, () => {
        cleanupFiltros();
        modal.remove();
    });

    render();
}
