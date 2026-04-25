/**
 * modules/dulceria-ventas.js
 * Ventas de dulcería con descuento de stock en transacción.
 */

let carritoDulceria = [];
let filtroCatDulc = 'Todos';

async function renderDulceriaVentas() {
  renderLoading('Cargando ventas de dulcería...');
  const ventasHoy = await DulceriaVentasStore.getHoy();
  const totalHoy = sumVentas(ventasHoy);

  renderPage(`
    <div class="page-header">
      <h1 class="page-title">🛒 Ventas — Dulcería & Miscelánea</h1>
      <p class="page-subtitle">Selecciona productos del inventario — el stock se descuenta automáticamente</p>
    </div>

    <div class="stat-row">
      <div class="stat-chip accent-teal">
        <div class="stat-chip-label">Ventas hoy</div>
        <div class="stat-chip-value">${ventasHoy.length}</div>
      </div>
      <div class="stat-chip accent-terra">
        <div class="stat-chip-label">Total hoy</div>
        <div class="stat-chip-value">${formatCOP(totalHoy)}</div>
      </div>
    </div>

<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:20px;align-items:start;">      <div class="card" style="margin-bottom:0;">
        <div class="card-title">Catálogo de productos</div>
        <input class="form-input" id="dulc-buscar" placeholder="🔍 Buscar producto..." oninput="renderCatalogo()" style="margin-bottom:12px;width:100%;">
        <div class="cat-tabs" id="dulc-cat-tabs"></div>
        <div id="dulc-catalogo"></div>
      </div>

      <div class="card" style="margin-bottom:0;position:sticky;top:20px;">
        <div class="card-title">Venta actual</div>
        <div id="dulc-carrito"></div>
      </div>
    </div>

    <div class="card" style="margin-top:20px;">
      <div class="card-title">Ventas registradas hoy</div>
      <div id="dulc-historial"></div>
    </div>
  `);

  carritoDulceria = [];
  renderCatTabsDulc();
  await renderCatalogo();
  renderCarritoDulceria();
  await renderHistorialDulceria();
}

function renderCatTabsDulc() {
  const tabs = document.getElementById('dulc-cat-tabs');
  if (!tabs) return;
  const todas = ['Todos', ...CATEGORIAS];
  tabs.innerHTML = todas.map(c => `
    <button class="cat-tab ${c === filtroCatDulc ? 'active' : ''}"
      onclick="filtrarCatDulc('${c}')">${c}</button>
  `).join('');
}

async function filtrarCatDulc(cat) {
  filtroCatDulc = cat;
  renderCatTabsDulc();
  await renderCatalogo();
}

async function renderCatalogo() {
  const cont = document.getElementById('dulc-catalogo');
  if (!cont) return;

  const busqueda = (document.getElementById('dulc-buscar')?.value || '').toLowerCase();
  let items = await InventarioStore.getAll();

  if (filtroCatDulc !== 'Todos') items = items.filter(p => p.categoria === filtroCatDulc);
  if (busqueda) items = items.filter(p => p.nombre.toLowerCase().includes(busqueda));

  if (!items.length) {
    cont.innerHTML = `<div class="empty-state"><div class="empty-icon">📦</div><p class="empty-text">Sin productos${busqueda ? ' para "' + busqueda + '"' : ''}</p><p style="font-size:12px;color:var(--ink-light);margin-top:6px;">Agrégalos desde la sección Inventario</p></div>`;
    return;
  }

  cont.innerHTML = `
    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:10px;margin-top:4px;">
      ${items.map(p => `
        <button class="prod-card ${p.cantidad === 0 ? 'prod-card--agotado' : ''}"
          onclick="${p.cantidad > 0 ? `agregarAlCarritoDulc('${p.id}')` : ''}"
          style="text-align:left;cursor:${p.cantidad > 0 ? 'pointer' : 'not-allowed'};">
          <div class="prod-card-name">${p.nombre}</div>
          <div class="prod-card-precio">${formatCOP(p.precio)}</div>
          <div class="prod-card-stock ${p.cantidad <= 3 ? 'low-stock' : ''}">
            Stock: ${p.cantidad}
          </div>
        </button>
      `).join('')}
    </div>
  `;

  if (!document.getElementById('prod-card-style')) {
    const s = document.createElement('style');
    s.id = 'prod-card-style';
    s.textContent = `
      .prod-card {
        background:#fff;border:1px solid var(--border);border-radius:var(--radius-md);
        padding:12px;transition:all .15s;font-family:var(--font-body);color:var(--ink);
      }
      .prod-card:hover:not(.prod-card--agotado) {
        border-color:var(--terracotta);box-shadow:0 2px 8px rgba(196,85,42,.12);
      }
      .prod-card--agotado { opacity:.45; }
      .prod-card-name { font-size:13px;font-weight:500;margin-bottom:4px;line-height:1.3; }
      .prod-card-precio { font-size:14px;font-weight:700;color:var(--terracotta);margin-bottom:4px; }
      .prod-card-stock { font-size:11px;color:var(--ink-muted); }
    `;
    document.head.appendChild(s);
  }
}

async function agregarAlCarritoDulc(id) {
  const p = (await InventarioStore.getAll()).find(x => String(x.id) === String(id));
  if (!p || p.cantidad === 0) {
    toast('Sin stock disponible', 'error');
    return;
  }

  const existe = carritoDulceria.find(x => String(x.productoId) === String(id));
  if (existe) {
    const totalEnCarrito = existe.cantidad + 1;
    if (totalEnCarrito > p.cantidad) {
      toast('No hay suficiente stock', 'error');
      return;
    }
    existe.cantidad++;
  } else {
    carritoDulceria.push({
      productoId: p.id,
      nombre: p.nombre,
      precio: p.precio,
      cantidad: 1
    });
  }

  renderCarritoDulceria();
}

function renderCarritoDulceria() {
  const cont = document.getElementById('dulc-carrito');
  if (!cont) return;

  if (!carritoDulceria.length) {
    cont.innerHTML = '<div class="empty-state" style="padding:20px"><p class="empty-text">Selecciona productos del catálogo</p></div>';
    return;
  }

  const total = carritoDulceria.reduce((s, i) => s + i.precio * i.cantidad, 0);
  cont.innerHTML = `
    ${carritoDulceria.map((item, idx) => `
      <div class="cart-row">
        <div style="flex:1;">
          <div class="cart-row-name" style="font-size:13px;">${item.nombre}</div>
          <div class="cart-row-meta">${formatCOP(item.precio)}</div>
        </div>
        <div class="qty-ctrl">
          <button class="qty-btn" onclick="cambiarCantDulc(${idx},-1)">−</button>
          <span class="qty-value">${item.cantidad}</span>
          <button class="qty-btn" onclick="cambiarCantDulc(${idx},1)">+</button>
        </div>
        <div style="font-size:13px;font-weight:500;min-width:72px;text-align:right;">${formatCOP(item.precio * item.cantidad)}</div>
      </div>
    `).join('')}
    <div class="cart-total-row">
      <span>Total</span>
      <span>${formatCOP(total)}</span>
    </div>
    <div style="margin-top:14px;display:flex;gap:8px;flex-direction:column;">
      <div style="display:flex;align-items:center;gap:8px;">
        <label class="form-label" style="margin:0;white-space:nowrap;">Pago:</label>
        <select class="form-select" id="dulc-metodo-pago" style="height:34px;font-size:13px;flex:1;">
          <option value="efectivo">💵 Efectivo</option>
          <option value="transferencia">📲 Transferencia</option>
        </select>
      </div>
      <button class="btn btn-teal" onclick="confirmarVentaDulceria()">✓ Confirmar venta</button>
      <button class="btn btn-ghost btn-sm" onclick="limpiarCarritoDulc()">Limpiar carrito</button>
    </div>
  `;
}

async function cambiarCantDulc(idx, delta) {
  const item = carritoDulceria[idx];
  const stockDisp = (await InventarioStore.getAll()).find(p => String(p.id) === String(item.productoId))?.cantidad || 0;
  const nuevaCant = item.cantidad + delta;

  if (nuevaCant <= 0) carritoDulceria.splice(idx, 1);
  else if (nuevaCant > stockDisp) {
    toast('Sin stock suficiente', 'error');
    return;
  } else {
    item.cantidad = nuevaCant;
  }

  renderCarritoDulceria();
}

function limpiarCarritoDulc() {
  carritoDulceria = [];
  renderCarritoDulceria();
}

async function confirmarVentaDulceria() {
  if (!carritoDulceria.length) {
    toast('El carrito está vacío', 'error');
    return;
  }

  try {
    const inventario = await InventarioStore.getAll();

    for (const item of carritoDulceria) {
      const prod = inventario.find(p => String(p.id) === String(item.productoId));
      if (!prod || prod.cantidad < item.cantidad) {
        toast(`Stock insuficiente para "${item.nombre}"`, 'error');
        return;
      }
    }

    const total = carritoDulceria.reduce((s, i) => s + i.precio * i.cantidad, 0);
    const metodoPago = document.getElementById('dulc-metodo-pago')?.value || 'efectivo';

    await DulceriaVentasStore.addVentaConStock({
      items: carritoDulceria.map(i => ({ ...i })),
      total,
      metodoPago
    });

    toast('¡Venta confirmada! ' + formatCOP(total));
    carritoDulceria = [];
    renderCarritoDulceria();
    await renderCatalogo();
    await renderHistorialDulceria();
    await actualizarStatsDulceria();
  } catch (error) {
    console.error(error);
    if (String(error?.message || '').includes('STOCK_INSUFICIENTE')) {
      toast('La venta no se pudo guardar porque el stock cambió. Recarga el catálogo.', 'error');
    } else {
      toast('No se pudo registrar la venta', 'error');
    }
  }
}

async function renderHistorialDulceria() {
  const cont = document.getElementById('dulc-historial');
  if (!cont) return;

  const ventas = await DulceriaVentasStore.getHoy();
  if (!ventas.length) {
    cont.innerHTML = '<div class="empty-state" style="padding:20px"><div class="empty-icon">🛒</div><p class="empty-text">Sin ventas registradas hoy</p></div>';
    return;
  }

  cont.innerHTML = `
    <div class="table-wrap">
      <table>
        <thead><tr><th>Hora</th><th>Productos</th><th>Pago</th><th>Total</th><th></th></tr></thead>
        <tbody>
          ${[...ventas].reverse().map(v => `
            <tr>
              <td style="white-space:nowrap;">${formatHora(v.fecha)}</td>
              <td style="font-size:12.5px;">${v.items.map(i => `${i.nombre} x${i.cantidad}`).join(', ')}</td>
              <td><span class="badge ${v.metodoPago === 'transferencia' ? 'badge-teal' : 'badge-amber'}">${v.metodoPago === 'transferencia' ? '📲 Transf.' : '💵 Efectivo'}</span></td>
              <td><strong>${formatCOP(v.total)}</strong></td>
              <td><button class="btn btn-danger" onclick="eliminarVentaDulceria('${v.id}')">✕</button></td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

async function eliminarVentaDulceria(id) {
  if (!confirm('¿Eliminar esta venta? El stock se restaurará.')) return;

  try {
    await DulceriaVentasStore.removeVenta(id);
    toast('Venta eliminada y stock restaurado', 'error');
    await renderDulceriaVentas();
  } catch (error) {
    console.error(error);
    toast('No se pudo eliminar la venta', 'error');
  }
}

async function actualizarStatsDulceria() {
  const ventasHoy = await DulceriaVentasStore.getHoy();
  const statEls = document.querySelectorAll('.stat-chip-value');
  if (statEls[0]) statEls[0].textContent = ventasHoy.length;
  if (statEls[1]) statEls[1].textContent = formatCOP(sumVentas(ventasHoy));
}
