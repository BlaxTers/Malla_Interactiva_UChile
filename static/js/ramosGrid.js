// Pone un ramo en su lugar bajo el encabezado de su semestre. "indice" es su posición en el grupo, desde 0.
// Los grupos sin número de semestre pueden ocupar varias columnas.
export const ubicarEnSemestre = (ramo, semestre, indice) => {
    const header = document.querySelector(`.semestre-header[data-semestre="${semestre}"]`);
    const columna = Number(header?.dataset.columna || semestre);
    const ancho = Number(header?.dataset.ancho || 1);
    ramo.style.gridColumnStart = columna + (indice % ancho);
    ramo.style.gridRowStart = Math.floor(indice / ancho) + 1;
};

// Función para posicionar los ramos en el grid por semestre
export const posicionarRamosPorSemestre= () => {
    const cantidadPorSemestre = {};
    document.querySelectorAll(".ramo-bloque").forEach((ramo) => {
        const semestre = ramo.dataset.semestre;
        const indice = cantidadPorSemestre[semestre] || 0;
        ubicarEnSemestre(ramo, semestre, indice);
        cantidadPorSemestre[semestre] = indice + 1;
    });
}
