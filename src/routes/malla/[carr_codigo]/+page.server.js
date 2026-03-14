import { error } from '@sveltejs/kit';
import { cargarDatosMalla } from '$lib/server/malla.js';

export async function load({ params }) {
    const resultado = await cargarDatosMalla(params.carr_codigo);

    if (!resultado) {
        throw error(404, 'Carrera no encontrada');
    }

    return resultado;
}
