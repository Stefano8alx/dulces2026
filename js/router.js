/**
 * router.js
 * Navegación SPA compatible con funciones async.
 */

const PAGES = {
  'helados-ventas': renderHeladosVentas,
  'dulceria-inventario': renderInventario,
  'dulceria-ventas': renderDulceriaVentas,
  'reporte-diario': renderReporteDiario
};

async function navigate(pageId, options = {}) {
  const { pushHistory = true, replaceHistory = false } = options;
  const finalPage = Object.keys(PAGES).includes(pageId) ? pageId : 'helados-ventas';

  document.querySelectorAll('.nav-item').forEach(item => {
    item.classList.toggle('active', item.dataset.page === finalPage);
  });

  const renderFn = PAGES[finalPage];
  if (renderFn) {
    try {
      await renderFn();
    } catch (error) {
      console.error(error);
      renderFatalError(
        'No se pudo cargar la pantalla',
        'Revisa que Firestore esté creado en tu proyecto de Firebase y que las reglas permitan leer y escribir datos.'
      );
      return;
    }
  } else {
    renderPage('<div class="empty-state"><div class="empty-icon">🔍</div><p class="empty-text">Página no encontrada.</p></div>');
  }

  if (pushHistory) {
    history.pushState({ pageId: finalPage }, '', '#' + finalPage);
  } else if (replaceHistory) {
    history.replaceState({ pageId: finalPage }, '', '#' + finalPage);
  }
}

window.addEventListener('popstate', async (e) => {
  const pageId = e.state?.pageId || location.hash.replace('#', '') || 'helados-ventas';
  await navigate(pageId, { pushHistory: false });
});

window.PAGES = PAGES;
window.navigate = navigate;
