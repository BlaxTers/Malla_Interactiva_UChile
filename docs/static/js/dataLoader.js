import { construirCatalogoEquivalencias, quitarTildes } from './utils.js';

// Cache para datos cargados
const cache = {
    catalogo: null,
    catalogoEquivalentes: null,
    carreras: null,
    ramosPorCarrera: {},
    electivosPorCarrera: {},
    configElectivosPorCarrera: {}
};

/**
 * Carga el catálogo completo de ramos desde data/catalogo.json
 * @returns {Promise<Object>} Catálogo de ramos
 */
export async function cargarCatalogo() {
    if (cache.catalogo) {
        return cache.catalogo;
    }
    
    const response = await fetch('./data/catalogo.json');
    cache.catalogo = await response.json();
    return cache.catalogo;
}

/**
 * Construye y retorna el catálogo de equivalencias transitivas
 * @returns {Promise<Object>} Catálogo de equivalencias
 */
export async function cargarCatalogoEquivalentes() {
    if (cache.catalogoEquivalentes) {
        return cache.catalogoEquivalentes;
    }
    
    const catalogo = await cargarCatalogo();
    cache.catalogoEquivalentes = construirCatalogoEquivalencias(catalogo);
    return cache.catalogoEquivalentes;
}

/**
 * Carga la lista de todas las carreras desde data/carreras.json
 * @returns {Promise<Array>} Array de carreras con formato {nombre, carr_codigo, codigo, categoria}
 */
export async function cargarCarreras() {
    if (cache.carreras) {
        return cache.carreras;
    }
    
    const response = await fetch('./data/carreras.json');
    const data = await response.json();
    
    // Aplanar el diccionario por categoría a una lista
    const carreras = [];
    for (const categoria in data) {
        for (const carrera of data[categoria]) {
            carrera.categoria = categoria;
            carreras.push(carrera);
        }
    }
    
    cache.carreras = carreras;
    return carreras;
}

/**
 * Carga las carreras agrupadas por categoría
 * @returns {Promise<Object>} Objeto {categoria: [carreras]}
 */
export async function cargarCarrerasPorCategoria() {
    const response = await fetch('./data/carreras.json');
    const data = await response.json();
    for (const categoria in data) {
        const categoriaNorm = quitarTildes(categoria).toLowerCase().replace(/\s+/g, '_');
        const checks = await Promise.all(data[categoria].map(async (carrera) => {
            const ruta = `./data/carreras/${categoriaNorm}/${carrera.codigo.toLowerCase()}/ramos.json`;
            return (await fetch(ruta)).ok;
        }));
        data[categoria] = data[categoria].filter((_, i) => checks[i]);
    }
    return data;
}

/**
 * Busca una carrera por su código
 * @param {string} carrCodigo - Código de la carrera
 * @returns {Promise<Object|null>} Carrera encontrada o null
 */
export async function buscarCarrera(carrCodigo) {
    const carreras = await cargarCarreras();
    return carreras.find(c => c.carr_codigo === carrCodigo) || null;
}

/**
 * Carga los ramos obligatorios de una carrera
 * @param {string} carrCodigo - Código numérico de la carrera
 * @param {string} codigo - Código corto de la carrera (ej: 'dcc')
 * @param {string} categoria - Categoría de la carrera
 * @returns {Promise<Object>} Diccionario de ramos {semestre: [ramos]}
 */
export async function cargarRamosCarrera(carrCodigo, codigo, categoria) {
    const key = carrCodigo;
    if (cache.ramosPorCarrera[key]) {
        return cache.ramosPorCarrera[key];
    }
    
    const categoriaNorm = quitarTildes(categoria).toLowerCase().replace(/\s+/g, '_');
    const codigoLower = codigo.toLowerCase();
    const ruta = `./data/carreras/${categoriaNorm}/${codigoLower}/ramos.json`;
    
    try {
        const response = await fetch(ruta);
        if (!response.ok) {
            throw new Error(`No se encontraron ramos para la carrera ${carrCodigo}`);
        }
        const ramos = await response.json();
        cache.ramosPorCarrera[key] = ramos;
        return ramos;
    } catch (error) {
        console.error(`Error cargando ramos para ${carrCodigo}:`, error);
        return {};
    }
}

/**
 * Carga los bloques de electivos de una carrera
 * @param {string} carrCodigo - Código numérico de la carrera
 * @param {string} codigo - Código corto de la carrera
 * @param {string} categoria - Categoría de la carrera
 * @returns {Promise<Object>} Diccionario de bloques de electivos
 */
export async function cargarElectivosCarrera(carrCodigo, codigo, categoria) {
    const key = carrCodigo;
    if (cache.electivosPorCarrera[key]) {
        return cache.electivosPorCarrera[key];
    }
    
    const categoriaNorm = quitarTildes(categoria).toLowerCase().replace(/\s+/g, '_');
    const codigoLower = codigo.toLowerCase();
    const ruta = `./data/carreras/${categoriaNorm}/${codigoLower}/electivos.json`;
    
    try {
        const response = await fetch(ruta);
        if (!response.ok) {
            return {};
        }
        const electivos = await response.json();
        cache.electivosPorCarrera[key] = electivos;
        return electivos;
    } catch (error) {
        console.error(`Error cargando electivos para ${carrCodigo}:`, error);
        return {};
    }
}

/**
 * Carga la configuración de plantillas de electivos de una carrera
 * @param {string} carrCodigo - Código numérico de la carrera
 * @param {string} codigo - Código corto de la carrera
 * @param {string} categoria - Categoría de la carrera
 * @returns {Promise<Object>} Diccionario de configuración de electivos
 */
export async function cargarConfigElectivosCarrera(carrCodigo, codigo, categoria) {
    const key = carrCodigo;
    if (cache.configElectivosPorCarrera[key]) {
        return cache.configElectivosPorCarrera[key];
    }
    
    const categoriaNorm = quitarTildes(categoria).toLowerCase().replace(/\s+/g, '_');
    const codigoLower = codigo.toLowerCase();
    const ruta = `./data/carreras/${categoriaNorm}/${codigoLower}/config_electivos.json`;
    
    try {
        const response = await fetch(ruta);
        if (!response.ok) {
            return {};
        }
        const config = await response.json();
        cache.configElectivosPorCarrera[key] = config;
        return config;
    } catch (error) {
        console.error(`Error cargando config electivos para ${carrCodigo}:`, error);
        return {};
    }
}

/**
 * Carga todos los datos necesarios para una carrera
 * @param {string} carrCodigo - Código numérico de la carrera
 * @returns {Promise<Object>} {carrera, ramos, electivos, configElectivos, catalogo, catalogoEquivalentes}
 */
export async function cargarDatosCarrera(carrCodigo) {
    const carrera = await buscarCarrera(carrCodigo);
    if (!carrera) {
        throw new Error(`Carrera ${carrCodigo} no encontrada`);
    }
    
    const [ramos, electivos, configElectivos, catalogo, catalogoEquivalentes] = await Promise.all([
        cargarRamosCarrera(carrCodigo, carrera.codigo, carrera.categoria),
        cargarElectivosCarrera(carrCodigo, carrera.codigo, carrera.categoria),
        cargarConfigElectivosCarrera(carrCodigo, carrera.codigo, carrera.categoria),
        cargarCatalogo(),
        cargarCatalogoEquivalentes()
    ]);
    
    return {
        carrera,
        ramos,
        electivos,
        configElectivos,
        catalogo,
        catalogoEquivalentes
    };
}
