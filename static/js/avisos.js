/**
 * avisos.js - Lo que la página le cuenta a la persona sin bloquearla: la barra de abajo (con "Deshacer")
 * y las líneas de aviso de cada ramo en el generador. Lo usan la malla normal y la multimalla.
 */

import { getOpciones } from './opciones.js';

const DURACION_MS = 12000;
const DURACION_DISCRETO_MS = 5000;

let barra = null;
let temporizador = null;
let pendiente = null;

const lista = (nombres, max = 3) => {
    const visibles = nombres.slice(0, max);
    const resto = nombres.length - visibles.length;
    if (resto) {
        return `${visibles.join(', ')} y ${resto} más`;
    }
    return visibles.length > 1 ? `${visibles.slice(0, -1).join(', ')} y ${visibles.at(-1)}` : visibles[0];
};

/** Cierra la barra. Se llama con cada cambio del plan: deshacer algo viejo pisaría lo nuevo. */
export function ocultarAviso() {
    clearTimeout(temporizador);
    barra?.remove();
    barra = null;
}

/** Muestra un mensaje abajo. Si hay `deshacer`, agrega el botón. El `discreto` es más chico, sin botones y dura poco. */
export function mostrarAviso({ texto, deshacer = null, discreto = false }) {
    // Un aviso que se puede deshacer le gana a uno informativo del mismo cambio
    if (pendiente?.deshacer && !deshacer) {
        return;
    }
    // Espera a que termine el cambio en curso, que guarda varias veces y cierra la barra cada vez
    if (!pendiente) {
        setTimeout(() => {
            const aviso = pendiente;
            pendiente = null;
            pintarAviso(aviso);
        }, 0);
    }
    pendiente = { texto, deshacer, discreto };
}

function pintarAviso({ texto, deshacer, discreto }) {
    ocultarAviso();
    barra = document.createElement('div');
    barra.className = 'aviso-barra';
    barra.classList.toggle('discreto', discreto);
    barra.setAttribute('role', 'status');

    const mensaje = document.createElement('p');
    mensaje.textContent = texto;
    barra.appendChild(mensaje);

    if (deshacer) {
        const boton = document.createElement('button');
        boton.type = 'button';
        boton.className = 'aviso-deshacer';
        boton.textContent = 'Deshacer';
        boton.addEventListener('click', () => {
            ocultarAviso();
            deshacer();
        });
        barra.appendChild(boton);
    }

    if (discreto) {
        document.body.appendChild(barra);
        temporizador = setTimeout(ocultarAviso, DURACION_DISCRETO_MS);
        return;
    }

    const cerrar = document.createElement('button');
    cerrar.type = 'button';
    cerrar.className = 'aviso-cerrar';
    cerrar.setAttribute('aria-label', 'Cerrar aviso');
    cerrar.textContent = '✕';
    cerrar.addEventListener('click', ocultarAviso);
    barra.appendChild(cerrar);

    const programarCierre = () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(ocultarAviso, DURACION_MS);
    };
    barra.addEventListener('pointerenter', () => clearTimeout(temporizador));
    barra.addEventListener('pointerleave', programarCierre);
    barra.addEventListener('focusin', () => clearTimeout(temporizador));
    barra.addEventListener('focusout', programarCierre);

    document.body.appendChild(barra);
    programarCierre();
}

/** Avisa qué ramos se fueron junto con los que la persona sacó. Si solo se fue uno, no hace falta. */
export function avisarRamosQuitados({ antes, despues, resultado, deshacer }) {
    const quedaron = new Set(resultado.map((r) => r.codigo));
    const seguian = new Set(despues.map((r) => r.codigo));
    const sacados = antes.filter((r) => !seguian.has(r.codigo)).map((r) => r.nombre);
    const arrastrados = despues.filter((r) => !quedaron.has(r.codigo)).map((r) => r.nombre);

    if (arrastrados.length) {
        const causa = sacados.length === 1 ? sacados[0] : `esos ${sacados.length} ramos`;
        const verbo = arrastrados.length === 1 ? 'salió' : 'salieron';
        mostrarAviso({ texto: `Al sacar ${causa} también ${verbo} de tu plan: ${lista(arrastrados)}.`, deshacer });
    } else if (sacados.length > 1) {
        mostrarAviso({ texto: `Salieron ${sacados.length} ramos de tu plan.`, deshacer });
    }
}

// ----- Estación en que se dicta -----

const sinTildes = (texto) => String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Se asume que el semestre 1 parte en marzo: impares otoño, pares primavera, los .5 son de verano
export function estacionDeSemestre(semestre) {
    const numero = Number(semestre);
    if (numero % 1) {
        return 'verano';
    }
    return numero % 2 ? 'otoño' : 'primavera';
}

/**
 * @param {string[]} estaciones - Cuándo se ha dictado el ramo, según el catálogo
 * @returns {string} Aviso, o '' si calza, no hay datos para saberlo o se apagó en Opciones
 */
export function avisoEstacion(estaciones, semestre) {
    if (!getOpciones().avisarEstacion) {
        return '';
    }
    const conocidas = (estaciones || []).filter((e) => ['otono', 'primavera', 'verano'].includes(sinTildes(e)));
    const anual = (estaciones || []).some((e) => sinTildes(e) === 'anual');
    const actual = estacionDeSemestre(semestre);
    if (!conocidas.length || anual || conocidas.some((e) => sinTildes(e) === sinTildes(actual))) {
        return '';
    }
    return `Suele dictarse en ${lista(conocidas.map((e) => e.toLowerCase()))}`;
}

const clave = (item) => `${item.codigo}@${item.semestre}`;
let ramosVistos = null;

/**
 * Compara el plan con el de la vez anterior y avisa si algún ramo recién puesto no calza con la estación.
 * La primera llamada solo toma nota: no se avisa por lo que ya estaba guardado.
 */
export function avisarEstacionesNuevas(plan, estacionesDe, { soloAnotar = false } = {}) {
    const nuevos = ramosVistos && !soloAnotar ? plan.filter((item) => !ramosVistos.has(clave(item))) : [];
    ramosVistos = new Set(plan.map(clave));

    const conAviso = nuevos
        .map((item) => ({ ...item, aviso: avisoEstacion(estacionesDe(item.codigo), item.semestre) }))
        .filter((item) => item.aviso);
    // En pantallas anchas basta con la línea bajo el ramo; en el celular ese panel no está a la vista
    if (!conAviso.length || !window.matchMedia('(max-width: 900px)').matches) {
        return;
    }

    const estacion = estacionDeSemestre(conAviso[0].semestre);
    mostrarAviso({
        texto: conAviso.length === 1
            ? `${conAviso[0].nombre} ${conAviso[0].aviso.toLowerCase()}`
            : `${conAviso.length} ramos no suelen dictarse en ${estacion}`,
        discreto: true
    });
}

/** Agrega bajo el nombre del ramo, en el generador, las líneas de aviso que correspondan. */
export function agregarLineasDeAviso(contenedor, { faltanRequisitos, requisitos, estacion }) {
    const linea = (texto, detalle) => {
        const el = document.createElement('small');
        el.className = 'ramo-aviso';
        el.textContent = texto;
        el.title = detalle;
        contenedor.appendChild(el);
        return el;
    };
    if (faltanRequisitos) {
        linea('⚠️ Le faltan requisitos', `Pide: ${requisitos}`);
    }
    if (estacion) {
        linea(estacion, 'Dato referencial, según los últimos años en que se dictó').classList.add('estacion');
    }
}

/** Comentario para la ficha cuando un ramo pide algo que no viene fijo en la malla. */
export function notaRequisitosFuera(faltantes, nombreDe) {
    return faltantes.map(({ codigo, electivos }) => {
        const donde = electivos.length
            ? `Puedes elegirlo en ${lista(electivos.map((nombre) => `“${nombre}”`))}.`
            : 'Puedes agregarlo desde el catálogo, en “Ramos no usados”.';
        return `Pide ${nombreDe(codigo) || codigo} (${codigo}), que no viene fijo en esta malla. ${donde}`;
    }).join(' ');
}
