export const estadoGlobal = {
    semestreActual: cargarSemestreActual(),
    ramosSeleccionados: JSON.parse(localStorage.getItem(getKey("ramosSeleccionados")) || "[]"),
    ramosEnGenerador: JSON.parse(localStorage.getItem(getKey("ramosEnGenerador")) || "[]"),
    ramosElectivos: JSON.parse(localStorage.getItem(getKey("ramosElectivos")) || "{}"),
    ramosFueraMalla: JSON.parse(localStorage.getItem(getKey("ramosFueraMalla")) || "[]")
}

// Funciones para guardar los ramos seleccionados y en el generador en el localStorage
export const guardarRamosSeleccionados = () => {
    localStorage.setItem(getKey("ramosSeleccionados"), JSON.stringify(estadoGlobal.ramosSeleccionados));
};

export const guardarRamosEnGenerador = async () => {
    localStorage.setItem(getKey("ramosEnGenerador"), JSON.stringify(estadoGlobal.ramosEnGenerador));
    // Importación dinámica para evitar dependencia circular
    const { cargarRamosEnGenerador } = await import('./generador.js');
    cargarRamosEnGenerador();
};

export const guardarRamosElectivos = () => {
    localStorage.setItem(getKey("ramosElectivos"), JSON.stringify(estadoGlobal.ramosElectivos));
};

export const guardarRamosFueraMalla = () => {
    localStorage.setItem(getKey("ramosFueraMalla"), JSON.stringify(estadoGlobal.ramosFueraMalla));
};

export const guardarSemestreActual = () => {
    localStorage.setItem(getKey("semestreActual"), JSON.stringify(estadoGlobal.semestreActual));
};

// Obtener el código de carrera actual desde la URL
function getCarreraCodigo() {
    const params = new URLSearchParams(window.location.search);
    return params.get('carrera') || 'default';
}

function getKey(base) {
    return `${base}_${getCarreraCodigo()}`;
}

function cargarSemestreActual() {
    const guardado = Number.parseInt(localStorage.getItem(getKey("semestreActual")) || "1", 10);
    if (!Number.isFinite(guardado) || guardado < 1) {
        return 1;
    }
    return guardado;
}