/**
 * guia.js - Recorrido con textos flotantes: ilumina una zona y explica qué es, cómo se usa y para qué sirve.
 * Los textos están en guiaPasos.js. Cada paso es:
 *   { titulo, texto (HTML, o función que lo devuelve), paraQue?, zona: () => Element | Element[], antes?: () => void, despues?: (siguiente?: Paso) => void }
 * paraQue solo va cuando el texto no lo deja claro por sí solo.
 * Un paso cuya zona no existe o no se ve en la página se salta.
 */

const MARGEN = 12;
const PANTALLA_CHICA = 640;
const claveVista = (id) => `malla_guia_vista_${id}`;

let guiaAbierta = false;

const zonasDe = (paso) => [paso.zona()].flat().filter((el) => el?.getClientRects().length);

function yaLaVio(id) {
    try {
        return localStorage.getItem(claveVista(id)) === 'si';
    } catch {
        return true;
    }
}

function marcarVista(id) {
    try {
        localStorage.setItem(claveVista(id), 'si');
    } catch {
        // Sin localStorage la invitación simplemente vuelve a aparecer
    }
}

// Rectángulo que cubre todas las zonas, recortado a lo que se ve en pantalla
function rectanguloVisible(elementos) {
    const rects = elementos.map((el) => {
        const r = el.getBoundingClientRect();
        // En la multimalla cada carrera se desplaza por dentro: lo que queda escondido no cuenta
        const marco = el.closest('.malla-rows')?.getBoundingClientRect() || r;
        return {
            left: r.left,
            right: r.right,
            top: Math.min(Math.max(r.top, marco.top), marco.bottom),
            bottom: Math.max(Math.min(r.bottom, marco.bottom), marco.top)
        };
    });
    const izquierda = Math.max(4, Math.min(...rects.map((r) => r.left)) - 6);
    const arriba = Math.max(4, Math.min(...rects.map((r) => r.top)) - 6);
    const derecha = Math.min(window.innerWidth - 4, Math.max(...rects.map((r) => r.right)) + 6);
    const abajo = Math.min(window.innerHeight - 4, Math.max(...rects.map((r) => r.bottom)) + 6);
    return { izquierda, arriba, derecha, abajo };
}

// Busca un lado con espacio; si la zona ocupa casi todo, la tarjeta va sobre ella en la esquina inferior
function ubicarTarjeta(tarjeta, zona) {
    const { offsetWidth: ancho, offsetHeight: alto } = tarjeta;
    const maxX = window.innerWidth - ancho - MARGEN;
    const maxY = window.innerHeight - alto - MARGEN;
    const dentro = (valor, max) => Math.max(MARGEN, Math.min(valor, max));

    if (window.innerWidth <= PANTALLA_CHICA) {
        const zonaAbajo = zona.arriba + zona.abajo > window.innerHeight;
        return { x: MARGEN, y: zonaAbajo ? MARGEN : maxY };
    }
    if (zona.derecha + MARGEN <= maxX) {
        return { x: zona.derecha + MARGEN, y: dentro(zona.arriba, maxY) };
    }
    if (zona.izquierda - MARGEN - ancho >= MARGEN) {
        return { x: zona.izquierda - MARGEN - ancho, y: dentro(zona.arriba, maxY) };
    }
    if (zona.abajo + MARGEN <= maxY) {
        return { x: dentro(zona.izquierda, maxX), y: zona.abajo + MARGEN };
    }
    if (zona.arriba - MARGEN - alto >= MARGEN) {
        return { x: dentro(zona.izquierda, maxX), y: zona.arriba - MARGEN - alto };
    }
    return { x: maxX, y: maxY };
}

export function abrirGuia({ id, pasos }) {
    if (guiaAbierta) {
        return;
    }

    // El panel puede estar escondido: se muestra durante la guía y después queda como estaba
    const panel = document.querySelector('.generador-malla');
    const panelEscondido = panel?.classList.contains('oculto');
    const alternarPanel = () => document.getElementById('toggle-generador')?.click();
    if (panelEscondido) {
        alternarPanel();
    }

    const visibles = pasos.filter((paso) => zonasDe(paso).length);
    if (!visibles.length) {
        return;
    }

    guiaAbierta = true;
    marcarVista(id);
    document.querySelector('.guia-invitacion')?.remove();

    const focoAnterior = document.activeElement;
    const scrollAnterior = { x: window.scrollX, y: window.scrollY };
    const raiz = document.createElement('div');
    raiz.className = 'guia';
    raiz.innerHTML = `
        <div class="guia-foco"></div>
        <section class="guia-tarjeta" role="dialog" aria-modal="true" aria-labelledby="guia-titulo">
            <div class="guia-cabecera">
                <select class="guia-indice" aria-label="Ir a un tema de la guía"></select>
                <button type="button" class="guia-cerrar" aria-label="Cerrar guía">✕</button>
            </div>
            <div class="guia-cuerpo" aria-live="polite">
                <h2 id="guia-titulo"></h2>
                <div class="guia-texto"></div>
                <p class="guia-para-que"></p>
            </div>
            <div class="guia-botones">
                <button type="button" class="guia-anterior">Anterior</button>
                <button type="button" class="guia-siguiente"></button>
            </div>
        </section>
    `;
    const $ = (selector) => raiz.querySelector(selector);
    const foco = $('.guia-foco');
    const tarjeta = $('.guia-tarjeta');
    const indice = $('.guia-indice');
    visibles.forEach((paso, i) => indice.add(new Option(`${i + 1} de ${visibles.length} · ${paso.titulo}`, String(i))));

    // Lo de atrás se ve pero no se puede tocar, para no cambiar la malla sin querer
    const deAtras = [...document.body.children].filter((el) => !el.inert);
    deAtras.forEach((el) => { el.inert = true; });
    document.body.appendChild(raiz);

    let actual = -1;

    const ubicar = () => {
        const zona = rectanguloVisible(zonasDe(visibles[actual]));
        Object.assign(foco.style, {
            left: `${zona.izquierda}px`,
            top: `${zona.arriba}px`,
            width: `${Math.max(0, zona.derecha - zona.izquierda)}px`,
            height: `${Math.max(0, zona.abajo - zona.arriba)}px`
        });
        const { x, y } = ubicarTarjeta(tarjeta, zona);
        tarjeta.style.left = `${x}px`;
        tarjeta.style.top = `${y}px`;
    };

    const irA = (n) => {
        visibles[actual]?.despues?.(visibles[n]);
        actual = n;
        const paso = visibles[actual];
        paso.antes?.();

        $('#guia-titulo').textContent = paso.titulo;
        $('.guia-texto').innerHTML = typeof paso.texto === 'function' ? paso.texto() : paso.texto;
        $('.guia-para-que').hidden = !paso.paraQue;
        $('.guia-para-que').innerHTML = paso.paraQue ? `<strong>Para qué sirve:</strong> ${paso.paraQue}` : '';
        $('.guia-cuerpo').scrollTop = 0;
        indice.value = String(actual);
        $('.guia-anterior').disabled = actual === 0;
        $('.guia-siguiente').textContent = actual === visibles.length - 1 ? 'Terminar' : 'Siguiente';

        const [primera] = zonasDe(paso);
        const cabe = primera.offsetHeight < window.innerHeight * 0.6;
        const enCelular = window.innerWidth <= PANTALLA_CHICA;
        primera.scrollIntoView({ block: cabe && !enCelular ? 'center' : 'start', inline: 'center' });
        if (enCelular || !cabe) {
            window.scrollBy(0, -90); // deja libre la barra de botones de arriba
        }
        ubicar();
        // El resaltado de requisitos de la malla termina de pintarse un instante después
        requestAnimationFrame(() => guiaAbierta && ubicar());
    };

    const cerrar = () => {
        visibles[actual]?.despues?.();
        document.removeEventListener('keydown', alTeclear, true);
        window.removeEventListener('resize', ubicar);
        window.removeEventListener('scroll', ubicar, true);
        raiz.remove();
        deAtras.forEach((el) => { el.inert = false; });
        if (panelEscondido) {
            alternarPanel();
        }
        window.scrollTo(scrollAnterior.x, scrollAnterior.y);
        focoAnterior?.focus?.({ preventScroll: true });
        guiaAbierta = false;
    };

    const siguiente = () => (actual === visibles.length - 1 ? cerrar() : irA(actual + 1));

    const alTeclear = (event) => {
        const enIndice = event.target === indice;
        if (event.key === 'Escape') {
            cerrar();
        } else if (event.key === 'ArrowRight' && !enIndice) {
            siguiente();
        } else if (event.key === 'ArrowLeft' && !enIndice && actual > 0) {
            irA(actual - 1);
        } else {
            return;
        }
        event.preventDefault();
        event.stopPropagation();
    };

    raiz.addEventListener('click', (event) => event.stopPropagation());
    $('.guia-cerrar').addEventListener('click', cerrar);
    $('.guia-siguiente').addEventListener('click', siguiente);
    $('.guia-anterior').addEventListener('click', () => irA(actual - 1));
    indice.addEventListener('change', () => irA(Number(indice.value)));
    document.addEventListener('keydown', alTeclear, true);
    window.addEventListener('resize', ubicar);
    window.addEventListener('scroll', ubicar, true);

    irA(0);
    $('.guia-siguiente').focus({ preventScroll: true });
}

/** Agrega un botón "Guía" en el encabezado de una ventana, junto al de cerrar. */
export function agregarBotonGuia(ventana, guia) {
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'guia-boton-ventana';
    boton.textContent = '? Guía';
    boton.title = 'Ver qué hace cada parte de esta ventana';
    boton.addEventListener('click', () => abrirGuia(guia));
    ventana.querySelector('.modal-cerrar').before(boton);
}

/** Agrega el botón "Guía" arriba y, la primera vez, una invitación a verla. */
export function initGuia({ id, pasos }) {
    const controles = document.querySelector('.top-controls');
    if (!controles || document.getElementById('guia-toggle')) {
        return;
    }

    const boton = document.createElement('button');
    boton.id = 'guia-toggle';
    boton.type = 'button';
    boton.className = 'options-toggle';
    boton.textContent = '? Guía';
    boton.title = 'Ver qué hace cada zona de esta página';
    boton.addEventListener('click', () => abrirGuia({ id, pasos }));
    controles.insertBefore(boton, document.getElementById('opciones-toggle'));

    if (yaLaVio(id)) {
        return;
    }

    const invitacion = document.createElement('aside');
    invitacion.className = 'guia-invitacion';
    invitacion.setAttribute('aria-label', 'Guía de esta página');
    invitacion.innerHTML = `
        <p><strong>¿Primera vez aquí?</strong> Te muestro para qué sirve cada zona de la página.</p>
        <div class="guia-botones">
            <button type="button" class="guia-anterior">Ahora no</button>
            <button type="button" class="guia-siguiente">Ver la guía</button>
        </div>
    `;
    invitacion.querySelector('.guia-siguiente').addEventListener('click', () => abrirGuia({ id, pasos }));
    invitacion.querySelector('.guia-anterior').addEventListener('click', () => {
        marcarVista(id);
        invitacion.remove();
    });
    document.body.appendChild(invitacion);
}
