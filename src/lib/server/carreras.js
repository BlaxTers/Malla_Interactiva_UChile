import { readFile } from 'node:fs/promises';
import path from 'node:path';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const CARRERAS_FILE = path.join(DATA_DIR, 'carreras.json');

export async function cargarCarreras() {
    const contenido = await readFile(CARRERAS_FILE, 'utf-8');
    return JSON.parse(contenido);
}

export async function buscarCarreraPorCodigo(carrCodigo) {
    const carreras = await cargarCarreras();

    for (const [categoria, lista] of Object.entries(carreras)) {
        if (!Array.isArray(lista)) {
            continue;
        }

        const encontrada = lista.find((carrera) => String(carrera?.carr_codigo || '') === String(carrCodigo));
        if (encontrada) {
            return {
                categoria,
                carrera: encontrada
            };
        }
    }

    return null;
}
