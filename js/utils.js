/**
 * utils.js
 * Funciones reutilizables de formato, DOM helpers y toast.
 */

function formatCOP(n) {
  return '$ ' + Number(n || 0).toLocaleString('es-CO', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  });
}

function formatFecha(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString('es-CO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  });
}

function formatHora(iso) {
  const d = new Date(iso);
  return d.toLocaleTimeString('es-CO', {
    hour: '2-digit',
    minute: '2-digit'
  });
}

function todayLabel() {
  return new Date().toLocaleDateString('es-CO', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });
}

function todayInputValue() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function toast(msg, type = 'success') {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    document.body.appendChild(container);
  }
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

function $(sel, ctx = document) { return ctx.querySelector(sel); }
function $$(sel, ctx = document) { return [...ctx.querySelectorAll(sel)]; }

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  Object.entries(attrs).forEach(([k, v]) => {
    if (k === 'class') node.className = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v);
  });
  children.forEach(c => {
    if (typeof c === 'string') node.insertAdjacentHTML('beforeend', c);
    else if (c) node.appendChild(c);
  });
  return node;
}

function renderPage(html) {
  document.getElementById('page-container').innerHTML = html;
}

function renderLoading(message = 'Cargando datos...') {
  renderPage(`
    <div class="card">
      <div class="card-title">Sincronizando</div>
      <p style="color:var(--ink-muted);">${message}</p>
    </div>
  `);
}

function renderFatalError(title, message) {
  renderPage(`
    <div class="card">
      <div class="card-title">${title}</div>
      <p style="color:var(--ink-muted);line-height:1.7;">${message}</p>
    </div>
  `);
}

function sumVentas(ventas) {
  return ventas.reduce((acc, v) => acc + (v.total || 0), 0);
}

const CATEGORIAS = [
  'Dulces y Chocolates',
  'Papelería',
  'Bebidas',
  'Snacks',
  'Aseo y Cuidado',
  'Otros'
];

window.formatCOP = formatCOP;
window.formatFecha = formatFecha;
window.formatHora = formatHora;
window.todayLabel = todayLabel;
window.todayInputValue = todayInputValue;
window.toast = toast;
window.$ = $;
window.$$ = $$;
window.el = el;
window.renderPage = renderPage;
window.renderLoading = renderLoading;
window.renderFatalError = renderFatalError;
window.sumVentas = sumVentas;
window.CATEGORIAS = CATEGORIAS;
