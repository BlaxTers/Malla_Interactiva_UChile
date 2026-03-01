// Variables globales para el estado actual de la aplicación
export const estadoGlobal = {
    semestreActual: 1,
    ramosSeleccionados: JSON.parse(localStorage.getItem("ramosSeleccionados") || "[]"),
    ramosEnGenerador: JSON.parse(localStorage.getItem("ramosEnGenerador") || "[]")
}

// Funciones para guardar los ramos seleccionados y en el generador en el localStorage
export const guardarRamosSeleccionados = () => {
    localStorage.setItem("ramosSeleccionados", JSON.stringify(estadoGlobal.ramosSeleccionados));
};

export const guardarRamosEnGenerador = async () => {
    localStorage.setItem("ramosEnGenerador", JSON.stringify(estadoGlobal.ramosEnGenerador));
    // Importación dinámica para evitar dependencia circular
    const { cargarRamosEnGenerador } = await import('./generador.js');
    cargarRamosEnGenerador();
};