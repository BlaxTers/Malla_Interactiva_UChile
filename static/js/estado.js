
// Obtener el código de carrera actual desde la URL
function getCarreraCodigo() {
    const params = new URLSearchParams(window.location.search);
    return params.get('carrera') || 'default';
}

function getKey(base) {
    return `${base}_${getCarreraCodigo()}`;
}

export const estadoGlobal = {
    semestreActual: 1,
    ramosSeleccionados: JSON.parse(localStorage.getItem(getKey("ramosSeleccionados")) || "[]"),
    ramosEnGenerador: JSON.parse(localStorage.getItem(getKey("ramosEnGenerador")) || "[]"),
    ramosElectivos: JSON.parse(localStorage.getItem(getKey("ramosElectivos")) || "{}")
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