import { access, readFile } from 'node:fs/promises';
import path from 'node:path';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const CARRERAS_FILE = path.join(DATA_DIR, 'carreras.json');

function normalizarCategoria(categoria) {
    return String(categoria || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/\s+/g, '_');
}

async function existeArchivo(rutaArchivo) {
    try {
        await access(rutaArchivo);
        return true;
    } catch {
        return false;
    }
}

async function tieneDatosMalla(categoria, codigo) {
    const categoriaRuta = normalizarCategoria(categoria);
    const codigoRuta = String(codigo || '').toLowerCase();
    const base = path.join(DATA_DIR, 'carreras', categoriaRuta, codigoRuta);
    const [tieneRamos, tieneElectivos] = await Promise.all([
        existeArchivo(path.join(base, 'ramos.json')),
        existeArchivo(path.join(base, 'electivos.json'))
    ]);
    return tieneRamos && tieneElectivos;
}

let carrerasFiltradasCache = null;

export async function cargarCarreras() {
    if (carrerasFiltradasCache) {
        return carrerasFiltradasCache;
    }

    const contenido = await readFile(CARRERAS_FILE, 'utf-8');
    const carrerasRaw = JSON.parse(contenido);

    const resultado = {};
    for (const [categoria, lista] of Object.entries(carrerasRaw)) {
        if (!Array.isArray(lista)) {
            continue;
        }
        const checks = await Promise.all(
            lista.map(async (carrera) => ({
                carrera,
                ok: await tieneDatosMalla(categoria, carrera?.codigo)
            }))
        );
        resultado[categoria] = checks.filter((c) => c.ok).map((c) => c.carrera);
    }

    carrerasFiltradasCache = resultado;
    return resultado;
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
