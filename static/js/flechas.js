/**
 * flechas.js - Flechas entre un ramo, sus requisitos (naranjo) y lo que abre (celeste).
 * Usa las tarjetas que la malla ya marcó como .requerido y .abre, y van por los espacios
 * entre tarjetas para no tapar los nombres. Lo usan la malla normal, la multimalla y el avance.
 */

import { getOpciones } from './opciones.js';

const SVG = 'http://www.w3.org/2000/svg';
const RADIO = 5;

export function borrarFlechas() {
    document.querySelectorAll('.flechas-malla').forEach((svg) => svg.remove());
}

export function dibujarFlechas(codigo) {
    borrarFlechas();
    if (!getOpciones().mostrarFlechas) {
        return;
    }
    // En la malla normal los semestres son columnas; en la multimalla, filas (y cada carrera es un contenedor)
    document.querySelectorAll('.malla-grid').forEach((malla) => dibujarEn(malla, codigo, '.ramo-bloque', caminoEntreColumnas));
    document.querySelectorAll('.malla-rows').forEach((malla) => dibujarEn(malla, codigo, '.ramo-chip', caminoEntreFilas));
}

/** En la página de avance, su propio botón decide si hay flechas, no la opción de la malla. */
export function dibujarFlechasDeAvance(codigo) {
    borrarFlechas();
    document.querySelectorAll('.avance-malla').forEach((malla) => dibujarEn(malla, codigo, '.avance-ramo', caminoEntreColumnas));
}

function dibujarEn(malla, codigo, selector, camino) {
    const tarjetas = [...malla.querySelectorAll(selector)].filter((el) => el.getClientRects().length);
    const origen = tarjetas.find((el) => el.dataset.codigo === codigo);
    if (!origen) {
        return;
    }

    const base = malla.getBoundingClientRect();
    const escala = base.width / malla.offsetWidth; // la página se agranda en monitores 2K/4K
    const caja = (el) => {
        const r = el.getBoundingClientRect();
        const izquierda = (r.left - base.left) / escala + malla.scrollLeft - malla.clientLeft;
        const arriba = (r.top - base.top) / escala + malla.scrollTop - malla.clientTop;
        const ancho = r.width / escala;
        const alto = r.height / escala;
        return { izquierda, arriba, derecha: izquierda + ancho, abajo: arriba + alto, cx: izquierda + ancho / 2, cy: arriba + alto / 2 };
    };
    const estilo = getComputedStyle(origen.parentElement.classList.contains('ramos-row') ? origen.parentElement : malla);
    const mitad = { x: (parseFloat(estilo.columnGap) || 8) / 2, y: (parseFloat(estilo.rowGap) || 8) / 2 };

    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('class', 'flechas-malla');
    svg.setAttribute('width', malla.scrollWidth);
    svg.setAttribute('height', malla.scrollHeight);
    svg.setAttribute('aria-hidden', 'true');

    // Primero todos los bordes claros: así ninguno tapa a otra flecha
    const capas = { borde: [], linea: [], punta: [] };
    const agregar = (desde, hasta, clase) => {
        const { puntos, punta } = camino(caja(desde), caja(hasta), mitad);
        const linea = conEsquinasRedondas(puntos);
        for (const [d, tipo] of [[linea, 'borde'], [linea, 'linea'], [punta, 'punta']]) {
            const trazo = document.createElementNS(SVG, 'path');
            trazo.setAttribute('d', d);
            trazo.setAttribute('class', `flecha-${tipo} ${clase}`);
            capas[tipo].push(trazo);
        }
    };

    for (const el of tarjetas) {
        if (el === origen) continue;
        if (el.classList.contains('requerido')) agregar(el, origen, 'requisito');
        if (el.classList.contains('abre')) agregar(origen, el, 'apertura');
    }

    if (capas.linea.length) {
        svg.append(...capas.borde, ...capas.linea, ...capas.punta);
        malla.appendChild(svg);
    }
}

// Sale por la derecha, viaja por el espacio entre filas y entra por la izquierda
function caminoEntreColumnas(a, b, mitad) {
    const xSalida = a.derecha + mitad.x;
    const xEntrada = b.izquierda - mitad.x;
    const yPasillo = b.cy > a.cy + 1 ? b.arriba - mitad.y : b.abajo + mitad.y;
    const vecinos = Math.abs(xSalida - xEntrada) < 2;
    return {
        puntos: [
            [a.derecha, a.cy],
            [xSalida, a.cy],
            ...(vecinos ? [] : [[xSalida, yPasillo], [xEntrada, yPasillo]]),
            [xEntrada, b.cy],
            [b.izquierda, b.cy]
        ],
        punta: `M${b.izquierda + 4} ${b.cy}l-8 -5v10z`
    };
}

// Sale por abajo, viaja por el espacio entre tarjetas y entra por arriba
function caminoEntreFilas(a, b, mitad) {
    const ySalida = a.abajo + mitad.y;
    const yEntrada = b.arriba - mitad.y;
    const xPasillo = a.cx > b.cx + 1 ? b.derecha + mitad.x : b.izquierda - mitad.x;
    const vecinos = Math.abs(ySalida - yEntrada) < 2;
    return {
        puntos: [
            [a.cx, a.abajo],
            [a.cx, ySalida],
            ...(vecinos ? [] : [[xPasillo, ySalida], [xPasillo, yEntrada]]),
            [b.cx, yEntrada],
            [b.cx, b.arriba]
        ],
        punta: `M${b.cx} ${b.arriba + 5}l-5 -8h10z`
    };
}

function conEsquinasRedondas(puntos) {
    const p = puntos.filter(([x, y], i) => !i || Math.hypot(x - puntos[i - 1][0], y - puntos[i - 1][1]) > 0.5);
    let d = `M${p[0]}`;
    for (let i = 1; i < p.length - 1; i += 1) {
        const hacia = ([x, y]) => {
            const largo = Math.hypot(x - p[i][0], y - p[i][1]);
            const t = Math.min(RADIO, largo / 2) / largo;
            return [p[i][0] + (x - p[i][0]) * t, p[i][1] + (y - p[i][1]) * t];
        };
        d += `L${hacia(p[i - 1])}Q${p[i]} ${hacia(p[i + 1])}`;
    }
    return `${d}L${p.at(-1)}`;
}
