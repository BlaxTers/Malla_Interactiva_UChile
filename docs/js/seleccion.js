import { guardarRamosSeleccionados, guardarRamosEnGenerador, estadoGlobal } from './estado.js';
import { isModoInfoActivo } from './ramoInfo.js';
import { limpiarYReordenarGenerador, actualizarTextoSemestre, actualizarCreditosSemestre } from './botones.js';
import { verificarRequisitos } from './requisitos.js';
import { expandirRamosAprobadosConPlantillasEspeciales, encontrarPlantillasConRamo } from './utils.js';
import { cargarRamosEnGenerador } from './generador.js';
import { getOpciones } from './opciones.js';

const esDispositivoTouch = () => {
    if (typeof window === 'undefined') {
        return false;
    }

    const tieneTouchNativo = ('ontouchstart' in window)
        || (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0);

    const tienePunteroCoarse = typeof window.matchMedia === 'function'
        ? window.matchMedia('(any-pointer: coarse)').matches
        : false;

    const sinHover = typeof window.matchMedia === 'function'
        ? window.matchMedia('(any-hover: none)').matches
        : false;

    return tieneTouchNativo || tienePunteroCoarse || sinHover;
};

let ramoPreviewTouchActivo = null;
let limpiezaGlobalTouchRegistrada = false;
let revisionPreviewTouch = 0;
let inicioTouchFueraMalla = null;
let touchFueraMallaSeMovio = false;
const RETARDO_PREVIEW_TOUCH_MS = 250;
let previewTouchPendiente = null;
let previewTouchTimeoutId = null;

const cancelarPreviewTouchPendiente = () => {
    previewTouchPendiente = null;
    if (previewTouchTimeoutId !== null) {
        clearTimeout(previewTouchTimeoutId);
        previewTouchTimeoutId = null;
    }
};

const limpiarMarcadoRequisitos = () => {
    document.querySelectorAll('.ramo-bloque.requerido').forEach((ramoRequerido) => {
        ramoRequerido.classList.remove('requerido');
    });
    document.querySelectorAll('.ramo-bloque.abre').forEach((ramoAbre) => {
        ramoAbre.classList.remove('abre');
    });
};

const asegurarLimpiezaGlobalTouch = () => {
    if (limpiezaGlobalTouchRegistrada || typeof document === 'undefined') {
        return;
    }

    limpiezaGlobalTouchRegistrada = true;
    document.addEventListener('touchstart', (event) => {
        if (!esDispositivoTouch()) {
            return;
        }

        const dentroDeRamo = event.target.closest('.ramo-bloque');
        if (dentroDeRamo) {
            inicioTouchFueraMalla = null;
            touchFueraMallaSeMovio = false;
            return;
        }

        if (!ramoPreviewTouchActivo) {
            return;
        }

        const toque = event.touches?.[0];
        inicioTouchFueraMalla = toque ? { x: toque.clientX, y: toque.clientY } : null;
        touchFueraMallaSeMovio = false;
    }, { passive: true, capture: true });

    document.addEventListener('touchmove', (event) => {
        if (!inicioTouchFueraMalla) {
            return;
        }

        const toque = event.touches?.[0];
        if (!toque) {
            return;
        }

        const dx = Math.abs(toque.clientX - inicioTouchFueraMalla.x);
        const dy = Math.abs(toque.clientY - inicioTouchFueraMalla.y);
        if (dx > 12 || dy > 12) {
            touchFueraMallaSeMovio = true;
        }
    }, { passive: true, capture: true });

    document.addEventListener('touchend', () => {
        if (!inicioTouchFueraMalla) {
            return;
        }

        const fueTapReal = !touchFueraMallaSeMovio;
        inicioTouchFueraMalla = null;
        touchFueraMallaSeMovio = false;

        if (fueTapReal && ramoPreviewTouchActivo) {
            ramoPreviewTouchActivo = null;
            limpiarMarcadoRequisitos();
        }
    }, { passive: true, capture: true });

    document.addEventListener('touchcancel', () => {
        inicioTouchFueraMalla = null;
        touchFueraMallaSeMovio = false;
    }, { passive: true, capture: true });
};

const marcarRequisitosDeRamo = async (ramo, revisionEsperada = null) => {
    limpiarMarcadoRequisitos();

    const textoRequisitos = ramo.dataset.requisitos;
    const grupos = await parsearRequisitos(textoRequisitos);

    if (revisionEsperada !== null && revisionEsperada !== revisionPreviewTouch) {
        return;
    }

    grupos.forEach((grupo) => {
        grupo.forEach((codigo) => {
            const ramoDiv = document.querySelector(`.ramo-bloque[data-codigo="${codigo}"]`);
            if (ramoDiv) {
                ramoDiv.classList.add('requerido');
            }

            const plantillas = encontrarPlantillasConRamo(codigo, estadoGlobal.ramosElectivos, window.datosCarrera);
            plantillas.forEach((codigoPlantilla) => {
                const plantillaDiv = document.querySelector(`.ramo-bloque[data-codigo="${codigoPlantilla}"]`);
                if (plantillaDiv) {
                    plantillaDiv.classList.add('requerido');
                }
            });
        });
    });

    const opciones = getOpciones();
    if (opciones.mostrarRamosQueAbre) {
        const codigoActual = ramo.dataset.codigo;
        const codigosQueAbre = obtenerRamosQueAbre(codigoActual);
        codigosQueAbre.forEach((codigo) => {
            document.querySelectorAll(`.ramo-bloque[data-codigo="${codigo}"]`).forEach((ramoAbierto) => {
                ramoAbierto.classList.add('abre');
            });
        });
    }
};

// Función para cargar el catálogo de equivalencias transitivas
const cargarCatalogoEquivalentes = () => {
    const opciones = getOpciones();
    if (!opciones.considerarEquivalentesAprobados) {
        return {};
    }
    return window.datosCarrera?.catalogoEquivalentes || {};
};

// Función para obtener lista de todos los ramos desde el DOM
const obtenerTodosLosRamos = () => {
    const ramos = {};
    document.querySelectorAll(".ramo-bloque").forEach(ramoDiv => {
        ramos[ramoDiv.dataset.codigo] = {
            nombre: ramoDiv.dataset.nombre,
            requisitos: ramoDiv.dataset.requisitos || "",
            equivalencias: ramoDiv.dataset.equivalencias || ""
        };
    });
    return ramos;
};

// Función para calcular estado del alumno (ramos aprobados y créditos)
const calcularEstadoAlumno = () => {
    let ramosAprobados = estadoGlobal.ramosEnGenerador
        .filter(r => r.semestre < estadoGlobal.semestreActual)
        .map(r => r.codigo);

    ramosAprobados = expandirRamosAprobadosConPlantillasEspeciales(
        ramosAprobados,
        estadoGlobal.ramosElectivos,
        window.datosCarrera
    );
    
    let creditos = 0;
    ramosAprobados.forEach(codigo => {
        const ramoDiv = document.querySelector(`.ramo-bloque[data-codigo="${codigo}"]`);
        const creditosDom = ramoDiv?.dataset?.creditos;
        const creditosGenerador = estadoGlobal.ramosEnGenerador.find((r) => r.codigo === codigo)?.creditos;
        const creditosPool = estadoGlobal.ramosFueraMalla?.find((r) => r.codigo === codigo)?.creditos;
        creditos += parseInt(creditosDom, 10) || parseInt(creditosGenerador, 10) || parseInt(creditosPool, 10) || 0;
    });
    
    return {
        ramos_aprobados: ramosAprobados,
        creditos: creditos
    };
};

// Función para verificar disponibilidad de ramos localmente
const verificarDisponibilidadRamos = async () => {
    try {
        const estado = calcularEstadoAlumno();
        const todosLosRamos = obtenerTodosLosRamos();
        const catalogoEquivalentes = cargarCatalogoEquivalentes();
        
        // Usar función local en vez de fetch a la API
        const datos = verificarRequisitos(
            estado.ramos_aprobados,
            estado.creditos,
            todosLosRamos,
            catalogoEquivalentes
        );
        
        return datos;
    } catch (error) {
        console.error("Error al verificar requisitos:", error);
        return { disponibles: [], bloqueados: [] };
    }
};

// Función para parsear requisitos desde texto y extraer información (usa equivalencias transitivas)
const parsearRequisitos = async (textoRequisitos) => {
    if (!textoRequisitos || textoRequisitos.trim() === "") {
        return [];
    }

    // Remover paréntesis
    let texto = textoRequisitos.replace(/[()]/g, "");

    // Separar por , o /
    const elementos = texto.split(/[,/]/).map(e => e.trim()).filter(e => e !== "");

    // Filtrar solo códigos de ramos (no AUTOR ni CR...)
    const codigosRequisito = elementos.filter(elem => (elem !== "AUTOR" && !elem.startsWith("CR") && elem.length > 0));

    // Cargar catálogo de equivalentes
    const catalogo = cargarCatalogoEquivalentes();

    // Para cada código de requisito, obtener su grupo de equivalentes (incluyéndose a sí mismo)
    const resultado = codigosRequisito.map(codigo => {
        const grupo = [codigo, ...(catalogo[codigo] || [])];
        // Filtrar duplicados y vacíos
        return Array.from(new Set(grupo)).filter(c => c.length > 0);
    });
    return resultado;
};

const extraerCodigosRequisito = (textoRequisitos) => {
    if (!textoRequisitos || textoRequisitos.trim() === "") {
        return [];
    }

    const texto = textoRequisitos.replace(/[()]/g, "");
    const elementos = texto.split(/[,/]/).map(e => e.trim()).filter(e => e !== "");
    return elementos.filter(elem => (elem !== "AUTOR" && !elem.startsWith("CR") && elem.length > 0));
};

const obtenerRamosQueAbre = (codigoRamo) => {
    if (!codigoRamo) {
        return new Set();
    }

    const codigosAbiertos = new Set();
    document.querySelectorAll('.ramo-bloque').forEach((ramoDiv) => {
        const codigoObjetivo = ramoDiv.dataset.codigo;
        if (!codigoObjetivo || codigoObjetivo === codigoRamo) {
            return;
        }

        const codigosReq = extraerCodigosRequisito(ramoDiv.dataset.requisitos || '');
        if (codigosReq.includes(codigoRamo)) {
            codigosAbiertos.add(codigoObjetivo);
        }
    });

    return codigosAbiertos;
};

// Función para actualizar los estados visuales de todos los ramos
export const actualizarEstadosRamos = async () => {
    // Primero, limpiar todas las clases de estado
    document.querySelectorAll(".ramo-bloque").forEach(ramo => {
        ramo.classList.remove("seleccionado", "tomado", "disponible", "bloqueado");
    });

    // Marcar ramos tomados (de semestres anteriores)
    estadoGlobal.ramosEnGenerador
        .filter(r => r.semestre < estadoGlobal.semestreActual)
        .forEach(({codigo}) => {
            const ramo = document.querySelector(`.ramo-bloque[data-codigo="${codigo}"]`);
            if (ramo) ramo.classList.add("tomado");
        });

    // Marcar ramos seleccionados (del semestre actual)
    estadoGlobal.ramosEnGenerador
        .filter(r => r.semestre === estadoGlobal.semestreActual)
        .forEach(({codigo}) => {
            const ramo = document.querySelector(`.ramo-bloque[data-codigo="${codigo}"]`);
            if (ramo) ramo.classList.add("seleccionado");
        });

    // Obtener disponibles y bloqueados desde el servidor
    const { disponibles, bloqueados } = await verificarDisponibilidadRamos();
    
    // Marcar ramos disponibles y bloqueados
    disponibles.forEach(codigo => {
        const ramos = document.querySelectorAll(`.ramo-bloque[data-codigo="${codigo}"]`);
        ramos.forEach(ramo => {
            if (!ramo.classList.contains("seleccionado") && !ramo.classList.contains("tomado")) {
                ramo.classList.add("disponible");
            }
        });
    });
    
    bloqueados.forEach(codigo => {
        const ramos = document.querySelectorAll(`.ramo-bloque[data-codigo="${codigo}"]`);
        ramos.forEach(ramo => {
            if (!ramo.classList.contains("seleccionado") && !ramo.classList.contains("tomado")) {
                ramo.classList.add("bloqueado");
            }
        });
    });
};

// Función para agregar listeners a los ramos para permitir la selección
export const agregarListenerAElementoRamo = (ramo) => {
    // Evitar duplicar listeners: marcar si ya se añadió
    if (ramo.dataset.listenerAdjunto === 'true') return;
    ramo.dataset.listenerAdjunto = 'true';

    asegurarLimpiezaGlobalTouch();

    ramo.addEventListener("click", (event) => {
        // Prevenir acción si el modo info está activo
        if (isModoInfoActivo()) {
            return;
        }
        
        // Prevenir acción en ramos tomados o bloqueados
        const opciones = getOpciones();
        const bloqueadoNoPermitido = ramo.classList.contains("bloqueado") && !opciones.permitirSeleccionarBloqueados;
        if (ramo.classList.contains("tomado") || bloqueadoNoPermitido) {
            return;
        }

        const nombre = ramo.dataset.nombre;
        const codigo = ramo.dataset.codigo;
        const yaSeleccionado = ramo.classList.contains("seleccionado");

        const ramoEnGenerador = estadoGlobal.ramosEnGenerador.find(r => r.codigo === codigo);
        if (!yaSeleccionado) {
            // Seleccionar el ramo
            if (!estadoGlobal.ramosSeleccionados.some(r => r.codigo === codigo)) {
                estadoGlobal.ramosSeleccionados.push({ nombre, codigo });
            }
            if (!ramoEnGenerador) {
                estadoGlobal.ramosEnGenerador.push({
                    nombre,
                    codigo,
                    semestre: estadoGlobal.semestreActual,
                    creditos: Number(ramo.dataset.creditos || 0)
                });
            }
            else if (ramoEnGenerador.semestre > estadoGlobal.semestreActual) {
                // Actualizar semestre si estaba en un semestre futuro
                ramoEnGenerador.semestre = estadoGlobal.semestreActual;
            }
        } else {
            // Deseleccionar el ramo (solo si estamos en el semestre actual)
            if (ramoEnGenerador && ramoEnGenerador.semestre === estadoGlobal.semestreActual) {
                estadoGlobal.ramosSeleccionados = estadoGlobal.ramosSeleccionados.filter(r => r.codigo !== codigo);
                estadoGlobal.ramosEnGenerador = estadoGlobal.ramosEnGenerador.filter(r => r.codigo !== codigo);
                guardarRamosSeleccionados();
                guardarRamosEnGenerador();
                // Solo limpiar y reordenar si existen ramos en semestres posteriores
                const hayPosteriores = estadoGlobal.ramosEnGenerador.some(r => r.semestre > estadoGlobal.semestreActual);
                if (hayPosteriores) {
                    limpiarYReordenarGenerador();
                } else {
                    actualizarEstadosRamos();
                }
                return;
            }
        }

        guardarRamosSeleccionados();
        guardarRamosEnGenerador();
        actualizarEstadosRamos();
        actualizarCreditosSemestre();
    });

    ramo.addEventListener("mouseover", async () => {
        if (esDispositivoTouch()) {
            return;
        }

        await marcarRequisitosDeRamo(ramo);
    });
    
    ramo.addEventListener("mouseout", () => {
        if (esDispositivoTouch()) {
            return;
        }

        limpiarMarcadoRequisitos();
    });

    ramo.addEventListener('pointerdown', (event) => {
        if (event.pointerType !== 'touch' || !esDispositivoTouch()) {
            return;
        }

        cancelarPreviewTouchPendiente();

        const revision = ++revisionPreviewTouch;
        previewTouchPendiente = {
            pointerId: event.pointerId,
            startX: event.clientX,
            startY: event.clientY,
            ramo,
            revision
        };

        previewTouchTimeoutId = window.setTimeout(async () => {
            const pendiente = previewTouchPendiente;
            if (!pendiente || pendiente.ramo !== ramo || pendiente.pointerId !== event.pointerId) {
                return;
            }

            previewTouchPendiente = null;
            previewTouchTimeoutId = null;
            ramoPreviewTouchActivo = ramo;
            await marcarRequisitosDeRamo(ramo, revision);
        }, RETARDO_PREVIEW_TOUCH_MS);
    }, { passive: true });

    ramo.addEventListener('pointermove', (event) => {
        if (event.pointerType !== 'touch' || !previewTouchPendiente) {
            return;
        }

        if (previewTouchPendiente.pointerId !== event.pointerId || previewTouchPendiente.ramo !== ramo) {
            return;
        }

        const dx = Math.abs(event.clientX - previewTouchPendiente.startX);
        const dy = Math.abs(event.clientY - previewTouchPendiente.startY);
        if (dx > 8 || dy > 8) {
            cancelarPreviewTouchPendiente();
        }
    }, { passive: true });

    const cancelarPreviewPorPointer = (event) => {
        if (event.pointerType !== 'touch' || !previewTouchPendiente) {
            return;
        }

        if (previewTouchPendiente.pointerId === event.pointerId && previewTouchPendiente.ramo === ramo) {
            cancelarPreviewTouchPendiente();
        }
    };

    ramo.addEventListener('pointerup', cancelarPreviewPorPointer, { passive: true });
    ramo.addEventListener('pointercancel', cancelarPreviewPorPointer, { passive: true });
    ramo.addEventListener('pointerleave', cancelarPreviewPorPointer, { passive: true });
};

export const agregarListenersDeRamo = () => {
    document.querySelectorAll(".ramo-bloque").forEach(ramo => {
        agregarListenerAElementoRamo(ramo);
    });
};

// Seleccionar/deseleccionar todos los ramos de un semestre desde el header
export const toggleSeleccionSemestre = async (semestre) => {
    const semestreNum = parseInt(semestre, 10);
    if (Number.isNaN(semestreNum)) return;

    await actualizarEstadosRamos();

    const ramosEnColumna = Array.from(document.querySelectorAll(`.ramo-bloque[data-semestre="${semestreNum}"]`));
    const ramosEnGenerador = estadoGlobal.ramosEnGenerador;

    const tieneSeleccionableFaltante = ramosEnColumna.some(ramo => {
        const opciones = getOpciones();
        const codigo = ramo.dataset.codigo;
        if (!codigo) return false;
        const existente = ramosEnGenerador.find(r => r.codigo === codigo);
        if (existente) return false;
        if (ramo.classList.contains('bloqueado') && !opciones.permitirSeleccionarBloqueados) return false;
        return true;
    });

    if (tieneSeleccionableFaltante) {
        // Seleccionar ramos faltantes del semestre clickeado
        ramosEnColumna.forEach(ramo => {
            const opciones = getOpciones();
            const codigo = ramo.dataset.codigo;
            const nombre = ramo.dataset.nombre;
            if (!codigo) return;
            if (ramo.classList.contains('bloqueado') && !opciones.permitirSeleccionarBloqueados) return;
            const existente = ramosEnGenerador.find(r => r.codigo === codigo);
            if (existente) return;
            ramosEnGenerador.push({
                nombre,
                codigo,
                semestre: estadoGlobal.semestreActual,
                creditos: Number(ramo.dataset.creditos || 0)
            });
        });
    } else {
        // Deseleccionar todos los ramos del semestre clickeado que están en el semestre actual
        const codigosEnColumna = ramosEnColumna.map(r => r.dataset.codigo).filter(c => c);
        estadoGlobal.ramosEnGenerador = ramosEnGenerador.filter(r => {
            const esDeLaColumna = codigosEnColumna.includes(r.codigo);
            const estaEnSemestreActual = r.semestre === estadoGlobal.semestreActual;
            return !(esDeLaColumna && estaEnSemestreActual);
        });
        
        // Si hay ramos en semestres posteriores, verificar y limpiar los que ya no cumplen requisitos
        const hayRamosPosteriores = estadoGlobal.ramosEnGenerador.some(r => r.semestre > estadoGlobal.semestreActual);
        if (hayRamosPosteriores) {
            guardarRamosSeleccionados();
            guardarRamosEnGenerador();
            limpiarYReordenarGenerador();
            return;
        }
    }

    guardarRamosSeleccionados();
    guardarRamosEnGenerador();
    cargarRamosEnGenerador();
    await actualizarEstadosRamos();
};
