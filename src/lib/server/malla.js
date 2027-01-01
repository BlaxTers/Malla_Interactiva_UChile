import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { buscarCarreraPorCodigo } from '$lib/server/carreras.js';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const CATALOGO_FILE = path.join(DATA_DIR, 'catalogo.json');

function quitarTildes(texto) {
    return String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function normalizarCategoriaRuta(categoria) {
    return quitarTildes(categoria).toLowerCase().replace(/\s+/g, '_');
}

async function leerJson(pathArchivo, fallback) {
    try {
        const contenido = await readFile(pathArchivo, 'utf-8');
        return JSON.parse(contenido);
    } catch (error) {
        if (error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT') {
            return fallback;
        }
        throw error;
    }
}

function obtenerPlantillasElectivos(configElectivos = {}) {
    const plantillas = [];
    const validacionesEspeciales = configElectivos._validaciones_especiales || {};
    const idsEspeciales = new Set();

    if (validacionesEspeciales.bloque_principal) {
        idsEspeciales.add(validacionesEspeciales.bloque_principal);
    }
    if (validacionesEspeciales.bloque_otras) {
        idsEspeciales.add(validacionesEspeciales.bloque_otras);
    }

    for (const [codigoPlantilla, info] of Object.entries(configElectivos)) {
        if (codigoPlantilla.startsWith('_')) {
            continue;
        }

        const esEspecial = idsEspeciales.has(info.bloque_id);
        plantillas.push({
            codigo: codigoPlantilla,
            nombre: info.nombre_alt || info.nombre,
            creditos: info.creditos,
            semestre: String(info.semestre),
            bloque_id: info.bloque_id,
            requisitos: '',
            equivalencias: '',
            url_programa: '',
            estaciones: [],
            ultimo_anio: null,
            es_electivo: true,
            nota: esEspecial && validacionesEspeciales.nota ? validacionesEspeciales.nota : ''
        });
    }

    return plantillas;
}

// Las columnas sin número (0 o negativas) van al final: ver tituloSemestre en lib/utils/malla.js
function ordenSemestre(semestre) {
    const numero = Number.parseInt(semestre, 10);
    return numero > 0 ? numero : 1000 - numero;
}

// Los grupos sin número pueden tener muchos ramos: se reparten en columnas de hasta 6
const RAMOS_POR_COLUMNA = 6;

function agruparRamosPorSemestre(ramos = []) {
    const grupos = new Map();

    for (const ramo of ramos) {
        const semestre = String(ramo?.semestre ?? '');
        if (!grupos.has(semestre)) {
            grupos.set(semestre, []);
        }
        grupos.get(semestre).push(ramo);
    }

    let columnaLibre = 0;

    return [...grupos.entries()]
        .sort(([semA], [semB]) => ordenSemestre(semA) - ordenSemestre(semB))
        .map(([semestre, lista]) => {
            const ancho = Number.parseInt(semestre, 10) > 0 ? 1 : Math.ceil(lista.length / RAMOS_POR_COLUMNA);
            const columnIndex = columnaLibre;
            columnaLibre += ancho;

            return {
                semestre,
                columnIndex,
                ancho,
                ramos: lista.map((ramo, i) => ({
                    ...ramo,
                    columnIndex: columnIndex + (i % ancho),
                    rowIndex: Math.floor(i / ancho)
                }))
            };
        });
}

function recopilarCodigosCatalogo(ramos, electivos) {
    const codigos = new Set(Object.keys(ramos || {}));

    for (const bloque of Object.values(electivos || {})) {
        const ramosValidos = Array.isArray(bloque?.ramos_validos) ? bloque.ramos_validos : [];
        for (const ramo of ramosValidos) {
            if (ramo?.codigo) {
                codigos.add(ramo.codigo);
            }
        }
    }

    return codigos;
}

function filtrarCatalogo(catalogo, codigos) {
    return Object.fromEntries(
        Object.entries(catalogo || {}).filter(([codigo]) => codigos.has(codigo))
    );
}

function construirCatalogoEquivalencias(ramosDict) {
    const parent = {};

    function find(x) {
        while (parent[x] !== x) {
            parent[x] = parent[parent[x]];
            x = parent[x];
        }
        return x;
    }

    function union(x, y) {
        const px = find(x);
        const py = find(y);
        if (px !== py) {
            parent[py] = px;
        }
    }

    for (const codigo in ramosDict) {
        parent[codigo] = codigo;
    }

    for (const codigo in ramosDict) {
        const datos = ramosDict[codigo];
        if (datos?.equivalencias) {
            const equivalentes = String(datos.equivalencias)
                .replace(/\//g, ',')
                .split(',')
                .map((eq) => eq.trim())
                .filter(Boolean);

            for (const eq of equivalentes) {
                if (eq in parent) {
                    union(codigo, eq);
                }
            }
        }
    }

    const grupos = {};
    for (const codigo in parent) {
        const raiz = find(codigo);
        if (!grupos[raiz]) {
            grupos[raiz] = new Set();
        }
        grupos[raiz].add(codigo);
    }

    const catalogo = {};
    for (const grupo of Object.values(grupos)) {
        const lista = Array.from(grupo);
        for (const codigo of lista) {
            catalogo[codigo] = lista.filter((c) => c !== codigo).sort();
        }
    }

    return catalogo;
}

export async function cargarDatosMalla(carrCodigo) {
    const resultado = await buscarCarreraPorCodigo(carrCodigo);
    if (!resultado) {
        return null;
    }

    const { categoria, carrera } = resultado;
    const categoriaRuta = normalizarCategoriaRuta(categoria);
    const codigoRuta = String(carrera.codigo || '').toLowerCase();
    const baseCarrera = path.join(DATA_DIR, 'carreras', categoriaRuta, codigoRuta);

    const [ramos, electivos, configElectivos, catalogo] = await Promise.all([
        leerJson(path.join(baseCarrera, 'ramos.json'), {}),
        leerJson(path.join(baseCarrera, 'electivos.json'), {}),
        leerJson(path.join(baseCarrera, 'config_electivos.json'), {}),
        leerJson(CATALOGO_FILE, {})
    ]);

    const plantillasElectivos = obtenerPlantillasElectivos(configElectivos);
    const ramosVisibles = [...Object.values(ramos), ...plantillasElectivos];
    const ramosAgrupados = agruparRamosPorSemestre(ramosVisibles);
    const codigosCatalogo = recopilarCodigosCatalogo(ramos, electivos);
    const catalogoFiltrado = filtrarCatalogo(catalogo, codigosCatalogo);
    const catalogoEquivalentes = construirCatalogoEquivalencias(catalogo);
    const creditosTotales = ramosVisibles.reduce((total, ramo) => total + (Number.parseInt(ramo.creditos, 10) || 0), 0);

    return {
        categoria,
        categoriaRuta,
        carrera,
        ramos,
        electivos,
        configElectivos,
        plantillasElectivos,
        ramosAgrupados,
        catalogo,
        catalogoFiltrado,
        catalogoEquivalentes,
        resumen: {
            cantidadSemestres: ramosAgrupados.length,
            cantidadRamos: Object.keys(ramos).length,
            cantidadPlantillasElectivos: plantillasElectivos.length,
            cantidadBloquesElectivos: Object.keys(electivos).length,
            cantidadCatalogoFiltrado: Object.keys(catalogoFiltrado).length,
            creditosTotales
        }
    };
}
