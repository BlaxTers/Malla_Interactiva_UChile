/**
 * horario.js - Horario tentativo: se eligen ramos y, de cada uno, una de las secciones que ha tenido
 * en esa época del año. Los horarios vienen de data/horarios/, que genera utils/extraer_horarios.py.
 */

import { mostrarAviso, ocultarAviso } from './avisos.js';
import { cargarCatalogo } from './dataLoader.js';
import { initGuia } from './guia.js';
import { GUIAS } from './guiaPasos.js';
import { quitarTildes } from './utils.js';

const CLAVE = 'horario_tentativo_v1';
const EPOCAS = { otono: 'otoño', primavera: 'primavera', verano: 'verano' };
const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const DIAS_FIJOS = 5; // sábado y domingo solo aparecen si hay algo
const INICIO_DIA = 8 * 60;
const FIN_DIA = 19.5 * 60;
const MAX_RESULTADOS = 8;
const COLORES = 8;
const MAX_CHOQUES = 2; // bloques que permite la opción "Hasta 2", como en la inscripción académica

const horariosPorEpoca = {};
let catalogo = {};
let datos = {};         // horarios de la época elegida: {codigo: {año: [secciones]}}
let abierto = null;     // ramo con sus secciones a la vista
let anioALaVista = null;
let estado = leerEstado();

// ----- Estado guardado -----

function epocaPorDefecto() {
    // De julio a noviembre, primavera; el resto del año, otoño
    const mes = new Date().getMonth();
    return mes >= 6 && mes <= 10 ? 'primavera' : 'otono';
}

function leerEstado() {
    let guardado = null;
    try {
        guardado = JSON.parse(localStorage.getItem(CLAVE));
    } catch {
        // Si lo guardado está dañado, se parte de cero
    }
    const ramos = {};
    for (const epoca of Object.keys(EPOCAS)) {
        const lista = guardado?.ramos?.[epoca];
        ramos[epoca] = Array.isArray(lista) ? lista.filter((r) => typeof r?.codigo === 'string') : [];
    }
    return {
        epoca: EPOCAS[guardado?.epoca] ? guardado.epoca : epocaPorDefecto(),
        mostrarControles: Boolean(guardado?.mostrarControles),
        limitarChoques: Boolean(guardado?.limitarChoques),
        ramos
    };
}

function guardarEstado() {
    ocultarAviso();
    try {
        localStorage.setItem(CLAVE, JSON.stringify(estado));
    } catch (error) {
        console.error('No se pudo guardar el horario:', error);
    }
}

const ramosElegidos = () => estado.ramos[estado.epoca];

// ----- Datos -----

async function cargarHorarios(epoca) {
    if (!horariosPorEpoca[epoca]) {
        const respuesta = await fetch(new URL(`../data/horarios/${epoca}.json`, import.meta.url));
        if (!respuesta.ok) {
            throw new Error(`No se pudo cargar ${epoca}.json (${respuesta.status})`);
        }
        horariosPorEpoca[epoca] = await respuesta.json();
    }
    return horariosPorEpoca[epoca];
}

const nombreDe = (codigo) => catalogo[codigo]?.nombre || codigo;
const aniosDe = (codigo) => Object.keys(datos[codigo] || {}).sort((a, b) => b - a);
const conHorario = (codigo, anio) => (datos[codigo]?.[anio] || []).filter((s) => s.bloques.length);
const seccionElegida = (ramo) =>
    conHorario(ramo.codigo, ramo.anio).find((s) => s.seccion === ramo.seccion) || null;

/** Días y horas de los bloques de esos tipos, en un texto que se puede comparar. */
const horasDe = (seccion, tipos) => [...new Set(
    seccion.bloques.filter(([tipo]) => tipos.includes(tipo)).map(([, dia, inicio, fin]) => `${dia} ${inicio}-${fin}`)
)].sort().join();

/**
 * En qué otros años hubo una sección con el mismo horario, sin importar su número ni el profesor.
 * Basta con que coincidan las cátedras, o la semana completa con cátedra y auxiliar intercambiados.
 * @returns {{anio: string, intercambiado: boolean}[]} Del más reciente al más antiguo
 */
function aniosConMismoHorario(codigo, anio, seccion) {
    const catedras = horasDe(seccion, ['Cátedra']);
    if (!catedras) {
        return [];
    }
    const semana = horasDe(seccion, ['Cátedra', 'Auxiliar']);
    return aniosDe(codigo).filter((otro) => otro !== anio).flatMap((otro) => {
        const secciones = conHorario(codigo, otro);
        if (secciones.some((s) => horasDe(s, ['Cátedra']) === catedras)) {
            return [{ anio: otro, intercambiado: false }];
        }
        return secciones.some((s) => horasDe(s, ['Cátedra', 'Auxiliar']) === semana)
            ? [{ anio: otro, intercambiado: true }]
            : [];
    });
}

const aMinutos = (hora) => {
    const [h, m] = hora.split(':').map(Number);
    return h * 60 + m;
};

/** "3, 4, 8-10" → conjunto de semanas. Sin texto es null: todas las semanas. */
function leerSemanas(texto) {
    if (!texto) {
        return null;
    }
    const semanas = new Set();
    for (const parte of texto.split(',')) {
        const [desde, hasta = desde] = parte.split('-').map(Number);
        for (let s = desde; s <= hasta; s++) {
            semanas.add(s);
        }
    }
    return semanas;
}

/** Bloques de una sección, listos para dibujar. */
function bloquesDe(ramo, seccion) {
    return (seccion?.bloques || []).map(([tipo, dia, inicio, fin, semanas]) => ({
        codigo: ramo.codigo,
        color: ramo.color,
        tipo,
        dia,
        inicio,
        fin,
        semanas,
        desde: aMinutos(inicio),
        hasta: aMinutos(fin)
    }));
}

const bloquesElegidos = () => ramosElegidos().flatMap((ramo) => bloquesDe(ramo, seccionElegida(ramo)));

/**
 * Los controles no cuentan: son pocas semanas y casi todos los ramos comparten el mismo bloque.
 * También marca `choca` en cada bloque.
 * @returns {{choques: Map<string, Set<string>>, total: number}} Por cada ramo, con cuáles choca, y cuántas
 * veces se topan dos bloques en la semana.
 */
function buscarChoques(bloques) {
    const choques = new Map();
    let total = 0;
    const anotar = (uno, otro) => {
        uno.choca = true;
        choques.set(uno.codigo, (choques.get(uno.codigo) || new Set()).add(otro.codigo));
    };
    const clases = bloques.filter((b) => b.tipo !== 'Control');
    clases.forEach((a, i) => clases.slice(i + 1).forEach((b) => {
        if (a.codigo === b.codigo || a.dia !== b.dia || a.desde >= b.hasta || b.desde >= a.hasta) {
            return;
        }
        const [semanasA, semanasB] = [leerSemanas(a.semanas), leerSemanas(b.semanas)];
        if (semanasA && semanasB && ![...semanasA].some((s) => semanasB.has(s))) {
            return;
        }
        anotar(a, b);
        anotar(b, a);
        total++;
    }));
    return { choques, total };
}

const enChoques = (total) => `${total} ${total === 1 ? 'choque' : 'choques'}`;

/** Cuántos choques habría con esa sección, o 0 si se puede elegir sin pasar el límite. */
function choquesDeMas(ramo, seccion) {
    if (!estado.limitarChoques) {
        return 0;
    }
    const elegidos = bloquesElegidos();
    const { total } = buscarChoques([...elegidos.filter((b) => b.codigo !== ramo.codigo), ...bloquesDe(ramo, seccion)]);
    // Si ya se pasó el límite, igual se puede cambiar a una sección que no lo empeore
    return total > MAX_CHOQUES && total > buscarChoques(elegidos).total ? total : 0;
}

/** Los bloques que se topan se ponen lado a lado: a cada uno se le asigna `columna` y `columnas`. */
function repartirColumnas(bloques) {
    let grupo = [];
    let finGrupo = 0;
    const cerrarGrupo = () => {
        const columnas = Math.max(0, ...grupo.map((b) => b.columna + 1));
        grupo.forEach((b) => { b.columnas = columnas; });
        grupo = [];
    };
    for (const bloque of [...bloques].sort((a, b) => a.desde - b.desde || b.hasta - a.hasta)) {
        if (bloque.desde >= finGrupo) {
            cerrarGrupo();
            finGrupo = 0;
        }
        const ocupadas = new Set(grupo.filter((b) => b.hasta > bloque.desde).map((b) => b.columna));
        bloque.columna = 0;
        while (ocupadas.has(bloque.columna)) {
            bloque.columna++;
        }
        grupo.push(bloque);
        finGrupo = Math.max(finGrupo, bloque.hasta);
    }
    cerrarGrupo();
}

// ----- Dibujo -----

const $ = (id) => document.getElementById(id);

function crear(etiqueta, clase = '', texto = '') {
    const el = document.createElement(etiqueta);
    if (clase) {
        el.className = clase;
    }
    if (texto) {
        el.textContent = texto;
    }
    if (etiqueta === 'button') {
        el.type = 'button';
    }
    return el;
}

const enLista = (partes) => (partes.length > 1 ? `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}` : partes.join());

/** "Cátedra: Lun y Vie 10:15–11:45". Junta los días que tienen la misma hora. */
function describirBloques(bloques) {
    const lineas = new Map();
    for (const [tipo, dia, inicio, fin, semanas] of bloques) {
        const horas = lineas.get(tipo) || new Map();
        const hora = `${inicio}–${fin}${semanas ? ` (semanas ${semanas})` : ''}`;
        horas.set(hora, [...(horas.get(hora) || []), dia.slice(0, 3)]);
        lineas.set(tipo, horas);
    }
    return [...lineas].map(([tipo, horas]) => {
        const partes = [...horas].map(([hora, dias]) => {
            return `${enLista(dias)} ${hora}`;
        });
        return `${tipo}: ${partes.join(', ')}`;
    });
}

function crearSeccion(ramo, anio, seccion) {
    const elegida = ramo.anio === anio && ramo.seccion === seccion.seccion;
    const boton = crear('button', 'horario-seccion');
    boton.setAttribute('aria-pressed', String(elegida));
    boton.dataset.foco = `seccion-${ramo.codigo}-${anio}-${seccion.seccion}`;

    const titulo = crear('strong', '', `Sección ${seccion.seccion}`);
    if (seccion.modalidad) {
        titulo.append(` · ${seccion.modalidad}`);
    }
    const encabezado = crear('span');
    encabezado.append(titulo);
    const repetido = aniosConMismoHorario(ramo.codigo, anio, seccion);
    if (repetido.length) {
        const tambien = crear('span', 'horario-repetido', ` · también en ${enLista(repetido.map((r) => r.anio))}`);
        const cruzados = repetido.filter((r) => r.intercambiado).map((r) => r.anio);
        tambien.title = 'Años en que alguna sección tuvo este mismo horario de cátedra.'
            + (cruzados.length ? `\nEn ${enLista(cruzados)}, con los mismos bloques, pero cátedra y auxiliar intercambiados.` : '');
        encabezado.append(tambien);
    }
    boton.append(encabezado, crear('span', '', seccion.profes.join(', ') || 'Sin profesor publicado'));
    describirBloques(seccion.bloques).forEach((linea) => boton.append(crear('span', 'horario-linea', linea)));
    if (seccion.nota) {
        const nota = crear('span', 'horario-nota', seccion.nota);
        nota.title = seccion.nota;
        boton.append(nota);
    }

    const deMas = elegida ? 0 : choquesDeMas(ramo, seccion);
    if (deMas) {
        boton.setAttribute('aria-disabled', 'true');
        boton.append(crear('span', 'horario-choque', `Pasa el límite: tendrías ${enChoques(deMas)}`));
    }

    boton.addEventListener('click', () => {
        if (deMas) {
            mostrarAviso({ texto: `Con esta sección tendrías ${enChoques(deMas)} y elegiste permitir hasta ${MAX_CHOQUES}`, discreto: true });
            return;
        }
        ramo.anio = elegida ? null : anio;
        ramo.seccion = elegida ? null : seccion.seccion;
        guardarEstado();
        dibujar();
    });

    // Vista previa en la semana: con el mouse, con un lápiz que se acerca sin tocar (en tablets que lo
    // detectan) o al recorrer las secciones con el teclado. Con el dedo no: tocar ya elige.
    if (!elegida) {
        const mostrar = () => mostrarPrevia(ramo, seccion);
        const ocultar = () => {
            if (boton.isConnected) {
                pintarSemana(bloquesElegidos());
            }
        };
        boton.addEventListener('pointerenter', (evento) => evento.pointerType !== 'touch' && mostrar());
        boton.addEventListener('pointerleave', (evento) => evento.pointerType !== 'touch' && ocultar());
        boton.addEventListener('focus', () => boton.matches(':focus-visible') && mostrar());
        boton.addEventListener('blur', ocultar);
    }
    return boton;
}

function crearDetalle(ramo) {
    const detalle = crear('div', 'horario-detalle');
    const anios = aniosDe(ramo.codigo);

    const pestanas = crear('div', 'horario-anios');
    pestanas.setAttribute('role', 'group');
    pestanas.setAttribute('aria-label', 'Año');
    for (const anio of anios) {
        const boton = crear('button', '', anio);
        boton.dataset.foco = `anio-${ramo.codigo}-${anio}`;
        boton.setAttribute('aria-pressed', String(anio === anioALaVista));
        boton.addEventListener('click', () => {
            anioALaVista = anio;
            dibujar();
        });
        pestanas.append(boton);
    }
    detalle.append(pestanas);

    const secciones = conHorario(ramo.codigo, anioALaVista);
    const lista = crear('div', 'horario-secciones');
    lista.dataset.lista = `${ramo.codigo}-${anioALaVista}`;
    secciones.forEach((s) => lista.append(crearSeccion(ramo, anioALaVista, s)));
    detalle.append(lista);

    const sinHorario = (datos[ramo.codigo]?.[anioALaVista] || []).length - secciones.length;
    if (sinHorario) {
        const cuantas = secciones.length ? `Otras ${sinHorario}` : 'Sus';
        detalle.append(crear('p', 'horario-tenue', sinHorario === 1
            ? `${secciones.length ? 'Otra' : 'Su'} sección no tenía horario publicado.`
            : `${cuantas} secciones no tenían horario publicado.`));
    }
    return detalle;
}

function abrirRamo(ramo) {
    abierto = ramo?.codigo || null;
    if (ramo) {
        const anios = aniosDe(ramo.codigo);
        anioALaVista = (seccionElegida(ramo) && ramo.anio)
            || anios.find((anio) => conHorario(ramo.codigo, anio).length)
            || anios[0]
            || null;
    }
}

function crearRamo(ramo, choques) {
    const { codigo } = ramo;
    const estaAbierto = abierto === codigo;
    const seccion = seccionElegida(ramo);
    const tarjeta = crear('article', 'horario-ramo');
    tarjeta.dataset.color = ramo.color;

    const cabecera = crear('div', 'horario-ramo-cabecera');
    const boton = crear('button', 'horario-ramo-boton');
    boton.dataset.foco = `ramo-${codigo}`;
    boton.setAttribute('aria-expanded', String(estaAbierto));
    boton.append(crear('strong', '', nombreDe(codigo)));

    let resumen = 'Elige una sección';
    if (!datos[codigo]) {
        resumen = `Sin datos en ${EPOCAS[estado.epoca]}`;
    } else if (!aniosDe(codigo).some((anio) => conHorario(codigo, anio).length)) {
        resumen = 'Sin horario publicado';
    } else if (seccion) {
        resumen = `Sección ${seccion.seccion} de ${ramo.anio}${seccion.profes.length ? ` · ${seccion.profes.join(', ')}` : ''}`;
    }
    boton.append(crear('span', '', `${codigo} · ${resumen}`));
    if (choques.has(codigo)) {
        boton.append(crear('span', 'horario-choque', `Choca con ${[...choques.get(codigo)].join(', ')}`));
    }
    boton.addEventListener('click', () => {
        abrirRamo(estaAbierto ? null : ramo);
        dibujar();
    });

    const quitar = crear('button', 'horario-quitar', '×');
    quitar.setAttribute('aria-label', `Quitar ${nombreDe(codigo)}`);
    quitar.addEventListener('click', () => {
        estado.ramos[estado.epoca] = ramosElegidos().filter((r) => r !== ramo);
        guardarEstado();
        dibujar();
        $('horario-buscar').focus({ preventScroll: true });
    });

    cabecera.append(boton, quitar);
    tarjeta.append(cabecera);
    if (estaAbierto && datos[codigo]) {
        tarjeta.append(crearDetalle(ramo));
    }
    return tarjeta;
}

function crearBloque(bloque, inicioDia) {
    const el = crear('button', 'horario-bloque');
    el.dataset.color = bloque.color;
    el.classList.toggle('secundario', bloque.tipo !== 'Cátedra');
    el.classList.toggle('choca', Boolean(bloque.choca));
    el.classList.toggle('previa', Boolean(bloque.previa));
    el.classList.toggle('tenue', Boolean(bloque.tenue));
    el.style.setProperty('--desde', bloque.desde - inicioDia);
    el.style.setProperty('--dura', bloque.hasta - bloque.desde);
    el.style.setProperty('--columna', bloque.columna);
    el.style.setProperty('--columnas', bloque.columnas);

    const semanas = bloque.semanas ? `, semanas ${bloque.semanas}` : '';
    el.title = `${nombreDe(bloque.codigo)} (${bloque.codigo})\n${bloque.tipo}: ${bloque.inicio}–${bloque.fin}${semanas}`
        + (bloque.choca ? '\nChoca con otro ramo' : '');
    // En pantallas chicas el bloque no alcanza a mostrar todo
    el.addEventListener('click', () => mostrarAviso({
        texto: `${nombreDe(bloque.codigo)} · ${bloque.tipo} · ${bloque.inicio}–${bloque.fin}${semanas}`,
        discreto: true
    }));

    // Si no cabe, el código se corta entre las letras y los números
    const codigo = crear('strong');
    codigo.append(...bloque.codigo.split(/(?<=^[A-Z]+)(?=\d)/).flatMap((parte, i) => (i ? [crear('wbr'), parte] : [parte])));
    el.append(
        codigo,
        crear('span', '', bloque.tipo),
        crear('span', 'horario-bloque-hora', `${bloque.inicio}–${bloque.fin}`)
    );
    return el;
}

function dibujarSemana(bloques) {
    const grilla = $('horario-grilla');
    const ultimoDia = Math.max(DIAS_FIJOS - 1, ...bloques.map((b) => DIAS.indexOf(b.dia)));
    const dias = DIAS.slice(0, ultimoDia + 1);
    const inicioDia = Math.floor(Math.min(INICIO_DIA, ...bloques.map((b) => b.desde)) / 60) * 60;
    const finDia = Math.ceil(Math.max(FIN_DIA, ...bloques.map((b) => b.hasta)) / 60) * 60;

    grilla.replaceChildren();
    grilla.style.setProperty('--dias', dias.length);
    grilla.style.setProperty('--minutos', finDia - inicioDia);

    const horas = crear('div', 'horario-horas');
    for (let m = inicioDia; m < finDia; m += 60) {
        const hora = crear('span', '', `${m / 60}:00`);
        hora.style.setProperty('--desde', m - inicioDia);
        horas.append(hora);
    }
    grilla.append(crear('div', 'horario-esquina'));
    dias.forEach((dia) => {
        const titulo = crear('div', 'horario-dia-titulo');
        const corto = crear('abbr', '', dia.slice(0, 3));
        corto.title = dia;
        titulo.append(crear('span', '', dia), corto);
        grilla.append(titulo);
    });
    grilla.append(horas);
    dias.forEach((dia) => {
        const columna = crear('div', 'horario-dia');
        columna.setAttribute('role', 'group');
        columna.setAttribute('aria-label', dia);
        const delDia = bloques.filter((b) => b.dia === dia);
        // Lo que se está por reemplazar queda detrás, sin quitarle ancho a los demás
        const detras = delDia.filter((b) => b.tenue);
        detras.forEach((b) => Object.assign(b, { columna: 0, columnas: 1 }));
        const delante = delDia.filter((b) => !b.tenue);
        repartirColumnas(delante);
        [...detras, ...delante].forEach((b) => columna.append(crearBloque(b, inicioDia)));
        grilla.append(columna);
    });
}

const pintarSemana = (bloques) =>
    dibujarSemana(bloques.filter((b) => estado.mostrarControles || b.tipo !== 'Control'));

/** Muestra cómo quedaría la semana con esa sección, sin elegirla todavía. */
function mostrarPrevia(ramo, seccion) {
    const previa = bloquesDe(ramo, seccion).map((b) => ({ ...b, previa: true }));
    const elegidos = bloquesElegidos().map((b) => ({ ...b, tenue: b.codigo === ramo.codigo }));
    const bloques = [...elegidos, ...previa];
    buscarChoques(bloques.filter((b) => !b.tenue));
    pintarSemana(bloques);
}

function dibujar() {
    // Al redibujar se pierden el foco y el desplazamiento de la lista: se anotan y se devuelven
    const foco = document.activeElement?.dataset?.foco;
    const listaAntes = document.querySelector('.horario-secciones');
    const desplazamiento = listaAntes && { lista: listaAntes.dataset.lista, top: listaAntes.scrollTop };

    document.querySelectorAll('#horario-epocas button').forEach((boton) => {
        boton.setAttribute('aria-pressed', String(boton.dataset.epoca === estado.epoca));
    });

    const bloques = bloquesElegidos();
    const { choques, total } = buscarChoques(bloques);
    const ramos = ramosElegidos();
    $('horario-ramos').replaceChildren(...ramos.map((ramo) => crearRamo(ramo, choques)));

    const creditos = ramos.reduce((suma, r) => suma + (Number(catalogo[r.codigo]?.creditos) || 0), 0);
    $('horario-resumen').textContent = ramos.length
        ? [`${ramos.length} ${ramos.length === 1 ? 'ramo' : 'ramos'}`, `${creditos} créditos`, total && enChoques(total)]
            .filter(Boolean).join(' · ')
        : 'Busca un ramo para ver los horarios que ha tenido.';
    dibujarTraer();
    dibujarBorrar();

    const tope = $('horario-tope');
    tope.value = estado.limitarChoques ? 'limitado' : 'libre';
    tope.classList.toggle('pasado', estado.limitarChoques && total > MAX_CHOQUES);

    const controles = $('horario-controles');
    controles.hidden = !bloques.some((b) => b.tipo === 'Control');
    controles.querySelector('input').checked = estado.mostrarControles;
    pintarSemana(bloques);

    const listaAhora = document.querySelector('.horario-secciones');
    if (desplazamiento && listaAhora?.dataset.lista === desplazamiento.lista) {
        listaAhora.scrollTop = desplazamiento.top;
    }
    if (foco) {
        document.querySelector(`[data-foco="${CSS.escape(foco)}"]`)?.focus({ preventScroll: true });
    }
}

// ----- Buscador -----

const paraBuscar = (texto) => quitarTildes(texto).toLowerCase().trim();

/** Primero los que parten con lo escrito, por código o nombre; después los que lo contienen. */
function buscarRamos(texto) {
    const palabras = paraBuscar(texto).split(/\s+/);
    const puestos = new Set(ramosElegidos().map((r) => r.codigo));
    return Object.keys(catalogo)
        .filter((codigo) => !puestos.has(codigo))
        .map((codigo) => ({ codigo, donde: paraBuscar(`${codigo} ${nombreDe(codigo)}`), nombre: paraBuscar(nombreDe(codigo)) }))
        .filter(({ donde }) => palabras.every((p) => donde.includes(p)))
        .map((r) => ({
            codigo: r.codigo,
            seDicta: Boolean(datos[r.codigo]),
            parte: r.donde.startsWith(palabras[0]) || r.nombre.startsWith(palabras.join(' '))
        }))
        .sort((a, b) => b.seDicta - a.seDicta || b.parte - a.parte || a.codigo.localeCompare(b.codigo))
        .slice(0, MAX_RESULTADOS);
}

/** Un ramo recién agregado: sin sección y con un color que los demás no usen. */
function crearElegido(codigo, otros) {
    const usados = new Set(otros.map((r) => r.color));
    const libre = [...Array(COLORES).keys()].find((c) => !usados.has(c));
    return { codigo, anio: null, seccion: null, color: libre ?? otros.length % COLORES };
}

function agregarRamo(codigo) {
    const ramos = ramosElegidos();
    const ramo = crearElegido(codigo, ramos);
    ramos.push(ramo);
    abrirRamo(ramo);
    guardarEstado();
    $('horario-buscar').value = '';
    dibujarResultados();
    dibujar();
}

/** Ramos de otra época que faltan en esta. Basta con que alguna vez se hayan dictado en la actual. */
function ramosPorTraer(origen) {
    const faltan = estado.ramos[origen].map((r) => r.codigo)
        .filter((codigo) => !ramosElegidos().some((r) => r.codigo === codigo));
    return {
        vienen: faltan.filter((codigo) => datos[codigo]),
        fuera: faltan.filter((codigo) => !datos[codigo])
    };
}

/** Copia esos ramos sin sección, porque las de cada época son distintas. La lista de origen no cambia. */
function traerRamos(origen) {
    const { epoca } = estado;
    const { vienen, fuera } = ramosPorTraer(origen);
    const antes = ramosElegidos();
    const nuevos = [...antes];
    vienen.forEach((codigo) => nuevos.push(crearElegido(codigo, nuevos)));
    estado.ramos[epoca] = nuevos;
    abrirRamo(null);
    guardarEstado();
    dibujar();
    document.querySelector(`[data-foco="${CSS.escape(`ramo-${vienen[0]}`)}"]`)?.focus({ preventScroll: true });

    const llegaron = vienen.length === 1 ? 'Se agregó 1 ramo' : `Se agregaron ${vienen.length} ramos`;
    const sinRegistro = fuera.length ? ` Sin registro en ${EPOCAS[epoca]}: ${fuera.map(nombreDe).join(', ')}.` : '';
    mostrarAviso({
        texto: `${llegaron} de ${EPOCAS[origen]}.${sinRegistro}`,
        deshacer: () => {
            estado.ramos[epoca] = antes;
            abrirRamo(null);
            guardarEstado();
            dibujar();
        }
    });
}

/** Con la lista vacía el botón se nota; si ya hay ramos, queda chico al final. */
function dibujarTraer() {
    const vacia = !ramosElegidos().length;
    const botones = Object.keys(EPOCAS).filter((epoca) => epoca !== estado.epoca).flatMap((origen) => {
        const cuantos = ramosPorTraer(origen).vienen.length;
        if (!cuantos) {
            return [];
        }
        const boton = crear('button', '', `Traer ${cuantos} ${cuantos === 1 ? 'ramo' : 'ramos'} de ${EPOCAS[origen]}`);
        boton.type = 'button';
        boton.addEventListener('click', () => traerRamos(origen));
        return [boton];
    });
    $('horario-traer').classList.toggle('destacado', vacia);
    $('horario-traer').replaceChildren(...botones);
    if (vacia && botones.length) {
        $('horario-resumen').textContent = `Todavía no tienes ramos en ${EPOCAS[estado.epoca]}.`;
    }
}

/** Vacía las listas de esas épocas. No pregunta antes, porque se puede deshacer. */
function borrarHorarios(epocas) {
    const antes = { ...estado.ramos };
    epocas.forEach((epoca) => {
        estado.ramos[epoca] = [];
    });
    abrirRamo(null);
    guardarEstado();
    dibujar();
    mostrarAviso({
        texto: epocas.length > 1 ? 'Se borraron todos tus horarios.' : `Se borró tu horario de ${EPOCAS[epocas[0]]}.`,
        deshacer: () => {
            estado.ramos = antes;
            abrirRamo(null);
            guardarEstado();
            dibujar();
        }
    });
}

function dibujarBorrar() {
    const conRamos = Object.keys(EPOCAS).filter((epoca) => estado.ramos[epoca].length);
    const crearBoton = (texto, epocas) => {
        const boton = crear('button', '', texto);
        boton.type = 'button';
        boton.addEventListener('click', () => borrarHorarios(epocas));
        return boton;
    };
    const botones = [];
    if (ramosElegidos().length) {
        botones.push(crearBoton(`Borrar horario de ${EPOCAS[estado.epoca]}`, [estado.epoca]));
    }
    if (conRamos.length > 1) {
        botones.push(crearBoton('Borrar todos los horarios', conRamos));
    }
    $('horario-borrar').replaceChildren(...botones);
}

function dibujarResultados() {
    const texto = $('horario-buscar').value;
    const caja = $('horario-resultados');
    caja.replaceChildren();
    caja.hidden = !texto.trim();
    if (caja.hidden) {
        return;
    }
    const resultados = buscarRamos(texto);
    for (const { codigo, seDicta } of resultados) {
        const boton = crear('button', '');
        boton.append(crear('strong', '', codigo), ` ${nombreDe(codigo)}`);
        if (!seDicta) {
            boton.disabled = true;
            boton.append(crear('span', 'horario-tenue', `Sin datos en ${EPOCAS[estado.epoca]}`));
        }
        boton.addEventListener('click', () => agregarRamo(codigo));
        caja.append(boton);
    }
    if (!resultados.length) {
        caja.append(crear('p', 'horario-tenue', 'No se encontró ningún ramo.'));
    }
}

// ----- Inicio -----

async function cambiarEpoca(epoca) {
    estado.epoca = epoca;
    const buscador = $('horario-buscar');
    buscador.disabled = true;
    $('horario-traer').replaceChildren();
    $('horario-borrar').replaceChildren();
    try {
        const cargados = await cargarHorarios(epoca);
        // Si mientras cargaba se eligió otra época, manda la última
        if (estado.epoca !== epoca) {
            return;
        }
        datos = cargados;
    } catch (error) {
        console.error(error);
        if (estado.epoca === epoca) {
            $('horario-ramos').replaceChildren();
            $('horario-resumen').textContent = 'No se pudieron cargar los horarios. Recarga la página para intentarlo de nuevo.';
        }
        return;
    }
    buscador.disabled = false;
    abrirRamo(null);
    guardarEstado();
    dibujarResultados();
    dibujar();
}

/**
 * Lee los ramos que manda la malla o la multimalla: /horario?epoca=otono&ramos=CC1002,MA1002
 * La lista de esa época queda con esos ramos. Los que ya estaban conservan la sección elegida.
 * @returns {?{texto: string, deshacer: ?Function}} Aviso para mostrar cuando termine de cargar
 */
function recibirRamos() {
    const parametros = new URLSearchParams(window.location.search);
    const epoca = parametros.get('epoca');
    const recibidos = (parametros.get('ramos') || '').split(',').filter(Boolean);
    if (!Object.hasOwn(EPOCAS, epoca) || !recibidos.length) {
        return null;
    }
    // Se limpia la dirección: al recargar no debe volver a reemplazar la lista
    window.history.replaceState(window.history.state, '', window.location.pathname);
    estado.epoca = epoca;

    // "FI2004/IQ2212" se cumple con cualquiera de los dos. Un electivo sin elegir viene con el código
    // de su casilla, que no está en el catálogo; ahí tampoco están los ramos que ya no se dictan.
    const hayCatalogo = Object.keys(catalogo).length > 0;
    const opciones = recibidos.map((codigo) => codigo.split('/').filter((parte) => !hayCatalogo || catalogo[parte]));
    const conocidos = [...new Set(opciones.flat())];
    const fuera = opciones.filter((lista) => !lista.length).length;
    const avisoFuera = fuera === 1
        ? 'Un ramo quedó fuera: es un electivo sin elegir o no se ha dictado últimamente.'
        : `${fuera} ramos quedaron fuera: son electivos sin elegir o no se han dictado últimamente.`;
    if (!conocidos.length) {
        return { texto: avisoFuera, deshacer: null };
    }

    const antes = estado.ramos[epoca];
    const nuevos = antes.filter((r) => conocidos.includes(r.codigo));
    for (const codigo of conocidos) {
        if (!nuevos.some((r) => r.codigo === codigo)) {
            nuevos.push(crearElegido(codigo, nuevos));
        }
    }
    estado.ramos[epoca] = nuevos;

    const salieron = antes.some((r) => !conocidos.includes(r.codigo));
    const texto = [
        salieron ? `Se reemplazó tu lista de ${EPOCAS[epoca]}.` : '',
        ...opciones.filter((lista) => lista.length > 1).map((lista) => `Deja solo uno: ${lista.join(' o ')}.`),
        fuera ? avisoFuera : ''
    ].filter(Boolean).join(' ');
    return texto && {
        texto,
        deshacer: salieron ? () => {
            estado.ramos[epoca] = antes;
            abrirRamo(null);
            guardarEstado();
            dibujar();
        } : null
    };
}

export async function initHorario() {
    $('horario-epocas').addEventListener('click', (evento) => {
        const epoca = evento.target.closest('button')?.dataset.epoca;
        if (epoca && epoca !== estado.epoca) {
            cambiarEpoca(epoca);
        }
    });
    $('horario-controles').querySelector('input').addEventListener('change', (evento) => {
        estado.mostrarControles = evento.target.checked;
        guardarEstado();
        dibujar();
    });

    $('horario-tope').addEventListener('change', (evento) => {
        estado.limitarChoques = evento.target.value === 'limitado';
        guardarEstado();
        dibujar();
    });

    const buscador = $('horario-buscar');
    buscador.addEventListener('input', dibujarResultados);
    buscador.addEventListener('keydown', (evento) => {
        if (evento.key === 'Enter') {
            $('horario-resultados').querySelector('button:not(:disabled)')?.click();
        } else if (evento.key === 'Escape') {
            buscador.value = '';
            dibujarResultados();
        }
    });

    dibujarSemana([]);
    $('horario-resumen').textContent = 'Cargando horarios...';
    try {
        catalogo = await cargarCatalogo() || {};
    } catch (error) {
        console.error('Sin catálogo, se usan solo los códigos:', error);
    }
    const aviso = recibirRamos();
    await cambiarEpoca(estado.epoca);
    initGuia(GUIAS.horario);
    if (aviso) {
        mostrarAviso(aviso);
    }
}
