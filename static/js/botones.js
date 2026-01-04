import { estadoGlobal } from './estado.js';
import { cargarRamosEnGenerador } from './generador.js';
import { actualizarEstadosRamos } from './seleccion.js';

// Función para englobar la lógica de posicionamiento de ramos por semestre
export const actualizarTextoSemestre = () => {
    const texto = `Seleccione los ramos del semestre ${estadoGlobal.semestreActual}:`;
    document.querySelector("#semestre-actual").textContent = texto;
};

// Botones
export const siguienteSemestre = () => {
    if (estadoGlobal.semestreActual >= 18) {
        alert("Ya no puedes agregar más semestres.");
        return;
    }
    estadoGlobal.semestreActual++;
    actualizarTextoSemestre();
    cargarRamosEnGenerador();
    actualizarEstadosRamos();
};

export const anteriorSemestre = () => {
    if (estadoGlobal.semestreActual <= 1) {
        alert("Ya no puedes retroceder más semestres.");
        return;
    }
    estadoGlobal.semestreActual--;
    actualizarTextoSemestre();
    cargarRamosEnGenerador();
    actualizarEstadosRamos();
};
