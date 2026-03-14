import { cargarCarreras } from '$lib/server/carreras.js';

export async function load() {
    const carrerasFiltradas = await cargarCarreras();
    return {
        carrerasFiltradas
    };
}
