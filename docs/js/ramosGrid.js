// Función para posicionar los ramos en el grid por semestre
export const posicionarRamosPorSemestre= () => {
    const ramosPorSemestre = {};
    document.querySelectorAll(".ramo-bloque").forEach((ramo) => {
        const sem = parseInt(ramo.dataset.semestre, 10);
        if (!ramosPorSemestre[sem]) {
            ramosPorSemestre[sem] = [];
        }
        ramosPorSemestre[sem].push(ramo);
        ramo.style.gridColumnStart = sem;
        ramo.style.gridRowStart = ramosPorSemestre[sem].length;
    });
}
