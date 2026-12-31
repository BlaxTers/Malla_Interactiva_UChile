/**
 * irAHorario.js - Abre el horario tentativo con los ramos de un semestre del plan.
 * Lo usan la malla normal y la multimalla.
 */

import { estacionDeSemestre, mostrarAviso } from './avisos.js';
import { quitarTildes } from './utils.js';

/** Se abre en otra pestaña: en la multimalla, lo que no se ha guardado se pierde al salir de la página. */
export function verHorarioDelSemestre(codigos, semestre) {
    if (!codigos.length) {
        mostrarAviso({ texto: 'Primero elige ramos para este semestre', discreto: true });
        return;
    }
    const url = new URL('../horario', import.meta.url);
    url.searchParams.set('epoca', quitarTildes(estacionDeSemestre(semestre)));
    url.searchParams.set('ramos', codigos.join(','));
    window.open(url, '_blank');
}
