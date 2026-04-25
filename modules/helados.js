/**
 * modules/helados.js
 * Módulo de heladería con persistencia en Firestore.
 */

let carritoHelados = [];

async function getProductosRapidos() {
  return HeladosConfigStore.getProductosRapidos();
}

async function saveProductosRapidos(lista) {
  return HeladosConfigStore.saveProductosRapidos(lista);
}

async function renderHeladosVentas() {
  renderLoading('Cargando ventas de heladería...');
  const ventasHoy = await HeladosStore.getHoy();
  const totalHoy = sumVentas(ventasHoy);

  renderPage(`
    <div class="page-header">
      <h1 class="page-title">🍦 Heladería</h1>
      <p class="page-subtitle">Registra las ventas del día — productos libres sin inventario</p>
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

    <div class="card">
      <div class="card-title">Nueva venta</div>

      <div style="margin-bottom:14px;">
        <div class="form-label" style="margin-bottom:8px;">Productos rápidos</div>
        <div id="helados-rapidos-grid" style="display:flex;flex-wrap:wrap;gap:8px;"></div>
      </div>

      <div class="divider"></div>
      <div class="form-grid" style="grid-template-columns:1fr 1fr auto;align-items:end;gap:10px;">
        <div class="form-group">
          <label class="form-label">Producto</label>
          <input class="form-input" id="h-nombre" placeholder="Ej: Michelada" />
        </div>
        <div class="form-group">
          <label class="form-label">Precio</label>
          <input class="form-input" id="h-precio" type="number" placeholder="0" min="0" />
        </div>
        <button class="btn btn-ghost" onclick="agregarItemHelado()">+ Agregar</button>
      </div>

      <div id="helados-carrito" style="margin-top:18px;"></div>
    </div>

    <div class="card">
      <div class="card-title">Ventas registradas hoy</div>
      <div id="helados-historial"></div>
    </div>

    <div class="card">
      <div class="card-title">Gestionar productos rápidos</div>
      <div class="form-grid" style="grid-template-columns:1fr 1fr auto;">
        <div class="form-group">
          <label class="form-label">Nombre</label>
          <input class="form-input" id="h-rp-nombre" placeholder="Nuevo producto" />
        </div>
        <div class="form-group">
          <label class="form-label">Precio base</label>
          <input class="form-input" id="h-rp-precio" type="number" placeholder="0" min="0" />
        </div>
        <button class="btn btn-primary" onclick="agregarProductoRapido()">Guardar</button>
      </div>
      <div style="margin-top:14px;" id="lista-rapidos-admin"></div>
    </div>
  `);

  carritoHelados = [];
  await renderRapidosGrid();
  renderCarritoHelados();
  await renderHistorialHelados();
  await renderAdminRapidos();
}

async function renderRapidosGrid() {
  const grid = document.getElementById('helados-rapidos-grid');
  if (!grid) return;
  const lista = await getProductosRapidos();
  grid.innerHTML = lista.map(p => `
    <button class="cat-tab" onclick="agregarRapido('${p.id}')">
      ${p.nombre} <span style="opacity:.65;font-size:11px;"> ${formatCOP(p.precio)}</span>
    </button>
  `).join('');
}

async function agregarRapido(id) {
  const p = (await getProductosRapidos()).find(x => String(x.id) === String(id));
  if (!p) return;
  const existe = carritoHelados.find(x => x.nombre === p.nombre);
  if (existe) existe.cantidad++;
  else carritoHelados.push({ nombre: p.nombre, precio: p.precio, cantidad: 1 });
  renderCarritoHelados();
}

function agregarItemHelado() {
  const nombre = document.getElementById('h-nombre').value.trim();
  const precio = parseFloat(document.getElementById('h-precio').value) || 0;
  if (!nombre) { toast('Escribe el nombre del producto', 'error'); return; }
  if (precio <= 0) { toast('Ingresa un precio válido', 'error'); return; }

  const existe = carritoHelados.find(x => x.nombre === nombre);
  if (existe) existe.cantidad++;
  else carritoHelados.push({ nombre, precio, cantidad: 1 });

  document.getElementById('h-nombre').value = '';
  document.getElementById('h-precio').value = '';
  renderCarritoHelados();
}

function renderCarritoHelados() {
  const cont = document.getElementById('helados-carrito');
  if (!cont) return;
  if (!carritoHelados.length) {
    cont.innerHTML = '<div class="empty-state" style="padding:20px"><p class="empty-text">El carrito está vacío</p></div>';
    return;
  }

  const total = carritoHelados.reduce((s, i) => s + i.precio * i.cantidad, 0);
  cont.innerHTML = `
    ${carritoHelados.map((item, idx) => `
      <div class="cart-row">
        <div>
          <div class="cart-row-name">${item.nombre}</div>
          <div class="cart-row-meta">${formatCOP(item.precio)} c/u</div>
        </div>
        <div class="qty-ctrl">
          <button class="qty-btn" onclick="cambiarCantHelado(${idx},-1)">−</button>
          <span class="qty-value">${item.cantidad}</span>
          <button class="qty-btn" onclick="cambiarCantHelado(${idx},1)">+</button>
        </div>
        <div style="font-weight:500;min-width:80px;text-align:right;">${formatCOP(item.precio * item.cantidad)}</div>
        <button class="btn btn-danger" onclick="quitarItemHelado(${idx})">✕</button>
      </div>
    `).join('')}
    <div class="cart-total-row">
      <span>Total</span>
      <span>${formatCOP(total)}</span>
    </div>
    <div style="margin-top:14px;display:flex;align-items:center;gap:10px;flex-wrap:wrap;justify-content:flex-end;">
      <div style="display:flex;align-items:center;gap:8px;">
        <label class="form-label" style="margin:0;white-space:nowrap;">Pago:</label>
        <select class="form-select" id="h-metodo-pago" style="height:34px;font-size:13px;width:150px;">
          <option value="efectivo">💵 Efectivo</option>
          <option value="transferencia">📲 Transferencia</option>
        </select>
      </div>
      <button class="btn btn-ghost btn-sm" onclick="limpiarCarritoHelados()">Limpiar</button>
      <button class="btn btn-primary" onclick="confirmarVentaHelados()">✓ Confirmar venta</button>
    </div>
  `;
}

function cambiarCantHelado(idx, delta) {
  carritoHelados[idx].cantidad += delta;
  if (carritoHelados[idx].cantidad <= 0) carritoHelados.splice(idx, 1);
  renderCarritoHelados();
}

function quitarItemHelado(idx) {
  carritoHelados.splice(idx, 1);
  renderCarritoHelados();
}

function limpiarCarritoHelados() {
  carritoHelados = [];
  renderCarritoHelados();
}

async function confirmarVentaHelados() {
  if (!carritoHelados.length) { toast('No hay items en el carrito', 'error'); return; }

  try {
    const total = carritoHelados.reduce((s, i) => s + i.precio * i.cantidad, 0);
    const metodoPago = document.getElementById('h-metodo-pago')?.value || 'efectivo';

    await HeladosStore.addVenta({
      items: carritoHelados.map(i => ({ ...i })),
      total,
      metodoPago
    });

    toast('¡Venta registrada! ' + formatCOP(total));
    carritoHelados = [];
    renderCarritoHelados();
    await renderHistorialHelados();
    await actualizarStatsHelados();
  } catch (error) {
    console.error(error);
    toast('No se pudo registrar la venta', 'error');
  }
}

async function renderHistorialHelados() {
  const cont = document.getElementById('helados-historial');
  if (!cont) return;
  const ventas = await HeladosStore.getHoy();
  if (!ventas.length) {
    cont.innerHTML = '<div class="empty-state" style="padding:20px"><div class="empty-icon">🍦</div><p class="empty-text">Sin ventas registradas hoy</p></div>';
    return;
  }

  cont.innerHTML = `
    <div class="table-wrap">
      <table>
        <thead><tr>
          <th>Hora</th><th>Detalle</th><th>Pago</th><th>Total</th><th></th>
        </tr></thead>
        <tbody>
          ${[...ventas].reverse().map(v => `
            <tr>
              <td style="white-space:nowrap;">${formatHora(v.fecha)}</td>
              <td style="font-size:12.5px;">${v.items.map(i => `${i.nombre} x${i.cantidad}`).join(', ')}</td>
              <td><span class="badge ${v.metodoPago === 'transferencia' ? 'badge-teal' : 'badge-amber'}">${v.metodoPago === 'transferencia' ? '📲 Transf.' : '💵 Efectivo'}</span></td>
              <td><strong>${formatCOP(v.total)}</strong></td>
              <td><button class="btn btn-danger" onclick="eliminarVentaHelado('${v.id}')">✕</button></td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

async function eliminarVentaHelado(id) {
  if (!confirm('¿Eliminar esta venta?')) return;
  try {
    await HeladosStore.removeVenta(id);
    toast('Venta eliminada', 'error');
    await renderHistorialHelados();
    await actualizarStatsHelados();
  } catch (error) {
    console.error(error);
    toast('No se pudo eliminar la venta', 'error');
  }
}

async function agregarProductoRapido() {
  const nombre = document.getElementById('h-rp-nombre').value.trim();
  const precio = parseFloat(document.getElementById('h-rp-precio').value) || 0;

  if (!nombre) { toast('Escribe el nombre', 'error'); return; }
  if (precio <= 0) { toast('Ingresa un precio válido', 'error'); return; }

  const lista = await getProductosRapidos();
  lista.push({ id: String(Date.now()), nombre, precio });
  await saveProductosRapidos(lista);

  document.getElementById('h-rp-nombre').value = '';
  document.getElementById('h-rp-precio').value = '';
  toast('Producto rápido guardado');

  await renderRapidosGrid();
  await renderAdminRapidos();
}

async function renderAdminRapidos() {
  const cont = document.getElementById('lista-rapidos-admin');
  if (!cont) return;
  const lista = await getProductosRapidos();

  if (!lista.length) {
    cont.innerHTML = '<p style="font-size:13px;color:var(--ink-muted)">No hay productos rápidos.</p>';
    return;
  }

  cont.innerHTML = `
    <div class="table-wrap">
      <table>
        <thead><tr><th>Nombre</th><th>Precio base</th><th></th></tr></thead>
        <tbody>
          ${lista.map(p => `
            <tr>
              <td>${p.nombre}</td>
              <td>${formatCOP(p.precio)}</td>
              <td><button class="btn btn-danger" onclick="eliminarProductoRapido('${p.id}')">✕</button></td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

async function eliminarProductoRapido(id) {
  const lista = (await getProductosRapidos()).filter(p => String(p.id) !== String(id));
  await saveProductosRapidos(lista);
  await renderRapidosGrid();
  await renderAdminRapidos();
}

async function actualizarStatsHelados() {
  const ventasHoy = await HeladosStore.getHoy();
  const statEls = document.querySelectorAll('.stat-chip-value');
  if (statEls[0]) statEls[0].textContent = ventasHoy.length;
  if (statEls[1]) statEls[1].textContent = formatCOP(sumVentas(ventasHoy));
}
