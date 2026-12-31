import { getCarreraCodigoActual } from './carreraActual.js';
import { ocultarAviso } from './avisos.js';

export const estadoGlobal = {
    semestreActual: cargarSemestreActual(),
    ramosSeleccionados: JSON.parse(localStorage.getItem(getKey("ramosSeleccionados")) || "[]"),
    ramosEnGenerador: JSON.parse(localStorage.getItem(getKey("ramosEnGenerador")) || "[]"),
    ramosElectivos: JSON.parse(localStorage.getItem(getKey("ramosElectivos")) || "{}"),
    ramosFueraMalla: JSON.parse(localStorage.getItem(getKey("ramosFueraMalla")) || "[]"),
    semestresVeranoActivos: cargarSemestresVeranoActivos()
}

const semestresVeranoEnGenerador = estadoGlobal.ramosEnGenerador
    .map((ramo) => Number(ramo?.semestre || 0))
    .filter((semestre) => esSemestreVerano(semestre));

estadoGlobal.semestresVeranoActivos = normalizarSemestresVeranoActivos([
    ...(estadoGlobal.semestresVeranoActivos || []),
    ...semestresVeranoEnGenerador,
    estadoGlobal.semestreActual
]);

// Funciones para guardar los ramos seleccionados y en el generador en el localStorage
export const guardarRamosSeleccionados = () => {
    localStorage.setItem(getKey("ramosSeleccionados"), JSON.stringify(estadoGlobal.ramosSeleccionados));
};

export const guardarRamosEnGenerador = async () => {
    ocultarAviso();
    localStorage.setItem(getKey("ramosEnGenerador"), JSON.stringify(estadoGlobal.ramosEnGenerador));
    // Importación dinámica para evitar dependencia circular
    const { cargarRamosEnGenerador } = await import('./generador.js');
    cargarRamosEnGenerador();
};

export const guardarRamosElectivos = () => {
    ocultarAviso();
    localStorage.setItem(getKey("ramosElectivos"), JSON.stringify(estadoGlobal.ramosElectivos));
};

export const guardarRamosFueraMalla = () => {
    ocultarAviso();
    localStorage.setItem(getKey("ramosFueraMalla"), JSON.stringify(estadoGlobal.ramosFueraMalla));
};

export const guardarSemestreActual = () => {
    ocultarAviso();
    localStorage.setItem(getKey("semestreActual"), JSON.stringify(estadoGlobal.semestreActual));
};

export const guardarSemestresVeranoActivos = () => {
    localStorage.setItem(getKey("semestresVeranoActivos"), JSON.stringify(estadoGlobal.semestresVeranoActivos || []));
};

const PARTES_DEL_PLAN = ["ramosSeleccionados", "ramosEnGenerador", "ramosElectivos", "ramosFueraMalla", "semestreActual", "semestresVeranoActivos"];

// Reemplaza el plan guardado de una malla. Para verlo hay que recargar la página o ir a esa malla.
export const reemplazarPlanGuardado = (carrera, plan) => {
    PARTES_DEL_PLAN.forEach((parte) => localStorage.setItem(`${parte}_${carrera}`, JSON.stringify(plan[parte])));
};

// Lee el plan guardado de cualquier malla. Las partes que nunca se guardaron quedan en null.
export const leerPlanGuardado = (carrera) => Object.fromEntries(PARTES_DEL_PLAN.map((parte) => {
    try {
        return [parte, JSON.parse(localStorage.getItem(`${parte}_${carrera}`))];
    } catch {
        return [parte, null];
    }
}));

// Copia del plan completo, para poder deshacer
export const copiarPlan = () => JSON.stringify(estadoGlobal);

// Obtener el código de carrera actual desde la URL
function getCarreraCodigo() {
    return getCarreraCodigoActual() || 'default';
}

function getKey(base) {
    return `${base}_${getCarreraCodigo()}`;
}

function cargarSemestreActual() {
    const guardado = Number.parseFloat(localStorage.getItem(getKey("semestreActual")) || "1");
    if (!Number.isFinite(guardado) || guardado < 1) {
        return 1;
    }
    return guardado;
}

function esSemestreVerano(semestre) {
    const valor = Number(semestre || 0);
    return Number.isFinite(valor) && Math.abs((valor % 1) - 0.5) < 0.001;
}

function normalizarSemestresVeranoActivos(lista = []) {
    const vistos = new Set();
    for (const valor of lista) {
        const semestre = Number(valor || 0);
        if (esSemestreVerano(semestre)) {
            vistos.add(Number(semestre.toFixed(1)));
        }
    }
    return [...vistos].sort((a, b) => a - b);
}

function cargarSemestresVeranoActivos() {
    try {
        const data = JSON.parse(localStorage.getItem(getKey("semestresVeranoActivos")) || "[]");
        if (!Array.isArray(data)) {
            return [];
        }
        return normalizarSemestresVeranoActivos(data);
    } catch {
        return [];
    }
}