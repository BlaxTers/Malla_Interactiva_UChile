import { cargarCarreras } from '$lib/server/carreras.js';

export async function load() {
    return {
        carreras: await cargarCarreras()
    };
}
