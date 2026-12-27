/**
 * celular.js - Lo propio de usar la malla con el dedo: la ficha que se abre al tocar un ramo
 * y la barra fija de abajo para cambiar de semestre. Lo usan la malla normal y la multimalla.
 */

import { pintarCodigos } from './utils.js';

const RAMOS = '.ramo-bloque, .ramo-chip, .pool-item, .pool-item-mm';

// Se mira con qué se tocó y no qué equipo es: en un notebook táctil el mouse sigue eligiendo directo
let ultimoPuntero = 'mouse';
document.addEventListener('pointerdown', (event) => { ultimoPuntero = event.pointerType; }, { capture: true, passive: true });
export const fueConElDedo = () => ultimoPuntero === 'touch';

// ----- Ficha -----

let fichaAbierta = null;

export function cerrarFicha() {
    const ficha = fichaAbierta;
    fichaAbierta = null;
    ficha?.el.remove();
    ficha?.ramoEl.classList.remove('ramo-tocado');
    ficha?.alCerrar();
}

document.addEventListener('click', (event) => {
    if (fichaAbierta && !event.target.closest(`.ficha-ramo, ${RAMOS}`)) {
        cerrarFicha();
    }
});

/**
 * Mensaje y botones que corresponden según dónde está el ramo.
 * @param {Object} datos
 * @param {number|undefined} datos.semestre - Semestre en que está puesto, si lo está
 * @param {string} datos.etiqueta - Nombre del semestre donde está puesto ("3", "2-V")
 */
export function accionesDeRamo({ semestre, etiqueta, semestreActual, bloqueado, permitirBloqueados, esElectivo, elegido, alternar, configurar, verMas }) {
    const botones = [];
    let mensaje = '';

    if (esElectivo) {
        botones.push({ texto: elegido ? 'Cambiar electivo' : 'Elegir electivo', principal: !elegido, accion: configurar });
    }

    if (semestre !== undefined && semestre < semestreActual) {
        mensaje = `Ya está en tu semestre ${etiqueta}.`;
    } else if (semestre === semestreActual) {
        botones.push({ texto: 'Quitar', accion: alternar });
    } else if (bloqueado && !permitirBloqueados) {
        mensaje = 'Te faltan requisitos para tomarlo.';
    } else {
        if (semestre !== undefined) {
            mensaje = `Está en tu semestre ${etiqueta}.`;
        } else if (bloqueado) {
            mensaje = 'Te faltan requisitos, pero puedes agregarlo igual.';
        }
        botones.push({
            texto: semestre === undefined ? 'Agregar' : 'Traer a este semestre',
            principal: !botones.some((boton) => boton.principal),
            accion: alternar
        });
    }

    if (verMas) {
        botones.push({ texto: 'Ver más', accion: verMas });
    }
    return { mensaje, botones };
}

/**
 * @param {Object} datos
 * @param {HTMLElement} datos.ramoEl - Tarjeta que se tocó
 * @param {string[]} datos.abre - Códigos que se abren después
 * @param {(codigo: string) => string} datos.nombreDe
 * @param {() => void} datos.alCerrar - Para borrar los colores de la malla
 */
export function abrirFicha({ ramoEl, nombre, codigo, creditos, requisitos, abre, nombreDe, mensaje, botones, alCerrar }) {
    cerrarFicha();

    const el = document.createElement('section');
    el.className = 'ficha-ramo';
    el.setAttribute('aria-label', nombre);
    el.innerHTML = `
        <button type="button" class="ficha-cerrar" aria-label="Cerrar">✕</button>
        <h3></h3>
        <p class="ficha-datos"></p>
        <p class="ficha-linea" data-linea="requisitos"><span class="ficha-color requerido"></span><b>Necesitas</b> <span class="ficha-codigos"></span></p>
        <p class="ficha-linea" data-linea="abre"><span class="ficha-color abre"></span><b>Abre</b> <span class="ficha-codigos"></span></p>
        <p class="ficha-nombre" aria-live="polite" hidden></p>
        <p class="ficha-mensaje"></p>
        <div class="ficha-botones"></div>
    `;
    el.querySelector('h3').textContent = nombre;
    el.querySelector('.ficha-datos').textContent = [codigo, `${creditos} créditos`].filter(Boolean).join(' · ');

    const linea = (cual, texto) => {
        const fila = el.querySelector(`[data-linea="${cual}"]`);
        fila.hidden = !texto;
        pintarCodigos(fila.querySelector('.ficha-codigos'), texto, nombreDe);
    };
    linea('requisitos', (requisitos || '').replace(/\s*,\s*/g, ', ').replace(/\s*\/\s*/g, ' / '));
    linea('abre', abre.join(', '));

    // Solo códigos, para que las cadenas largas no llenen la pantalla: el nombre sale al tocar uno
    const nombreTocado = el.querySelector('.ficha-nombre');
    el.addEventListener('focusin', (event) => {
        if (event.target.matches('.codigo-con-nombre')) {
            nombreTocado.hidden = false;
            nombreTocado.textContent = `${event.target.textContent}: ${event.target.dataset.nombre}`;
        }
    });

    const mensajeEl = el.querySelector('.ficha-mensaje');
    mensajeEl.hidden = !mensaje;
    mensajeEl.textContent = mensaje;

    for (const { texto, principal, accion } of botones) {
        const boton = document.createElement('button');
        boton.type = 'button';
        boton.textContent = texto;
        boton.classList.toggle('principal', !!principal);
        boton.addEventListener('click', () => {
            cerrarFicha();
            accion();
        });
        el.querySelector('.ficha-botones').appendChild(boton);
    }
    el.querySelector('.ficha-cerrar').addEventListener('click', cerrarFicha);

    ramoEl.classList.add('ramo-tocado');
    document.body.appendChild(el);
    fichaAbierta = { el, ramoEl, alCerrar };

    // Que la ficha no tape justo el ramo que se tocó
    const tapado = ramoEl.getBoundingClientRect().bottom - el.getBoundingClientRect().top + 12;
    if (tapado > 0) {
        window.scrollBy({ top: tapado, behavior: 'smooth' });
    }
}

// ----- Barra de semestre -----

let barra = null;

function crearBarra() {
    barra = document.createElement('nav');
    barra.className = 'barra-semestre';
    barra.setAttribute('aria-label', 'Cambiar de semestre');
    barra.innerHTML = `
        <button type="button" aria-label="Semestre anterior">←</button>
        <button type="button" class="barra-centro"></button>
        <button type="button" aria-label="Semestre siguiente">→</button>
    `;
    const [anterior, centro, siguiente] = barra.children;
    const pulsar = (selector) => () => document.querySelector(selector)?.click();
    anterior.addEventListener('click', pulsar('#anterior-semestre, #generador-anterior'));
    siguiente.addEventListener('click', pulsar('#siguiente-semestre, #generador-siguiente'));

    // El centro lleva a "Arma tu semestre" y, si ya se está ahí, de vuelta a la malla
    centro.addEventListener('click', () => {
        const panel = document.querySelector('.generador-contenedor');
        if (panel.getBoundingClientRect().top < window.innerHeight * 0.6) {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
            window.scrollTo({ top: panel.getBoundingClientRect().top + window.scrollY - 64, behavior: 'smooth' });
        }
    });
    document.body.appendChild(barra);
}

/** Se llama cada vez que cambia el semestre o sus créditos. Solo se ve en pantallas angostas. */
export function actualizarBarra(etiqueta, creditos) {
    if (!barra) {
        crearBarra();
    }
    barra.querySelector('.barra-centro').textContent = `Semestre ${etiqueta} · ${creditos} créditos`;
    barra.firstElementChild.disabled = etiqueta === '1';
}
