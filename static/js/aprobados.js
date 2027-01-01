/**
 * aprobados.js - Ramos marcados como aprobados en la página de avance.
 * Van aparte de los planes, así marcar un ramo nunca cambia el plan.
 *
 * La clave de un plan es 'malla:<codigo>', 'multimalla:<id de la configuración>' o 'archivo:<id>'.
 */

export const APROBADOS_KEY = 'ramos_aprobados_v1';

function leerTodos() {
    try {
        const datos = JSON.parse(localStorage.getItem(APROBADOS_KEY));
        return datos && typeof datos === 'object' ? datos : {};
    } catch {
        return {};
    }
}

export function leerAprobados(clave) {
    const lista = leerTodos()[clave];
    return Array.isArray(lista) ? lista : [];
}

/** Con una lista vacía, el plan deja de ocupar espacio. */
export function guardarAprobados(clave, codigos) {
    const todos = leerTodos();
    if (codigos.length) {
        todos[clave] = codigos;
    } else {
        delete todos[clave];
    }
    localStorage.setItem(APROBADOS_KEY, JSON.stringify(todos));
}

/** Se abre en otra pestaña, igual que el horario, para no perder lo que se está armando. */
export function verAvance(clave) {
    const url = new URL('../avance', import.meta.url);
    url.searchParams.set('plan', clave);
    window.open(url, '_blank');
}
