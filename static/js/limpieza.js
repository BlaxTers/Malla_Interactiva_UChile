/**
 * limpieza.js - Qué pasa con los semestres siguientes cuando se quita un ramo.
 * Lo usan la malla normal y la multimalla. No toca el DOM ni el estado: recibe listas y devuelve listas.
 */

import { perdioRequisito } from './requisitos.js';

const esVerano = (semestre) => Math.abs((Number(semestre || 0) % 1) - 0.5) < 0.001;

const semestresDe = (ramos) => [...new Set(ramos.map((r) => Number(r.semestre || 0)))].sort((a, b) => a - b);

/**
 * @param {Array} antes - Ramos del plan antes de quitar algo ({codigo, semestre, ...})
 * @param {Array} despues - Los mismos ramos, sin los que se quitaron
 * @param {number} semestreActual - Los semestres hasta este nunca cambian de número
 * @param {(previos: Array) => Object} calcularEstado - Estado del alumno si solo ha cursado `previos`
 * @param {(codigo: string) => string} requisitosDe - Texto de requisitos de un ramo
 * @returns {Array} Plan resultante
 */
export function limpiarPlan({ antes, despues, semestreActual, calcularEstado, requisitosDe }) {
    const codigosRestantes = new Set(despues.map((r) => r.codigo));
    const quitados = antes.filter((r) => !codigosRestantes.has(r.codigo));
    if (!quitados.length) {
        return despues;
    }

    const desde = Math.min(...quitados.map((r) => Number(r.semestre || 0)));
    let plan = [...despues];

    // Se avanza semestre a semestre para que cada ramo se evalúe con todo lo cursado antes que él.
    // Sale el que perdió algo que pedía. Uno que ya estaba bloqueado por otra cosa se queda: fue elegido a propósito.
    for (const semestre of semestresDe(despues).filter((s) => s > desde)) {
        const estadoAntes = calcularEstado(antes.filter((r) => Number(r.semestre) < semestre));
        const estadoAhora = calcularEstado(plan.filter((r) => Number(r.semestre) < semestre));
        plan = plan.filter((r) =>
            Number(r.semestre) !== semestre || !perdioRequisito(requisitosDe(r.codigo), estadoAntes, estadoAhora)
        );
    }

    return cerrarHuecos(antes, plan, Number(semestreActual || 1));
}

// Si un semestre futuro quedó vacío por la limpieza, los siguientes se adelantan un lugar.
// Con semestres de verano de por medio no se mueve nada: un ramo regular podría terminar en verano.
function cerrarHuecos(antes, plan, semestreActual) {
    const ocupados = new Set(semestresDe(plan));
    const vaciados = semestresDe(antes).filter((s) => s > semestreActual && !ocupados.has(s));
    const hayVerano = semestresDe(antes).some((s) => s > semestreActual && esVerano(s));
    if (!vaciados.length || hayVerano) {
        return plan;
    }

    return plan.map((r) => {
        const corrimiento = vaciados.filter((s) => s < Number(r.semestre)).length;
        return corrimiento ? { ...r, semestre: Number(r.semestre) - corrimiento } : r;
    });
}
