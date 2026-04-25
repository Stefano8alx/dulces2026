/**
 * storage.js
 * Persistencia principal en Cloud Firestore.
 * Incluye migración automática desde localStorage si Firestore está vacío.
 */

const Storage = (() => {
  const PREFIX = 'tienda_';

  function key(name) { return PREFIX + name; }

  function get(name, defaultVal = null) {
    try {
      const raw = localStorage.getItem(key(name));
      return raw !== null ? JSON.parse(raw) : defaultVal;
    } catch {
      return defaultVal;
    }
  }

  function set(name, value) {
    try {
      localStorage.setItem(key(name), JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }

  function remove(name) {
    localStorage.removeItem(key(name));
  }

  return { key, get, set, remove };
})();

const DEFAULT_HELADOS_RAPIDOS = [
  { id: '1', nombre: 'Bola de helado', precio: 2000 },
  { id: '2', nombre: 'Doble bola', precio: 3500 },
  { id: '3', nombre: 'Triple bola', precio: 5000 },
  { id: '4', nombre: 'Batido pequeño', precio: 5000 },
  { id: '5', nombre: 'Batido grande', precio: 7000 },
  { id: '6', nombre: 'Michelada', precio: 8000 },
  { id: '7', nombre: 'Paleta', precio: 2500 },
  { id: '8', nombre: 'Raspado', precio: 3000 }
];

function ensureFirebaseReady() {
  if (!window.firebase || !firebase.apps || !firebase.apps.length) {
    throw new Error('Firebase no fue inicializado correctamente.');
  }
  return firebase.firestore();
}

const FirestoreService = (() => {
  const db = ensureFirebaseReady();

async function ping() {
  return true;
}

  async function getCollection(name, orderField = null) {
    let ref = db.collection(name);
    if (orderField) ref = ref.orderBy(orderField, 'asc');
    const snap = await ref.get();
    return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  }

  async function getDoc(collectionName, id) {
    const snap = await db.collection(collectionName).doc(String(id)).get();
    return snap.exists ? { id: snap.id, ...snap.data() } : null;
  }

  async function setDoc(collectionName, id, data, merge = false) {
    await db.collection(collectionName).doc(String(id)).set(data, { merge });
    return { id: String(id), ...data };
  }

  async function addDoc(collectionName, data) {
    const ref = db.collection(collectionName).doc();
    const payload = { id: ref.id, ...data };
    await ref.set(payload);
    return payload;
  }

  async function updateDoc(collectionName, id, cambios) {
    await db.collection(collectionName).doc(String(id)).set(cambios, { merge: true });
    return true;
  }

  async function deleteDoc(collectionName, id) {
    await db.collection(collectionName).doc(String(id)).delete();
    return true;
  }

  function batch() {
    return db.batch();
  }

  function runTransaction(handler) {
    return db.runTransaction(handler);
  }

  return {
    db,
    ping,
    getCollection,
    getDoc,
    setDoc,
    addDoc,
    updateDoc,
    deleteDoc,
    batch,
    runTransaction
  };
})();

function normalizeNumber(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function sameLocalDay(fechaA, fechaB) {
  return new Date(fechaA).toDateString() === new Date(fechaB).toDateString();
}

function sortByFechaAsc(items) {
  return [...items].sort((a, b) => new Date(a.fecha) - new Date(b.fecha));
}

async function migrateLocalDataIfNeeded() {
  const alreadyMigrated = Storage.get('firestore_migrated', false);
  if (alreadyMigrated) {
    return { migrated: false, reason: 'already_marked' };
  }

  const localInventario = Storage.get('inventario', []);
  const localHelados = Storage.get('ventas_helados', []);
  const localDulceria = Storage.get('ventas_dulceria', []);
  const localRapidos = Storage.get('helados_rapidos', []);

  const hasLocalData =
    localInventario.length ||
    localHelados.length ||
    localDulceria.length ||
    localRapidos.length;

  if (!hasLocalData) {
    return { migrated: false, reason: 'no_local_data' };
  }

  const db = FirestoreService.db;
  const [invSnap, helSnap, dulSnap, configSnap] = await Promise.all([
    db.collection('inventario').limit(1).get(),
    db.collection('ventas_helados').limit(1).get(),
    db.collection('ventas_dulceria').limit(1).get(),
    db.collection('config').doc('helados_rapidos').get()
  ]);

  const cloudHasData =
    !invSnap.empty ||
    !helSnap.empty ||
    !dulSnap.empty ||
    configSnap.exists;

  if (cloudHasData) {
    Storage.set('firestore_migrated', true);
    return { migrated: false, reason: 'cloud_not_empty' };
  }

  const batch = FirestoreService.batch();
  const now = new Date().toISOString();

  localInventario.forEach((item, index) => {
    const id = String(item.id || `inv_${Date.now()}_${index}`);
    batch.set(db.collection('inventario').doc(id), {
      id,
      nombre: String(item.nombre || '').trim(),
      categoria: item.categoria || 'Otros',
      cantidad: normalizeNumber(item.cantidad, 0),
      precio: normalizeNumber(item.precio, 0),
      creado: item.creado || now
    });
  });

  localHelados.forEach((venta, index) => {
    const id = String(venta.id || `vh_${Date.now()}_${index}`);
    batch.set(db.collection('ventas_helados').doc(id), {
      id,
      items: Array.isArray(venta.items) ? venta.items.map(item => ({
        nombre: String(item.nombre || '').trim(),
        precio: normalizeNumber(item.precio, 0),
        cantidad: normalizeNumber(item.cantidad, 1)
      })) : [],
      total: normalizeNumber(venta.total, 0),
      metodoPago: venta.metodoPago || 'efectivo',
      fecha: venta.fecha || now
    });
  });

  localDulceria.forEach((venta, index) => {
    const id = String(venta.id || `vd_${Date.now()}_${index}`);
    batch.set(db.collection('ventas_dulceria').doc(id), {
      id,
      items: Array.isArray(venta.items) ? venta.items.map(item => ({
        productoId: String(item.productoId || item.id || ''),
        nombre: String(item.nombre || '').trim(),
        precio: normalizeNumber(item.precio, 0),
        cantidad: normalizeNumber(item.cantidad, 1)
      })) : [],
      total: normalizeNumber(venta.total, 0),
      metodoPago: venta.metodoPago || 'efectivo',
      fecha: venta.fecha || now
    });
  });

  const rapidos = (localRapidos.length ? localRapidos : DEFAULT_HELADOS_RAPIDOS).map((item, index) => ({
    id: String(item.id || `rp_${Date.now()}_${index}`),
    nombre: String(item.nombre || '').trim(),
    precio: normalizeNumber(item.precio, 0)
  }));

  batch.set(db.collection('config').doc('helados_rapidos'), {
    items: rapidos,
    actualizado: now
  }, { merge: true });

  await batch.commit();
  Storage.set('firestore_migrated', true);

  return {
    migrated: true,
    reason: 'imported',
    resumen: {
      inventario: localInventario.length,
      ventasHelados: localHelados.length,
      ventasDulceria: localDulceria.length,
      rapidos: rapidos.length
    }
  };
}

const AppData = (() => {
  let initPromise = null;

  async function init() {
    if (!initPromise) {
      initPromise = (async () => {
        await FirestoreService.ping();
        return migrateLocalDataIfNeeded();
      })();
    }
    return initPromise;
  }

  return { init };
})();

/* ─── Inventario Dulcería ─────────────────────────────────── */
const InventarioStore = (() => {
  const COLLECTION = 'inventario';

  async function getAll() {
    const items = await FirestoreService.getCollection(COLLECTION, 'creado');
    return items.map(item => ({
      ...item,
      cantidad: normalizeNumber(item.cantidad, 0),
      precio: normalizeNumber(item.precio, 0)
    }));
  }

  async function add(producto) {
    const payload = {
      nombre: String(producto.nombre || '').trim(),
      categoria: producto.categoria || 'Otros',
      cantidad: normalizeNumber(producto.cantidad, 0),
      precio: normalizeNumber(producto.precio, 0),
      creado: new Date().toISOString()
    };
    return FirestoreService.addDoc(COLLECTION, payload);
  }

  async function update(id, cambios) {
    return FirestoreService.updateDoc(COLLECTION, id, {
      ...cambios,
      cantidad: cambios.cantidad !== undefined ? normalizeNumber(cambios.cantidad, 0) : cambios.cantidad,
      precio: cambios.precio !== undefined ? normalizeNumber(cambios.precio, 0) : cambios.precio,
      actualizado: new Date().toISOString()
    });
  }

  async function remove(id) {
    return FirestoreService.deleteDoc(COLLECTION, id);
  }

  async function decrementarStock(id, cantidad) {
    const delta = normalizeNumber(cantidad, 0);
    return FirestoreService.runTransaction(async tx => {
      const ref = FirestoreService.db.collection(COLLECTION).doc(String(id));
      const snap = await tx.get(ref);

      if (!snap.exists) {
        throw new Error('PRODUCTO_NO_EXISTE');
      }

      const actual = normalizeNumber(snap.data().cantidad, 0);
      const nuevo = actual - delta;

      if (nuevo < 0) {
        throw new Error('STOCK_INSUFICIENTE');
      }

      tx.update(ref, {
        cantidad: nuevo,
        actualizado: new Date().toISOString()
      });

      return true;
    });
  }

  return { getAll, add, update, remove, decrementarStock };
})();

/* ─── Ventas Heladería ────────────────────────────────────── */
const HeladosStore = (() => {
  const COLLECTION = 'ventas_helados';

  async function getAll() {
    const ventas = await FirestoreService.getCollection(COLLECTION, 'fecha');
    return sortByFechaAsc(ventas);
  }

  async function addVenta(venta) {
    const payload = {
      items: Array.isArray(venta.items) ? venta.items.map(item => ({
        nombre: String(item.nombre || '').trim(),
        precio: normalizeNumber(item.precio, 0),
        cantidad: normalizeNumber(item.cantidad, 1)
      })) : [],
      total: normalizeNumber(venta.total, 0),
      metodoPago: venta.metodoPago || 'efectivo',
      fecha: new Date().toISOString()
    };
    return FirestoreService.addDoc(COLLECTION, payload);
  }

  async function removeVenta(id) {
    return FirestoreService.deleteDoc(COLLECTION, id);
  }

  async function getHoy() {
    const hoy = new Date();
    const ventas = await getAll();
    return ventas.filter(v => sameLocalDay(v.fecha, hoy));
  }

  async function getByDate(fecha) {
    const base = new Date(fecha);
    const ventas = await getAll();
    return ventas.filter(v => sameLocalDay(v.fecha, base));
  }

  return { getAll, addVenta, removeVenta, getHoy, getByDate };
})();

/* ─── Ventas Dulcería ─────────────────────────────────────── */
const DulceriaVentasStore = (() => {
  const COLLECTION = 'ventas_dulceria';

  async function getAll() {
    const ventas = await FirestoreService.getCollection(COLLECTION, 'fecha');
    return sortByFechaAsc(ventas);
  }

  async function addVenta(venta) {
    return addVentaConStock(venta);
  }

  async function addVentaConStock(venta) {
    const now = new Date().toISOString();
    const ventaRef = FirestoreService.db.collection(COLLECTION).doc();
    const payload = {
      id: ventaRef.id,
      items: Array.isArray(venta.items) ? venta.items.map(item => ({
        productoId: String(item.productoId || ''),
        nombre: String(item.nombre || '').trim(),
        precio: normalizeNumber(item.precio, 0),
        cantidad: normalizeNumber(item.cantidad, 1)
      })) : [],
      total: normalizeNumber(venta.total, 0),
      metodoPago: venta.metodoPago || 'efectivo',
      fecha: now
    };

    await FirestoreService.runTransaction(async tx => {
      for (const item of payload.items) {
        const ref = FirestoreService.db.collection('inventario').doc(String(item.productoId));
        const snap = await tx.get(ref);

        if (!snap.exists) {
          throw new Error(`NO_EXISTE_${item.nombre}`);
        }

        const actual = normalizeNumber(snap.data().cantidad, 0);
        if (actual < item.cantidad) {
          throw new Error(`STOCK_INSUFICIENTE_${item.nombre}`);
        }

        tx.update(ref, {
          cantidad: actual - item.cantidad,
          actualizado: now
        });
      }

      tx.set(ventaRef, payload);
    });

    return payload;
  }

  async function removeVenta(id) {
    const ventaRef = FirestoreService.db.collection(COLLECTION).doc(String(id));

    await FirestoreService.runTransaction(async tx => {
      const ventaSnap = await tx.get(ventaRef);
      if (!ventaSnap.exists) {
        return true;
      }

      const venta = ventaSnap.data();
      const items = Array.isArray(venta.items) ? venta.items : [];
      const now = new Date().toISOString();

      for (const item of items) {
        const ref = FirestoreService.db.collection('inventario').doc(String(item.productoId));
        const prodSnap = await tx.get(ref);

        if (!prodSnap.exists) continue;

        const actual = normalizeNumber(prodSnap.data().cantidad, 0);
        tx.update(ref, {
          cantidad: actual + normalizeNumber(item.cantidad, 0),
          actualizado: now
        });
      }

      tx.delete(ventaRef);
      return true;
    });

    return true;
  }

  async function getHoy() {
    const hoy = new Date();
    const ventas = await getAll();
    return ventas.filter(v => sameLocalDay(v.fecha, hoy));
  }

  async function getByDate(fecha) {
    const base = new Date(fecha);
    const ventas = await getAll();
    return ventas.filter(v => sameLocalDay(v.fecha, base));
  }

  return { getAll, addVenta, addVentaConStock, removeVenta, getHoy, getByDate };
})();

/* ─── Configuración Helados ───────────────────────────────── */
const HeladosConfigStore = (() => {
  const COLLECTION = 'config';
  const DOC_ID = 'helados_rapidos';

  async function getProductosRapidos() {
    const doc = await FirestoreService.getDoc(COLLECTION, DOC_ID);
    if (doc && Array.isArray(doc.items) && doc.items.length) {
      return doc.items.map(item => ({
        id: String(item.id),
        nombre: String(item.nombre || '').trim(),
        precio: normalizeNumber(item.precio, 0)
      }));
    }

    const local = Storage.get('helados_rapidos', []);
    const items = (local.length ? local : DEFAULT_HELADOS_RAPIDOS).map((item, index) => ({
      id: String(item.id || `rp_${Date.now()}_${index}`),
      nombre: String(item.nombre || '').trim(),
      precio: normalizeNumber(item.precio, 0)
    }));

    await saveProductosRapidos(items);
    return items;
  }

  async function saveProductosRapidos(items) {
    const payload = {
      items: items.map((item, index) => ({
        id: String(item.id || `rp_${Date.now()}_${index}`),
        nombre: String(item.nombre || '').trim(),
        precio: normalizeNumber(item.precio, 0)
      })),
      actualizado: new Date().toISOString()
    };

    await FirestoreService.setDoc(COLLECTION, DOC_ID, payload, true);
    return payload.items;
  }

  return { getProductosRapidos, saveProductosRapidos };
})();

window.Storage = Storage;
window.FirestoreService = FirestoreService;
window.AppData = AppData;
window.InventarioStore = InventarioStore;
window.HeladosStore = HeladosStore;
window.DulceriaVentasStore = DulceriaVentasStore;
window.HeladosConfigStore = HeladosConfigStore;
