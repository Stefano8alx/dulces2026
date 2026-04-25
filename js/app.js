/**
 * app.js
 * Punto de entrada con inicialización de Firestore.
 */

document.addEventListener('DOMContentLoaded', async () => {
  const dateEl = document.getElementById('sidebar-date');
  if (dateEl) dateEl.textContent = todayLabel();

  renderLoading('Conectando con Firebase...');

  try {
    const initResult = await AppData.init();

    const hash = location.hash.replace('#', '');
    const startPage = Object.keys(PAGES).includes(hash) ? hash : 'helados-ventas';
    await navigate(startPage, { pushHistory: false, replaceHistory: true });

    if (initResult?.migrated) {
      toast('Migración inicial completada: tus datos locales ya están en Firestore.');
    }
  } catch (error) {
    console.error(error);
    renderFatalError(
      'Firebase no está listo',
      'No fue posible conectarse a Firestore. En la consola de Firebase abre Build → Firestore Database, crea la base de datos y luego recarga esta página.'
    );
  }
});
