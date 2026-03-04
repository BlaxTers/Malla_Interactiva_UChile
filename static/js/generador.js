import { estadoGlobal, guardarRamosSeleccionados, guardarRamosEnGenerador, guardarRamosFueraMalla } from './estado.js';
import { actualizarEstadosRamos } from './seleccion.js';
import { limpiarYReordenarGenerador, actualizarCreditosSemestre } from './botones.js';
import { quitarTildes } from './utils.js';

const FILTROS_GLOBALES_KEY = 'malla_filtros_global_v1';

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
    localStorage.setItem(FILTROS_GLOBALES_KEY, JSON.stringify({ ...actual, ...parcial }));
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

    const ramoContenido = crearRamoGenerador(nombre, codigo, () => {
        // Prevenir eliminación si el ramo es de un semestre anterior (tomado)
        const ramoEnGenerador = estadoGlobal.ramosEnGenerador.find(r => r.codigo === codigo);
        if (ramoEnGenerador && ramoEnGenerador.semestre < estadoGlobal.semestreActual) {
            // Si se elimina un ramo de un semestre anterior, limpiar y reordenar generador
            estadoGlobal.ramosSeleccionados = estadoGlobal.ramosSeleccionados.filter(r => r.codigo !== codigo);
            estadoGlobal.ramosEnGenerador = estadoGlobal.ramosEnGenerador.filter(r => r.codigo !== codigo);
            guardarRamosSeleccionados();
            guardarRamosEnGenerador();
            limpiarYReordenarGenerador();
            actualizarCreditosSemestre();
            return;
        }

        const ramoMalla = document.querySelector(`.ramo-bloque[data-codigo="${codigo}"]`);
        if (ramoMalla) ramoMalla.classList.remove("seleccionado");

        estadoGlobal.ramosSeleccionados = estadoGlobal.ramosSeleccionados.filter(r => r.codigo !== codigo);
        estadoGlobal.ramosEnGenerador = estadoGlobal.ramosEnGenerador.filter(r => r.codigo !== codigo);
        guardarRamosSeleccionados();
        guardarRamosEnGenerador(); // Revisar esta dependencia circular media extraña, seguramente con await se soluciona pero quiero evitarlo
        actualizarEstadosRamos();
        actualizarCreditosSemestre();
        ramoContenido.remove();
    });

    semestreDiv.appendChild(ramoContenido);
};

// Carga los ramos en el generador
export const cargarRamosEnGenerador = () => {
    const semestreRamos = document.querySelector(".semestre-ramos");
    semestreRamos.innerHTML = '';
    const { ramosEnGenerador, semestreActual } = estadoGlobal;
    ramosEnGenerador
        .filter(r => r.semestre == semestreActual)
        .forEach(r => cargarUnRamoEnGenerador(r.nombre, r.codigo, r.semestre));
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

    items.forEach((item) => {
        const fila = document.createElement('div');
        fila.className = 'pool-item';

        const main = document.createElement('div');
        main.className = 'pool-item-main';
        main.innerHTML = `<strong>${item.codigo}</strong><p>${item.nombre}</p><span class="creditos">${Number(item.creditos || 0)} cr</span>`;

        const acciones = document.createElement('div');
        acciones.className = 'pool-acciones';

        const btnAgregar = document.createElement('button');
        btnAgregar.type = 'button';
        btnAgregar.className = 'btn-agregar-pool';
        btnAgregar.innerHTML = '<span class="btn-plus">+</span>';
        btnAgregar.title = 'Agregar al semestre actual';
        btnAgregar.setAttribute('aria-label', 'Agregar al semestre actual');
        btnAgregar.addEventListener('click', () => agregarRamoFueraMallaASemestreActual(item.codigo));

        const btnQuitar = document.createElement('button');
        btnQuitar.type = 'button';
        btnQuitar.textContent = 'Quitar';
        btnQuitar.addEventListener('click', () => {
            quitarRamoFueraMalla(item.codigo, { quitarDelGenerador: true });
        });

        acciones.append(btnAgregar, btnQuitar);
        fila.append(main, acciones);
        contenedor.appendChild(fila);
    });
}

function quitarRamoFueraMalla(codigo, opciones = {}) {
    const { quitarDelGenerador = false } = opciones;
    const indice = (estadoGlobal.ramosFueraMalla || []).findIndex((ramo) => ramo.codigo === codigo);
    if (indice < 0) return false;

    estadoGlobal.ramosFueraMalla.splice(indice, 1);

    if (quitarDelGenerador) {
        estadoGlobal.ramosEnGenerador = estadoGlobal.ramosEnGenerador.filter(r => r.codigo !== codigo);
        estadoGlobal.ramosSeleccionados = estadoGlobal.ramosSeleccionados.filter(r => r.codigo !== codigo);
        guardarRamosSeleccionados();
        guardarRamosEnGenerador();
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
    return quitarRamoFueraMalla(codigo, { quitarDelGenerador: true });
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

    modal.querySelector('.modal-cerrar')?.addEventListener('click', () => modal.remove());
    modal.addEventListener('click', (event) => {
        if (event.target === modal) {
            modal.remove();
        }
    });

    render();
}
