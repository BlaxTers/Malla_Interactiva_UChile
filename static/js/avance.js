/**
 * avance.js - Muestra un plan completo, semestre por semestre, para ir tachando los ramos aprobados.
 *
 * Con ?plan=<clave> muestra ese plan; sin él, la lista de planes de este navegador. Nunca modifica los planes:
 * lo aprobado se guarda aparte (ver aprobados.js). Los planes abiertos desde un archivo quedan solo aquí.
 */

import { APROBADOS_KEY, guardarAprobados, leerAprobados } from './aprobados.js';
import { descargarPlan, elegirPlan } from './archivoPlan.js';
import { mostrarAviso } from './avisos.js';
import { fueConElDedo } from './celular.js';
import { cargarCarreras, cargarCatalogo, cargarConfigElectivosCarrera, cargarDatosCarrera } from './dataLoader.js';
import { leerPlanGuardado } from './estado.js';
import { borrarFlechas, dibujarFlechasDeAvance } from './flechas.js';
import { initGuia } from './guia.js';
import { GUIAS } from './guiaPasos.js';
import { getOpciones } from './opciones.js';
import { aRomano, encontrarPlantillasConRamo } from './utils.js';

const ARCHIVOS_KEY = 'avance_archivos_v1';
const VER_REQUISITOS_KEY = 'avance_ver_requisitos_v1';
const CONFIGS_KEY = 'multimalla_configs_v1';
const NOMBRE_TIPO = { malla: 'Malla', multimalla: 'Multimalla' };

const $ = (id) => document.getElementById(id);

function crear(etiqueta, clase, texto = '') {
    const elemento = document.createElement(etiqueta);
    elemento.className = clase;
    elemento.textContent = texto;
    return elemento;
}

function crearBoton(texto, alPresionar, clase = '') {
    const boton = crear('button', clase, texto);
    boton.type = 'button';
    boton.addEventListener('click', alPresionar);
    return boton;
}

function crearLink(texto, ruta, clase = '') {
    const link = crear('a', clase, texto);
    link.href = new URL(ruta, import.meta.url).href;
    link.dataset.sveltekitReload = '';
    return link;
}

function leerLista(clave) {
    try {
        const lista = JSON.parse(localStorage.getItem(clave));
        return Array.isArray(lista) ? lista : [];
    } catch {
        return [];
    }
}

const urlDePlan = (clave) => `../avance?plan=${encodeURIComponent(clave)}`;

/** Todos los planes de este navegador que tienen ramos: {clave, tipo, titulo, plan, ramos, editar}. */
async function leerPlanes() {
    const mallas = (await cargarCarreras()).map(({ carr_codigo: codigo, nombre }) => {
        const guardado = leerPlanGuardado(codigo);
        return {
            clave: `malla:${codigo}`,
            tipo: 'malla',
            titulo: nombre,
            plan: {
                carrera: String(codigo),
                ramosEnGenerador: guardado.ramosEnGenerador || [],
                ramosSeleccionados: guardado.ramosSeleccionados || [],
                ramosElectivos: guardado.ramosElectivos || {},
                ramosFueraMalla: guardado.ramosFueraMalla || [],
                semestresVeranoActivos: guardado.semestresVeranoActivos || [],
                semestreActual: guardado.semestreActual || 1
            },
            editar: `../malla/${codigo}`
        };
    });

    const multimallas = leerLista(CONFIGS_KEY).map(({ id, titulo, actualizadoEn, ...plan }) => {
        const params = new URLSearchParams({ paso: '2', carrera1: plan.carrera1, carrera2: plan.carrera2, config: id });
        return { clave: `multimalla:${id}`, tipo: 'multimalla', titulo, plan, editar: `../multimalla?${params}` };
    });

    const archivos = leerLista(ARCHIVOS_KEY).map(({ id, tipo, titulo, plan }) =>
        ({ clave: `archivo:${id}`, tipo, titulo, plan, deArchivo: true }));

    return [...mallas, ...multimallas, ...archivos]
        .map((plan) => ({ ...plan, ramos: (plan.tipo === 'malla' ? plan.plan.ramosEnGenerador : plan.plan.seleccionados) || [] }))
        .filter((plan) => plan.ramos.length);
}

function resumir({ clave, ramos }) {
    const aprobados = new Set(leerAprobados(clave));
    const listos = ramos.filter((ramo) => aprobados.has(ramo.codigo));
    const sumar = (lista) => lista.reduce((total, ramo) => total + (Number(ramo.creditos) || 0), 0);
    return `${sumar(listos)} de ${sumar(ramos)} créditos · ${listos.length} de ${ramos.length} ramos`;
}

const cargarArchivo = () => elegirPlan({
    alFallar: (texto) => mostrarAviso({ texto }),
    alLeer: ({ tipo, titulo, plan, aprobados }) => {
        const id = String(Date.now());
        const nuevo = { id, tipo, titulo: titulo || NOMBRE_TIPO[tipo], plan };
        localStorage.setItem(ARCHIVOS_KEY, JSON.stringify([nuevo, ...leerLista(ARCHIVOS_KEY)]));
        guardarAprobados(`archivo:${id}`, aprobados || []);
        window.location.href = new URL(urlDePlan(`archivo:${id}`), import.meta.url).href;
    }
});

function quitarArchivo({ clave, titulo }) {
    const antes = { archivos: leerLista(ARCHIVOS_KEY), aprobados: leerAprobados(clave) };
    localStorage.setItem(ARCHIVOS_KEY, JSON.stringify(antes.archivos.filter(({ id }) => `archivo:${id}` !== clave)));
    guardarAprobados(clave, []);
    dibujar();
    mostrarAviso({
        texto: `Se quitó ${titulo}.`,
        deshacer: () => {
            localStorage.setItem(ARCHIVOS_KEY, JSON.stringify(antes.archivos));
            guardarAprobados(clave, antes.aprobados);
            dibujar();
        }
    });
}

function dibujarLista(planes) {
    $('avance-titulo').textContent = '';
    $('avance-resumen').textContent = '';
    $('avance-acciones').replaceChildren(crearBoton('Cargar plan', cargarArchivo, 'avance-cargar'));
    $('avance-ayuda').textContent = planes.length
        ? 'Elige el plan que quieres ver.'
        : 'Todavía no tienes planes guardados. Arma uno en Malla o Multimalla, o carga uno que hayas descargado.';

    const lista = crear('div', 'avance-planes');
    planes.forEach((plan) => {
        const fila = crear('div', 'avance-plan');
        const link = crearLink('', urlDePlan(plan.clave));
        link.append(
            crear('strong', '', plan.titulo),
            crear('span', '', `${NOMBRE_TIPO[plan.tipo]}${plan.deArchivo ? ' · desde un archivo' : ''} · ${resumir(plan)}`)
        );
        fila.append(link);
        if (plan.deArchivo) {
            const quitar = crearBoton('×', () => quitarArchivo(plan), 'avance-quitar');
            quitar.setAttribute('aria-label', `Quitar ${plan.titulo}`);
            fila.append(quitar);
        }
        lista.append(fila);
    });
    $('avance-contenido').replaceChildren(lista);
}

/** Semestres del 1 al último con ramos. Los veranos salen solo si tienen ramos. */
function agruparPorSemestre(ramos) {
    const grupos = new Map();
    const ultimo = Math.max(...ramos.map((ramo) => Math.floor(Number(ramo.semestre) || 1)));
    for (let semestre = 1; semestre <= ultimo; semestre++) {
        grupos.set(semestre, []);
    }
    ramos.forEach((ramo) => {
        const semestre = Number(ramo.semestre) || 1;
        grupos.set(semestre, [...(grupos.get(semestre) || []), ramo]);
    });
    return [...grupos].sort(([a], [b]) => a - b);
}

const codigosDeMallas = ({ carrera, carrera1, carrera2 }) => [carrera, carrera1, carrera2].filter(Boolean).map(String);

/** Por cada ramo del plan, los códigos que pide. Con los mismos criterios que Malla y Multimalla. */
async function buscarRequisitos({ plan, ramos }) {
    const mallas = await Promise.all(codigosDeMallas(plan).map((codigo) => cargarDatosCarrera(codigo)));
    const fuera = new Map((plan.ramosFueraMalla || []).map((ramo) => [ramo.codigo, ramo]));
    const { catalogo, catalogoEquivalentes } = mallas[0];
    const equivalentes = getOpciones().considerarEquivalentesAprobados ? catalogoEquivalentes : {};

    return new Map(ramos.map(({ codigo }) => {
        const datos = mallas.map((malla) => malla.ramos?.[codigo]).find(Boolean) || catalogo[codigo] || fuera.get(codigo);
        const directos = (datos?.requisitos || '').replace(/[()]/g, '').split(/[,/]/).map((c) => c.trim())
            .filter((c) => c && c !== 'AUTOR' && !c.startsWith('CR'));
        const conEquivalentes = directos.flatMap((c) => [c, ...(equivalentes[c] || [])]);
        const plantillas = conEquivalentes.flatMap((c) =>
            mallas.flatMap((malla) => encontrarPlantillasConRamo(c, plan.ramosElectivos || {}, malla)));
        return [codigo, { directos, todos: new Set([...conEquivalentes, ...plantillas]) }];
    }));
}

function limpiarRelaciones() {
    document.querySelectorAll('.avance-ramo').forEach((ramo) => ramo.classList.remove('requerido', 'abre', 'mirado'));
    borrarFlechas();
}

function mostrarRelaciones(tarjeta, requisitos) {
    limpiarRelaciones();
    const { codigo } = tarjeta.dataset;
    tarjeta.classList.add('mirado');
    document.querySelectorAll('.avance-ramo').forEach((otra) => {
        if (otra === tarjeta) {
            return;
        }
        otra.classList.toggle('requerido', Boolean(requisitos.get(codigo)?.todos.has(otra.dataset.codigo)));
        otra.classList.toggle('abre', Boolean(requisitos.get(otra.dataset.codigo)?.directos.includes(codigo)));
    });
    dibujarFlechasDeAvance(codigo);
}

/** Botón "Ver requisitos": apagado al principio, y después recuerda lo último que se eligió. */
function crearBotonRequisitos(plan) {
    const conDedo = window.matchMedia('(hover: none)').matches;
    const ayudaNormal = 'Toca un ramo para tacharlo como aprobado, o el número del semestre para tachar todos los suyos.';
    const ayudaRequisitos = conDedo
        ? 'Toca un ramo para ver sus requisitos en naranjo y lo que abre en celeste. Tócalo de nuevo para tacharlo.'
        : 'Pasa el mouse por un ramo para ver sus requisitos en naranjo y lo que abre en celeste. Haz clic para tacharlo.';

    const aplicar = async (activo) => {
        boton.setAttribute('aria-pressed', activo);
        $('avance-ayuda').textContent = activo ? ayudaRequisitos : ayudaNormal;
        plan.requisitos = null;
        limpiarRelaciones();
        if (!activo) {
            return;
        }
        try {
            const requisitos = await buscarRequisitos(plan);
            if (boton.getAttribute('aria-pressed') === 'true') {
                plan.requisitos = requisitos;
            }
        } catch (error) {
            console.error(error);
            aplicar(false);
            mostrarAviso({ texto: 'No se pudieron cargar los requisitos. Inténtalo de nuevo.' });
        }
    };
    const boton = crearBoton('Ver requisitos', () => {
        const activo = boton.getAttribute('aria-pressed') !== 'true';
        localStorage.setItem(VER_REQUISITOS_KEY, JSON.stringify(activo));
        aplicar(activo);
    });
    boton.id = 'avance-requisitos';
    aplicar(localStorage.getItem(VER_REQUISITOS_KEY) === 'true');
    return boton;
}

function dibujarPlan(plan) {
    const actualizar = () => {
        const aprobados = new Set(leerAprobados(plan.clave));
        $('avance-resumen').textContent = resumir(plan);
        document.querySelectorAll('.avance-columna').forEach((columna) => {
            const ramos = [...columna.querySelectorAll('.avance-ramo')];
            ramos.forEach((ramo) => ramo.setAttribute('aria-pressed', aprobados.has(ramo.dataset.codigo)));
            columna.querySelector('.avance-semestre')
                .setAttribute('aria-pressed', ramos.length > 0 && ramos.every((ramo) => aprobados.has(ramo.dataset.codigo)));
        });
    };
    // Si ya estaban todos marcados, los desmarca
    const alternar = (codigos) => {
        const aprobados = new Set(leerAprobados(plan.clave));
        const quitar = codigos.every((codigo) => aprobados.has(codigo));
        codigos.forEach((codigo) => (quitar ? aprobados.delete(codigo) : aprobados.add(codigo)));
        guardarAprobados(plan.clave, [...aprobados]);
        actualizar();
    };

    $('avance-titulo').textContent = plan.titulo;
    $('avance-acciones').replaceChildren(
        crearBotonRequisitos(plan),
        ...(plan.editar ? [crearLink('Editar plan', plan.editar, 'avance-editar')] : []),
        crearBoton('Descargar plan', () => descargarPlan({ ...plan, aprobados: leerAprobados(plan.clave) }), 'avance-descargar'),
        crearBoton('Cargar plan', cargarArchivo, 'avance-cargar'),
        crearLink('Ver mis planes', '../avance', 'avance-volver')
    );

    const malla = crear('div', 'avance-malla');
    agruparPorSemestre(plan.ramos).forEach(([semestre, ramos]) => {
        const esVerano = semestre % 1 !== 0;
        const columna = crear('section', 'avance-columna');
        const titulo = crearBoton(esVerano ? 'Verano' : aRomano(semestre), () => alternar(ramos.map((ramo) => ramo.codigo)), 'avance-semestre');
        const nombre = esVerano ? `verano después del semestre ${Math.floor(semestre)}` : `semestre ${semestre}`;
        titulo.setAttribute('aria-label', `Aprobar todo el ${nombre}`);
        titulo.disabled = !ramos.length;
        columna.append(titulo, ...ramos.map((ramo) => {
            const ver = () => plan.requisitos && mostrarRelaciones(tarjeta, plan.requisitos);
            const tarjeta = crearBoton('', () => {
                // Con el dedo no se puede "pasar por encima": el primer toque muestra y el segundo tacha
                if (plan.requisitos && fueConElDedo() && !tarjeta.classList.contains('mirado')) {
                    ver();
                    return;
                }
                alternar([ramo.codigo]);
            }, 'avance-ramo');
            tarjeta.addEventListener('pointerenter', ({ pointerType }) => pointerType !== 'touch' && ver());
            tarjeta.addEventListener('pointerleave', ({ pointerType }) => pointerType !== 'touch' && limpiarRelaciones());
            tarjeta.addEventListener('focus', () => tarjeta.matches(':focus-visible') && !fueConElDedo() && ver());
            tarjeta.addEventListener('blur', () => !fueConElDedo() && limpiarRelaciones());
            tarjeta.dataset.codigo = ramo.codigo;
            tarjeta.append(
                crear('span', 'avance-codigo', plan.sinElegir.has(ramo.codigo) ? '' : ramo.codigo),
                crear('span', 'avance-nombre', ramo.nombre || ramo.codigo),
                crear('span', 'avance-creditos', ramo.creditos === undefined ? '' : `${Number(ramo.creditos) || 0} CR`)
            );
            return tarjeta;
        }));
        if (!ramos.length) {
            columna.append(crear('p', 'avance-vacio', 'Sin ramos'));
        }
        malla.append(columna);
    });
    const marco = crear('div', 'avance-marco');
    marco.append(malla);
    $('avance-contenido').replaceChildren(marco);
    actualizar();
}

/** Códigos de los electivos sin elegir. Son internos de la página, así que no se muestran. */
async function buscarSinElegir({ plan }) {
    const codigos = codigosDeMallas(plan);
    const mallas = (await cargarCarreras()).filter((malla) => codigos.includes(String(malla.carr_codigo)));
    const configs = await Promise.all(mallas.map((malla) =>
        cargarConfigElectivosCarrera(malla.carr_codigo, malla.codigo, malla.categoria).catch(() => ({}))));
    return new Set(configs.flatMap((config) => Object.keys(config || {})));
}

/** Los planes más antiguos pueden no traer los créditos: se buscan en el catálogo. */
async function completarCreditos(plan) {
    if (plan.ramos.every((ramo) => ramo.creditos !== undefined)) {
        return plan;
    }
    const catalogo = await cargarCatalogo();
    return { ...plan, ramos: plan.ramos.map((ramo) => ({ ...ramo, creditos: ramo.creditos ?? catalogo?.[ramo.codigo]?.creditos })) };
}

async function dibujar() {
    const clave = new URLSearchParams(window.location.search).get('plan');
    const planes = await leerPlanes();
    const plan = planes.find((p) => p.clave === clave);
    const listo = plan && { ...await completarCreditos(plan), sinElegir: await buscarSinElegir(plan) };
    if (!$('avance')) {
        return;
    }
    if (listo) {
        dibujarPlan(listo);
    } else {
        dibujarLista(planes);
    }
}

// Si el plan cambia en otra pestaña, aquí se actualiza solo
window.addEventListener('storage', ({ key }) => {
    const importa = !key || [CONFIGS_KEY, ARCHIVOS_KEY, APROBADOS_KEY].includes(key) || key.startsWith('ramosEnGenerador_');
    if (importa && $('avance')) {
        dibujar();
    }
});

export async function initAvance() {
    await dibujar();
    initGuia(GUIAS.avance);
}
