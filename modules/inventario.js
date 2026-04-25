/**
 * modules/inventario.js
 * Inventario con persistencia en Firestore.
 */

let filtroCategoria = 'Todos';

async function renderInventario() {
  renderLoading('Cargando inventario...');
  const todos = await InventarioStore.getAll();
  const totalProductos = todos.length;
  const valorTotal = todos.reduce((s, p) => s + (p.precio * p.cantidad), 0);
  const bajoStock = todos.filter(p => p.cantidad <= 3).length;

  renderPage(`
    <div class="page-header">
      <h1 class="page-title">📦 Inventario — Dulcería & Miscelánea</h1>
      <p class="page-subtitle">Administra los productos, precios, cantidades y categorías</p>
    </div>

    <div class="stat-row">
      <div class="stat-chip accent-teal">
        <div class="stat-chip-label">Productos</div>
        <div class="stat-chip-value">${totalProductos}</div>
      </div>
      <div class="stat-chip accent-amber">
        <div class="stat-chip-label">Valor inventario</div>
        <div class="stat-chip-value" style="font-size:16px;">${formatCOP(valorTotal)}</div>
      </div>
      <div class="stat-chip ${bajoStock > 0 ? 'accent-terra' : ''}">
        <div class="stat-chip-label">Stock bajo (≤3)</div>
        <div class="stat-chip-value">${bajoStock}</div>
      </div>
    </div>

    <div class="card">
      <div class="card-title">Agregar producto</div>
      <div class="form-grid" id="inv-form-grid" style="grid-template-columns:1fr 1fr 90px 1fr auto;">
        <div class="form-group">
          <label class="form-label">Nombre</label>
          <input class="form-input" id="inv-nombre" placeholder="Ej: Lapicero azul" />
        </div>
        <div class="form-group">
          <label class="form-label">Categoría</label>
          <select class="form-select" id="inv-cat">
            ${CATEGORIAS.map(c => `<option value="${c}">${c}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Cantidad</label>
          <input class="form-input" id="inv-cant" type="number" min="0" placeholder="0" />
        </div>
        <div class="form-group">
          <label class="form-label">Precio unitario</label>
          <input class="form-input" id="inv-precio" type="number" min="0" placeholder="0" />
        </div>
        <button class="btn btn-primary" style="align-self:flex-end;" onclick="guardarProducto()">+ Agregar</button>
      </div>
    </div>

    <div class="card">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;flex-wrap:wrap;gap:10px;">
        <div class="card-title" style="margin:0;border:none;padding:0;">Productos en inventario</div>
        <input class="form-input" id="inv-buscar" style="width:180px;" placeholder="🔍 Buscar..." oninput="renderTablaInventario()" />
      </div>
      <div class="cat-tabs" id="inv-cat-tabs"></div>
      <div id="inv-tabla"></div>
    </div>
  `);

  renderCatTabs();
  await renderTablaInventario();
}

function renderCatTabs() {
  const tabs = document.getElementById('inv-cat-tabs');
  if (!tabs) return;
  const todas = ['Todos', ...CATEGORIAS];
  tabs.innerHTML = todas.map(c => `
    <button class="cat-tab ${c === filtroCategoria ? 'active' : ''}"
      onclick="filtrarCategoria('${c}')">${c}</button>
  `).join('');
}

async function filtrarCategoria(cat) {
  filtroCategoria = cat;
  renderCatTabs();
  await renderTablaInventario();
}

async function renderTablaInventario() {
  const cont = document.getElementById('inv-tabla');
  if (!cont) return;
  const busqueda = (document.getElementById('inv-buscar')?.value || '').toLowerCase();

  let items = await InventarioStore.getAll();
  if (filtroCategoria !== 'Todos') items = items.filter(p => p.categoria === filtroCategoria);
  if (busqueda) items = items.filter(p => p.nombre.toLowerCase().includes(busqueda));

  if (!items.length) {
    cont.innerHTML = `<div class="empty-state"><div class="empty-icon">📦</div><p class="empty-text">Sin productos${busqueda ? ' para "' + busqueda + '"' : ''}</p></div>`;
    return;
  }

  cont.innerHTML = `
    <div class="table-wrap">
      <table>
        <thead><tr>
          <th>Producto</th><th>Categoría</th><th>Precio</th><th>Stock</th><th>Valor total</th><th></th>
        </tr></thead>
        <tbody>
          ${items.map(p => `
            <tr>
              <td><strong>${p.nombre}</strong></td>
              <td><span class="badge badge-teal">${p.categoria}</span></td>
              <td>${formatCOP(p.precio)}</td>
              <td>
                <div class="qty-ctrl">
                  <button class="qty-btn" onclick="ajustarStock('${p.id}',-1)">−</button>
                  <span class="qty-value ${p.cantidad <= 3 ? 'low-stock' : ''}">${p.cantidad}</span>
                  <button class="qty-btn" onclick="ajustarStock('${p.id}',1)">+</button>
                </div>
                ${p.cantidad <= 3 ? '<div class="low-stock">Stock bajo</div>' : ''}
              </td>
              <td>${formatCOP(p.precio * p.cantidad)}</td>
              <td style="display:flex;gap:6px;">
                <button class="btn btn-ghost btn-sm" onclick="editarProducto('${p.id}')">✏</button>
                <button class="btn btn-danger" onclick="eliminarProducto('${p.id}')">✕</button>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

async function guardarProducto() {
  const nombre = document.getElementById('inv-nombre')?.value.trim();
  const cat = document.getElementById('inv-cat')?.value;
  const cant = parseInt(document.getElementById('inv-cant')?.value, 10) || 0;
  const precio = parseFloat(document.getElementById('inv-precio')?.value) || 0;

  if (!nombre) { toast('El nombre es obligatorio', 'error'); return; }
  if (precio <= 0) { toast('Ingresa un precio válido', 'error'); return; }

  try {
    await InventarioStore.add({ nombre, categoria: cat, cantidad: cant, precio });
    toast(`"${nombre}" agregado al inventario`);
    ['inv-nombre', 'inv-cant', 'inv-precio'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = '';
    });
    await renderInventario();
  } catch (error) {
    console.error(error);
    toast('No se pudo guardar el producto', 'error');
  }
}

async function ajustarStock(id, delta) {
  try {
    const items = await InventarioStore.getAll();
    const p = items.find(x => String(x.id) === String(id));
    if (!p) return;

    const nuevaCant = Math.max(0, p.cantidad + delta);
    await InventarioStore.update(p.id, { cantidad: nuevaCant });
    await renderInventario();
  } catch (error) {
    console.error(error);
    toast('No se pudo actualizar el stock', 'error');
  }
}

async function eliminarProducto(id) {
  if (!confirm('¿Eliminar este producto del inventario?')) return;
  try {
    await InventarioStore.remove(id);
    toast('Producto eliminado', 'error');
    await renderInventario();
  } catch (error) {
    console.error(error);
    toast('No se pudo eliminar el producto', 'error');
  }
}

async function editarProducto(id) {
  const items = await InventarioStore.getAll();
  const p = items.find(x => String(x.id) === String(id));
  if (!p) return;

  const nombre = prompt('Nombre:', p.nombre);
  if (nombre === null) return;
  const precio = parseFloat(prompt('Precio unitario:', p.precio));
  const cant = parseInt(prompt('Cantidad en stock:', p.cantidad), 10);

  if (isNaN(precio) || isNaN(cant)) {
    toast('Datos inválidos', 'error');
    return;
  }

  try {
    await InventarioStore.update(p.id, {
      nombre: nombre.trim() || p.nombre,
      precio,
      cantidad: cant
    });
    toast('Producto actualizado');
    await renderInventario();
  } catch (error) {
    console.error(error);
    toast('No se pudo actualizar el producto', 'error');
  }
}
