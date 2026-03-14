export function getCarreraCodigoActual() {
    const params = new URLSearchParams(window.location.search);
    const porQuery = params.get('carrera');
    if (porQuery) {
        return porQuery;
    }

    const partes = window.location.pathname.split('/').filter(Boolean);
    const indiceMalla = partes.lastIndexOf('malla');
    if (indiceMalla >= 0 && partes[indiceMalla + 1]) {
        return decodeURIComponent(partes[indiceMalla + 1]);
    }

    return null;
}
