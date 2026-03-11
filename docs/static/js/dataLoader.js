import { construirCatalogoEquivalencias, quitarTildes } from './utils.js?v=af02b3c1';

const JSON_SESSION_PREFIX = 'json-cache-v1:';
const RAMOS_DISPONIBLES_CACHE_KEY = 'ramos-disponibles-v1';
const DATA_BUNDLE_PATH = './data/data_bundle.json';

// Cache para datos cargados
const cache = {
    bundleData: null,
    bundleIntentado: false,
    catalogo: null,
    catalogoEquivalentes: null,
    carrerasRaw: null,
    carreras: null,
    carrerasPorCategoria: null,
    signatureCarreras: null,
    ramosDisponiblesMap: null,
    precalentamientoRamosPromise: null,
    ramosPorCarrera: {},
    electivosPorCarrera: {},
    configElectivosPorCarrera: {}
};

async function cargarBundleData() {
    if (cache.bundleIntentado) {
        return cache.bundleData;
    }

    cache.bundleIntentado = true;
    try {
        cache.bundleData = await fetchJsonConCache(DATA_BUNDLE_PATH, 'data_bundle.json');
    } catch {
        cache.bundleData = null;
    }

    return cache.bundleData;
}

function obtenerDetalleBundlePorCarrera(carrCodigo) {
    const detallePorCarrera = cache.bundleData?.detalle_por_carrera;
    if (!detallePorCarrera || typeof detallePorCarrera !== 'object') {
        return null;
    }

    return detallePorCarrera[String(carrCodigo)] || null;
}

function generarSignatureCarreras(data) {
    const partes = [];
    for (const categoria in data) {
        const lista = Array.isArray(data[categoria]) ? data[categoria] : [];
        for (const carrera of lista) {
            partes.push(`${categoria}|${String(carrera?.codigo || '').toLowerCase()}|${String(carrera?.carr_codigo || '')}`);
        }
    }
    partes.sort();
    return partes.join('||');
}

function leerCacheRamosDisponibles() {
    try {
        const raw = localStorage.getItem(RAMOS_DISPONIBLES_CACHE_KEY);
        if (!raw) {
            return null;
        }
        return JSON.parse(raw);
    } catch {
        return null;
    }
}

function guardarCacheRamosDisponibles(payload) {
    try {
        localStorage.setItem(RAMOS_DISPONIBLES_CACHE_KEY, JSON.stringify(payload));
    } catch {
    }
}

async function existeRamosJson(ruta) {
    try {
        const response = await fetch(ruta, { method: 'HEAD', cache: 'force-cache' });
        if (response.ok) {
            return true;
        }
    } catch {
    }

    try {
        const responseGet = await fetch(ruta, { cache: 'force-cache' });
        return responseGet.ok;
    } catch {
        return false;
    }
}

async function crearMapaRamosDisponibles(carrerasRaw) {
    const checks = [];

    for (const categoria in carrerasRaw) {
        const categoriaNorm = quitarTildes(categoria).toLowerCase().replace(/\s+/g, '_');
        const lista = Array.isArray(carrerasRaw[categoria]) ? carrerasRaw[categoria] : [];
        for (const carrera of lista) {
            const codigoLower = String(carrera?.codigo || '').toLowerCase();
            if (!codigoLower) {
                continue;
            }
            const ruta = `./data/carreras/${categoriaNorm}/${codigoLower}/ramos.json`;
            checks.push({
                key: `${categoriaNorm}|${codigoLower}`,
                ruta
            });
        }
    }

    const mapa = {};
    const chunkSize = 8;

    for (let index = 0; index < checks.length; index += chunkSize) {
        const chunk = checks.slice(index, index + chunkSize);
        const resultados = await Promise.all(
            chunk.map(async ({ key, ruta }) => ({ key, ok: await existeRamosJson(ruta) }))
        );

        for (const resultado of resultados) {
            mapa[resultado.key] = resultado.ok;
        }
    }

    return mapa;
}

function filtrarCarrerasConMapa(carrerasRaw, mapaRamos) {
    const resultado = {};

    for (const categoria in carrerasRaw) {
        const categoriaNorm = quitarTildes(categoria).toLowerCase().replace(/\s+/g, '_');
        const lista = Array.isArray(carrerasRaw[categoria]) ? carrerasRaw[categoria] : [];
        resultado[categoria] = lista
            .filter((carrera) => {
                const codigoLower = String(carrera?.codigo || '').toLowerCase();
                if (!codigoLower) {
                    return false;
                }
                const key = `${categoriaNorm}|${codigoLower}`;
                return mapaRamos[key] === true;
            })
            .map((carrera) => ({ ...carrera }));
    }

    return resultado;
}

function leerCacheSesion(clave) {
    try {
        const raw = sessionStorage.getItem(`${JSON_SESSION_PREFIX}${clave}`);
        if (!raw) {
            return null;
        }
        return JSON.parse(raw);
    } catch {
        return null;
    }
}

function guardarCacheSesion(clave, data) {
    try {
        sessionStorage.setItem(`${JSON_SESSION_PREFIX}${clave}`, JSON.stringify(data));
    } catch {
    }
}

async function fetchJsonConCache(ruta, claveSesion, valorPorDefecto = null) {
    const cacheSesion = leerCacheSesion(claveSesion);
    if (cacheSesion !== null) {
        return cacheSesion;
    }

    const response = await fetch(ruta, { cache: 'force-cache' });
    if (!response.ok) {
        if (valorPorDefecto !== null) {
            guardarCacheSesion(claveSesion, valorPorDefecto);
            return valorPorDefecto;
        }
        throw new Error(`No se pudo cargar ${ruta}`);
    }

    const data = await response.json();
    guardarCacheSesion(claveSesion, data);
    return data;
}

async function cargarCarrerasRaw() {
    if (cache.carrerasRaw) {
        return cache.carrerasRaw;
    }

    const bundle = await cargarBundleData();
    if (bundle?.carreras && typeof bundle.carreras === 'object') {
        cache.carrerasRaw = bundle.carreras;
        cache.signatureCarreras = generarSignatureCarreras(cache.carrerasRaw);
        return cache.carrerasRaw;
    }

    cache.carrerasRaw = await fetchJsonConCache('./data/carreras.json', 'carreras.json');
    cache.signatureCarreras = generarSignatureCarreras(cache.carrerasRaw);
    return cache.carrerasRaw;
}

export async function precalentarFiltroCarrerasConRamos() {
    if (cache.precalentamientoRamosPromise) {
        return cache.precalentamientoRamosPromise;
    }

    cache.precalentamientoRamosPromise = (async () => {
        const bundle = await cargarBundleData();
        if (bundle?.disponibilidad_ramos && typeof bundle.disponibilidad_ramos === 'object') {
            cache.ramosDisponiblesMap = bundle.disponibilidad_ramos;
            return false;
        }

        const carrerasRaw = await cargarCarrerasRaw();
        const signature = cache.signatureCarreras || generarSignatureCarreras(carrerasRaw);
        const persisted = leerCacheRamosDisponibles();

        if (persisted?.signature === signature && persisted?.mapa && typeof persisted.mapa === 'object') {
            cache.ramosDisponiblesMap = persisted.mapa;
            return false;
        }

        const mapa = await crearMapaRamosDisponibles(carrerasRaw);
        cache.ramosDisponiblesMap = mapa;
        guardarCacheRamosDisponibles({ signature, mapa });
        return true;
    })();

    try {
        return await cache.precalentamientoRamosPromise;
    } finally {
        cache.precalentamientoRamosPromise = null;
    }
}

/**
 * Carga el catálogo completo de ramos desde data/catalogo.json
 * @returns {Promise<Object>} Catálogo de ramos
 */
export async function cargarCatalogo() {
    if (cache.catalogo) {
        return cache.catalogo;
    }

    const bundle = await cargarBundleData();
    if (bundle?.catalogo && typeof bundle.catalogo === 'object') {
        cache.catalogo = bundle.catalogo;
        return cache.catalogo;
    }

    cache.catalogo = await fetchJsonConCache('./data/catalogo.json', 'catalogo.json');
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

    const data = await cargarCarrerasRaw();
    
    // Aplanar el diccionario por categoría a una lista
    const carreras = [];
    for (const categoria in data) {
        for (const carrera of data[categoria]) {
            carreras.push({ ...carrera, categoria });
        }
    }
    
    cache.carreras = carreras;
    return carreras;
}

/**
 * Carga las carreras agrupadas por categoría
 * @returns {Promise<Object>} Objeto {categoria: [carreras]}
 */
export async function cargarCarrerasPorCategoria(options = {}) {
    const { forceRefresh = false } = options;

    if (forceRefresh) {
        cache.carrerasPorCategoria = null;
    }

    if (cache.carrerasPorCategoria) {
        return cache.carrerasPorCategoria;
    }

    const data = await cargarCarrerasRaw();

    const bundle = await cargarBundleData();
    if (bundle?.disponibilidad_ramos && typeof bundle.disponibilidad_ramos === 'object') {
        cache.ramosDisponiblesMap = bundle.disponibilidad_ramos;
    }

    if (!cache.ramosDisponiblesMap) {
        const persisted = leerCacheRamosDisponibles();
        if (persisted?.signature === cache.signatureCarreras && persisted?.mapa && typeof persisted.mapa === 'object') {
            cache.ramosDisponiblesMap = persisted.mapa;
        }
    }

    if (cache.ramosDisponiblesMap) {
        cache.carrerasPorCategoria = filtrarCarrerasConMapa(data, cache.ramosDisponiblesMap);
        return cache.carrerasPorCategoria;
    }

    const resultado = {};
    for (const categoria in data) {
        resultado[categoria] = Array.isArray(data[categoria])
            ? data[categoria].map((carrera) => ({ ...carrera }))
            : [];
    }

    precalentarFiltroCarrerasConRamos().catch(() => {});

    cache.carrerasPorCategoria = resultado;
    return resultado;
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

    const bundle = await cargarBundleData();
    if (bundle) {
        const detalle = obtenerDetalleBundlePorCarrera(carrCodigo);
        if (detalle && typeof detalle === 'object' && detalle.ramos && typeof detalle.ramos === 'object') {
            cache.ramosPorCarrera[key] = detalle.ramos;
            return detalle.ramos;
        }
    }
    
    const categoriaNorm = quitarTildes(categoria).toLowerCase().replace(/\s+/g, '_');
    const codigoLower = codigo.toLowerCase();
    const ruta = `./data/carreras/${categoriaNorm}/${codigoLower}/ramos.json`;
    const claveSesion = `ramos:${categoriaNorm}:${codigoLower}`;
    
    try {
        const ramos = await fetchJsonConCache(ruta, claveSesion);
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

    const bundle = await cargarBundleData();
    if (bundle) {
        const detalle = obtenerDetalleBundlePorCarrera(carrCodigo);
        if (detalle && typeof detalle === 'object') {
            const electivos = detalle.electivos && typeof detalle.electivos === 'object' ? detalle.electivos : {};
            cache.electivosPorCarrera[key] = electivos;
            return electivos;
        }
    }
    
    const categoriaNorm = quitarTildes(categoria).toLowerCase().replace(/\s+/g, '_');
    const codigoLower = codigo.toLowerCase();
    const ruta = `./data/carreras/${categoriaNorm}/${codigoLower}/electivos.json`;
    const claveSesion = `electivos:${categoriaNorm}:${codigoLower}`;
    
    try {
        const electivos = await fetchJsonConCache(ruta, claveSesion, {});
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

    const bundle = await cargarBundleData();
    if (bundle) {
        const detalle = obtenerDetalleBundlePorCarrera(carrCodigo);
        if (detalle && typeof detalle === 'object') {
            const config = detalle.config_electivos && typeof detalle.config_electivos === 'object' ? detalle.config_electivos : {};
            cache.configElectivosPorCarrera[key] = config;
            return config;
        }
    }
    
    const categoriaNorm = quitarTildes(categoria).toLowerCase().replace(/\s+/g, '_');
    const codigoLower = codigo.toLowerCase();
    const ruta = `./data/carreras/${categoriaNorm}/${codigoLower}/config_electivos.json`;
    const claveSesion = `config-electivos:${categoriaNorm}:${codigoLower}`;
    
    try {
        const config = await fetchJsonConCache(ruta, claveSesion, {});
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
