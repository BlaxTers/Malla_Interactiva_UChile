import { cargarCarrerasPorCategoria, cargarDatosCarrera } from './dataLoader.js';
import { verificarRequisitos } from './requisitos.js';
import { expandirRamosAprobadosConPlantillasEspeciales, encontrarPlantillasConRamo } from './utils.js';
import { getOpciones, initMenuOpciones } from './opciones.js';

const CONFIGS_KEY = 'multimalla_configs_v1';

const estado = {
    primera: null,
    segunda: null,
    carreras: {},
    porCodigo: new Map(),
    semestreActual: 1,
    maxSemestre: 1,
    split: 50,
    seleccionados: new Map(),
    detalle1: null,
    detalle2: null,
    catalogoEquivalentes: {}
};

const slotsContainer = document.getElementById('slots-seleccion');
const carrerasContainer = document.getElementById('carreras-contenedor');
const continuarBtn = document.getElementById('continuar-btn');
const statusMsg = document.getElementById('multimalla-status');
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
const toggleGeneradorBtn = document.getElementById('toggle-generador');
const generadorMallaPanel = document.getElementById('generador-malla-mm');
const guardarConfigBtn = document.getElementById('guardar-config-btn');
const resetearConfigBtn = document.getElementById('resetear-config-btn');
const toggleInfoBtn = document.getElementById('toggle-ramo-info');
const modalSemestres = document.getElementById('modal-semestres-mm');
const listaSemestres = document.getElementById('lista-semestres-mm');
const cerrarModalSemestresBtn = document.getElementById('cerrar-modal-semestres-mm');

let modoInfoActivo = false;

function aRomano(numero) {
    const romanos = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV'];
    return romanos[numero] || String(numero);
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
            semestre: Number(info.semestre || 1),
            requisitos: '',
            equivalencias: '',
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
        semestre: Number(ramo.semestre || 1),
        requisitos: ramo.requisitos || '',
        equivalencias: ramo.equivalencias || '',
        estaciones: Array.isArray(ramo.estaciones) ? ramo.estaciones : [],
        ultimo_anio: Number(ramo.ultimo_anio || 0),
        es_electivo: false,
        nota: ''
    }));

    return [...obligatorios, ...obtenerPlantillasElectivos(configElectivos)];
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
            statusMsg.textContent = 'Selecciona una carrera desde el listado.';
            return;
        }

        estado[clave] = null;
        statusMsg.textContent = `${titulo} deseleccionada.`;
        renderSeleccion();
        pintarSeleccionCarreras();
    });

    return button;
}

function renderSeleccion() {
    slotsContainer.innerHTML = '';
    slotsContainer.append(
        crearSlot('Primera carrera', estado.primera, 'primera'),
        crearSlot('Segunda carrera', estado.segunda, 'segunda')
    );

    continuarBtn.disabled = !(estado.primera && estado.segunda);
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

function irPaso2(configId = '') {
    if (!estado.primera || !estado.segunda) {
        return;
    }

    const params = new URLSearchParams({
        paso: '2',
        carrera1: estado.primera.carr_codigo,
        carrera2: estado.segunda.carr_codigo
    });

    if (configId) {
        params.set('config', configId);
    }

    window.location.search = params.toString();
}

function obtenerSemestres(detalle1, detalle2) {
    const semestres = new Set();
    detalle1.ramos.forEach((r) => semestres.add(Number(r.semestre || 1)));
    detalle2.ramos.forEach((r) => semestres.add(Number(r.semestre || 1)));
    return [...semestres].sort((a, b) => a - b);
}

function renderMalla(container, detalle, lado, semestres) {
    container.innerHTML = '';

    for (const semestre of semestres) {
        const row = document.createElement('div');
        row.className = 'semestre-row';

        const header = document.createElement('div');
        header.className = 'semestre-row-header';
        header.textContent = `Semestre ${aRomano(semestre)}`;
        header.dataset.semestre = String(semestre);
        header.dataset.lado = lado;
        header.title = `Seleccionar/deseleccionar ramos de ${header.textContent}`;
        header.addEventListener('click', () => toggleSeleccionSemestrePanel(lado, semestre));
        header.addEventListener('mouseenter', () => previsualizarSemestrePanel(lado, semestre));
        header.addEventListener('mouseleave', limpiarPreviewSemestrePanel);

        const ramosRow = document.createElement('div');
        ramosRow.className = 'ramos-row';

        const ramosSem = detalle.ramos.filter((r) => Number(r.semestre) === semestre);
        if (!ramosSem.length) {
            const vacio = document.createElement('span');
            vacio.className = 'slot-titulo';
            vacio.textContent = 'Sin ramos en este semestre';
            ramosRow.appendChild(vacio);
        }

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
            chip.dataset.estaciones = (ramo.estaciones || []).join(',');
            chip.dataset.nota = ramo.nota || '';
            chip.title = ramo.requisitos ? `Requisitos: ${ramo.requisitos}` : 'Sin requisitos';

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

            chip.addEventListener('click', () => toggleSeleccionRamo(ramo));
            chip.addEventListener('mouseenter', () => marcarRamosRequeridos(chip));
            chip.addEventListener('mouseleave', limpiarRamosRequeridos);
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
                semestre: estado.semestreActual
            });
        });
    } else if (accion === 'deseleccionar') {
        codigos.forEach((codigo) => {
            const item = estado.seleccionados.get(codigo);
            if (item && item.semestre === estado.semestreActual) {
                estado.seleccionados.delete(codigo);
            }
        });
    }

    renderEstadoSeleccion();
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

function calcularEstadoAlumno() {
    const aprobadosBase = [];

    for (const item of estado.seleccionados.values()) {
        if (item.semestre < estado.semestreActual) {
            aprobadosBase.push(item.codigo);
        }
    }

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
    let creditos = 0;

    for (const codigo of aprobados) {
        const ramo = estado.detalle1?.todosLosRamos?.[codigo] || estado.detalle2?.todosLosRamos?.[codigo];
        if (ramo) {
            creditos += Number(ramo.creditos || 0);
        }
    }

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
    document.querySelectorAll('.ramo-chip').forEach((chip) => {
        const codigoObjetivo = chip.dataset.codigo;
        if (!codigoObjetivo || codigoObjetivo === codigoRamo) {
            return;
        }

        const codigosReq = extraerCodigosRequisito(chip.dataset.requisitos || '');
        if (codigosReq.includes(codigoRamo)) {
            codigosAbiertos.add(codigoObjetivo);
        }
    });

    return codigosAbiertos;
}

function marcarRamosRequeridos(chip) {
    const grupos = parsearRequisitosConEquivalencias(chip.dataset.requisitos || '');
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

        for (const codigo of codigosParaMarcar) {
            document.querySelectorAll(`.ramo-chip[data-codigo="${codigo}"]`).forEach((el) => {
                el.classList.add('requerido');
            });
        }
    }

    const opciones = getOpciones();
    if (opciones.mostrarRamosQueAbre) {
        const codigoActual = chip.dataset.codigo;
        const codigosQueAbre = obtenerRamosQueAbre(codigoActual);
        for (const codigo of codigosQueAbre) {
            document.querySelectorAll(`.ramo-chip[data-codigo="${codigo}"]`).forEach((el) => {
                el.classList.add('abre');
            });
        }
    }
}

function limpiarRamosRequeridos() {
    document.querySelectorAll('.ramo-chip.requerido').forEach((el) => {
        el.classList.remove('requerido');
    });
    document.querySelectorAll('.ramo-chip.abre').forEach((el) => {
        el.classList.remove('abre');
    });
}

function getDisponibilidad(detalle) {
    const opciones = getOpciones();
    const catalogoAplicado = opciones.considerarEquivalentesAprobados ? (estado.catalogoEquivalentes || {}) : {};
    const estadoAlumno = calcularEstadoAlumno();
    const { disponibles, bloqueados } = verificarRequisitos(
        estadoAlumno.aprobados,
        estadoAlumno.creditos,
        detalle.todosLosRamos,
        catalogoAplicado
    );

    return {
        disponibles: new Set(disponibles),
        bloqueados: new Set(bloqueados)
    };
}

function toggleSeleccionRamo(ramo) {
    if (modoInfoActivo) {
        mostrarInfoRamoDesdeCodigo(ramo.codigo);
        return;
    }

    const actual = estado.seleccionados.get(ramo.codigo);

    if (actual && actual.semestre < estado.semestreActual) {
        return;
    }

    const disp1 = getDisponibilidad(estado.detalle1);
    const disp2 = getDisponibilidad(estado.detalle2);
    const disponible = disp1.disponibles.has(ramo.codigo) || disp2.disponibles.has(ramo.codigo);
    const opciones = getOpciones();

    if (!actual && !disponible && !opciones.permitirSeleccionarBloqueados) {
        return;
    }

    if (!actual) {
        estado.seleccionados.set(ramo.codigo, {
            codigo: ramo.codigo,
            nombre: ramo.nombre,
            creditos: Number(ramo.creditos || 0),
            semestre: estado.semestreActual
        });
    } else if (actual.semestre > estado.semestreActual) {
        actual.semestre = estado.semestreActual;
    } else {
        estado.seleccionados.delete(ramo.codigo);
    }

    renderEstadoSeleccion();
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
                <div class="info-fila"><span class="info-label">Nombre:</span><span id="modal-info-mm-nombre" class="info-valor"></span></div>
                <div class="info-fila"><span class="info-label">Créditos:</span><span id="modal-info-mm-creditos" class="info-valor"></span></div>
                <div class="info-fila" id="fila-info-mm-requisitos"><span class="info-label">Requisitos:</span><span id="modal-info-mm-requisitos" class="info-valor"></span></div>
                <div class="info-fila" id="fila-info-mm-equivalencias"><span class="info-label">Equivalencias:</span><span id="modal-info-mm-equivalencias" class="info-valor"></span></div>
                <div class="info-fila" id="fila-info-mm-nota"><span class="info-label">Nota:</span><span id="modal-info-mm-nota" class="info-valor"></span></div>
            </div>
        </div>
    `;

    document.body.appendChild(modal);

    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            cerrarModalInfoMultimalla();
        }
    });

    document.getElementById('cerrar-modal-info-mm')?.addEventListener('click', cerrarModalInfoMultimalla);
}

function abrirModalInfoMultimalla(info) {
    const modal = document.getElementById('modal-info-multimalla');
    if (!modal) {
        return;
    }

    document.getElementById('modal-info-mm-codigo').textContent = info.codigo || '-';
    document.getElementById('modal-info-mm-nombre').textContent = info.nombre || '-';
    document.getElementById('modal-info-mm-creditos').textContent = `${info.creditos || 0} créditos`;

    const filaRequisitos = document.getElementById('fila-info-mm-requisitos');
    const filaEquivalencias = document.getElementById('fila-info-mm-equivalencias');
    const filaNota = document.getElementById('fila-info-mm-nota');

    if (info.requisitos) {
        filaRequisitos.style.display = 'flex';
        document.getElementById('modal-info-mm-requisitos').textContent = info.requisitos;
    } else {
        filaRequisitos.style.display = 'none';
    }

    if (info.equivalencias) {
        filaEquivalencias.style.display = 'flex';
        document.getElementById('modal-info-mm-equivalencias').textContent = info.equivalencias;
    } else {
        filaEquivalencias.style.display = 'none';
    }

    if (info.nota) {
        filaNota.style.display = 'flex';
        document.getElementById('modal-info-mm-nota').textContent = info.nota;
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

function mostrarInfoRamoDesdeCodigo(codigo) {
    const chip = document.querySelector(`.ramo-chip[data-codigo="${codigo}"]`);
    if (!chip) {
        return;
    }

    abrirModalInfoMultimalla({
        codigo: chip.dataset.codigo,
        nombre: chip.dataset.nombre,
        creditos: chip.dataset.creditos,
        requisitos: chip.dataset.requisitos,
        equivalencias: chip.dataset.equivalencias,
        nota: chip.dataset.nota
    });
}

function actualizarModoInfoVisual() {
    for (const chip of document.querySelectorAll('.ramo-chip')) {
        chip.classList.toggle('modo-info', modoInfoActivo);
    }
}

function toggleModoInfo() {
    modoInfoActivo = !modoInfoActivo;
    if (toggleInfoBtn) {
        toggleInfoBtn.textContent = modoInfoActivo ? 'Salir del modo información' : 'Modo información';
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

    const semestres = [...new Set([...estado.seleccionados.values()].map((r) => r.semestre))].sort((a, b) => a - b);
    if (!semestres.length) {
        listaSemestres.innerHTML = '<p>No hay semestres con ramos.</p>';
    } else {
        semestres.forEach((sem) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.textContent = `Semestre ${sem}`;
            btn.addEventListener('click', () => {
                estado.semestreActual = sem;
                cerrarModalSemestres();
                renderEstadoSeleccion();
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

function renderEstadoSeleccion() {
    const disp1 = getDisponibilidad(estado.detalle1);
    const disp2 = getDisponibilidad(estado.detalle2);

    for (const chip of document.querySelectorAll('.ramo-chip')) {
        const codigo = chip.dataset.codigo;
        const seleccionado = estado.seleccionados.get(codigo);

        chip.classList.remove('selected', 'tomado', 'disponible', 'bloqueado');

        if (seleccionado) {
            if (seleccionado.semestre < estado.semestreActual) {
                chip.classList.add('tomado');
            } else if (seleccionado.semestre === estado.semestreActual) {
                chip.classList.add('selected');
            } else {
                chip.classList.add('disponible');
            }
            continue;
        }

        const enIzq = chip.dataset.lado === 'c1';
        const disp = enIzq ? disp1 : disp2;

        if (disp.disponibles.has(codigo)) {
            chip.classList.add('disponible');
        } else if (disp.bloqueados.has(codigo)) {
            chip.classList.add('bloqueado');
        }
    }

    generadorSemestreTexto.textContent = `Seleccione los ramos del semestre ${estado.semestreActual}:`;
    if (generadorCentro) {
        generadorCentro.textContent = 'Seleccionar Semestre';
        generadorCentro.disabled = false;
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

    for (const item of seleccionSem) {
        creditos += Number(item.creditos || 0);

        const contenedor = document.createElement('div');
        contenedor.className = 'ramo-en-generador-contenido';

        const row = document.createElement('div');
        row.className = 'ramo-en-generador';
        row.textContent = item.nombre;
        row.title = `${item.nombre} (${item.codigo})`;
        row.addEventListener('click', () => {
            estado.seleccionados.delete(item.codigo);
            renderEstadoSeleccion();
        });

        contenedor.appendChild(row);
        generadorLista.appendChild(contenedor);
    }

    generadorCreditos.textContent = `Créditos del semestre: ${creditos}`;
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

    const n = Math.max(filasIzq.length, filasDer.length);
    for (let i = 0; i < n; i++) {
        const izq = filasIzq[i];
        const der = filasDer[i];
        if (!izq || !der) continue;
        izq.style.minHeight = '0px';
        der.style.minHeight = '0px';
        const maxH = Math.max(izq.offsetHeight, der.offsetHeight);
        izq.style.minHeight = `${maxH}px`;
        der.style.minHeight = `${maxH}px`;
    }
}

function initSplitDrag() {
    if (!splitDivider || !splitContainer) {
        return;
    }

    let dragging = false;

    const mover = (clientX) => {
        const rect = splitContainer.getBoundingClientRect();
        if (!rect.width) return;
        const relativo = clientX - rect.left;
        const porcentaje = (relativo / rect.width) * 100;
        aplicarSplit(porcentaje);
    };

    splitDivider.addEventListener('pointerdown', (e) => {
        dragging = true;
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
    };

    splitDivider.addEventListener('pointerup', detener);
    splitDivider.addEventListener('pointercancel', detener);
}

function getConfigsGuardadas() {
    try {
        return JSON.parse(localStorage.getItem(CONFIGS_KEY) || '[]');
    } catch {
        return [];
    }
}

function setConfigsGuardadas(configs) {
    localStorage.setItem(CONFIGS_KEY, JSON.stringify(configs));
}

function guardarConfiguracionActual() {
    if (!estado.primera || !estado.segunda) {
        return;
    }

    const config = {
        id: String(Date.now()),
        titulo: `${estado.primera.nombre} + ${estado.segunda.nombre}`,
        carrera1: estado.primera.carr_codigo,
        carrera2: estado.segunda.carr_codigo,
        split: estado.split,
        semestreActual: estado.semestreActual,
        seleccionados: [...estado.seleccionados.values()],
        actualizadoEn: new Date().toISOString()
    };

    const configs = getConfigsGuardadas();
    const idx = configs.findIndex((c) => c.titulo === config.titulo);
    if (idx >= 0) {
        configs[idx] = config;
    } else {
        configs.unshift(config);
    }

    setConfigsGuardadas(configs);
    statusMsg.textContent = `Configuración guardada: ${config.titulo}`;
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
                statusMsg.textContent = 'No se pudieron encontrar las carreras de esta configuración.';
                return;
            }

            estado.primera = carrera1;
            estado.segunda = carrera2;
            renderSeleccion();
            pintarSeleccionCarreras();
            cerrarModalCargar();
            irPaso2(config.id);
        });

        acciones.appendChild(btnCargar);
        item.append(titulo, acciones);
        listaConfigs.appendChild(item);
    }
}

async function mostrarPaso2(codigo1, codigo2, configId = '') {
    const carrera1 = estado.porCodigo.get(codigo1);
    const carrera2 = estado.porCodigo.get(codigo2);

    if (!carrera1 || !carrera2) {
        statusMsg.textContent = 'No se pudieron recuperar las carreras seleccionadas.';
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

    const semestres = obtenerSemestres(estado.detalle1, estado.detalle2);
    estado.maxSemestre = semestres[semestres.length - 1] || 1;
    estado.semestreActual = 1;
    estado.seleccionados = new Map();

    menuView.classList.add('hidden');
    paso2View.classList.remove('hidden');

    mallaIzquierdaTitulo.textContent = estado.detalle1.carrera.nombre;
    mallaDerechaTitulo.textContent = estado.detalle2.carrera.nombre;

    renderMalla(mallaIzquierda, estado.detalle1, 'c1', semestres);
    renderMalla(mallaDerecha, estado.detalle2, 'c2', semestres);

    aplicarSplit(50);

    if (configId) {
        const config = getConfigsGuardadas().find((c) => c.id === configId);
        if (config && config.carrera1 === carrera1.carr_codigo && config.carrera2 === carrera2.carr_codigo) {
            estado.split = Number(config.split || 50);
            estado.semestreActual = Number(config.semestreActual || 1);
            estado.seleccionados = new Map((config.seleccionados || []).map((s) => [s.codigo, s]));
            aplicarSplit(estado.split);
        }
    }

    renderEstadoSeleccion();
    requestAnimationFrame(alinearFilasSemestres);
}

function bindEventos() {
    continuarBtn.addEventListener('click', () => irPaso2());

    volverMenuBtn?.addEventListener('click', () => {
        window.location.href = 'multimalla.html';
    });

    abrirCargarBtn?.addEventListener('click', abrirModalCargar);
    cerrarCargarBtn?.addEventListener('click', cerrarModalCargar);
    modalCargar?.addEventListener('click', (e) => {
        if (e.target === modalCargar) {
            cerrarModalCargar();
        }
    });

    generadorAnterior?.addEventListener('click', () => {
        estado.semestreActual = Math.max(1, estado.semestreActual - 1);
        renderEstadoSeleccion();
    });

    generadorCentro?.addEventListener('click', abrirModalSemestres);

    generadorSiguiente?.addEventListener('click', () => {
        estado.semestreActual = Math.min(estado.maxSemestre, estado.semestreActual + 1);
        renderEstadoSeleccion();
    });

    cerrarModalSemestresBtn?.addEventListener('click', cerrarModalSemestres);
    modalSemestres?.addEventListener('click', (e) => {
        if (e.target === modalSemestres) {
            cerrarModalSemestres();
        }
    });

    toggleGeneradorBtn?.addEventListener('click', toggleGenerador);

    guardarConfigBtn?.addEventListener('click', guardarConfiguracionActual);

    resetearConfigBtn?.addEventListener('click', () => {
        estado.seleccionados.clear();
        estado.semestreActual = 1;
        renderEstadoSeleccion();
    });

    toggleInfoBtn?.addEventListener('click', toggleModoInfo);

    window.addEventListener('resize', () => {
        alinearFilasSemestres();
    });
}

async function init() {
    try {
        initMenuOpciones();

        estado.carreras = await cargarCarrerasPorCategoria();

        for (const categoria in estado.carreras) {
            for (const carrera of estado.carreras[categoria]) {
                estado.porCodigo.set(carrera.carr_codigo, carrera);
            }
        }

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
    } catch (error) {
        console.error(error);
        statusMsg.textContent = 'Error al cargar la multi-malla. Recarga la página.';
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
