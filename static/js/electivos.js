export function initElectivos() {
  // Leer código de carrera directo de la URL
  const params = new URLSearchParams(window.location.search);
  const carreraCodigo = params.get('carrera');

  if (!carreraCodigo) {
    console.warn('No se encontró parámetro carrera en la URL');
    return;
  }

  // Listener para botones "+" de electivos
  document.querySelectorAll('.btn-agregar-electivo').forEach((btn) => {
    btn.addEventListener('click', async (ev) => {
      ev.stopPropagation();
      const bloqueEl = btn.closest('.ramo-bloque');
      const bloqueId = bloqueEl ? bloqueEl.dataset.bloqueId : null;
      const nombrePlantilla = bloqueEl ? bloqueEl.dataset.nombre : '';

      if (!bloqueId) {
        console.warn('Sin bloque_id en el elemento del electivo');
        return;
      }

      try {
        const resp = await fetch(`/api/electivos/${carreraCodigo}/${bloqueId}/ramos-validos`);
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        const data = await resp.json();

        // Por ahora, mostramos en consola. Luego se reemplaza por modal UI.
        console.group(`Electivo: ${nombrePlantilla}`);
        console.log('Bloque:', data.bloque);
        console.table(data.ramos);
        console.groupEnd();

        // TODO: Render modal con lista de ramos seleccionables y contador de créditos.
      } catch (err) {
        console.error('Error cargando electivos:', err);
      }
    });
  });
}
