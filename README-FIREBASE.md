# Migración a Firebase (Firestore)

Este paquete ya viene adaptado para usar Cloud Firestore.

## Estructura
- `index.html`
- `js/storage.js`
- `js/utils.js`
- `js/router.js`
- `js/app.js`
- `modules/helados.js`
- `modules/inventario.js`
- `modules/dulceria-ventas.js`
- `modules/reporte.js`
- `css/main.css`

## Qué cambió
- Se eliminó la persistencia principal en `localStorage`.
- Ahora el inventario, las ventas de heladería, las ventas de dulcería y la configuración de productos rápidos viven en Firestore.
- La venta de dulcería y el descuento/restauración de stock usan transacciones.
- Si Firestore está vacío y el navegador todavía tiene datos antiguos en `localStorage`, la app los migra automáticamente la primera vez.

## Antes de probar
1. En Firebase Console entra a **Build → Firestore Database**.
2. Crea la base de datos.
3. Para pruebas rápidas, usa **Test mode** temporalmente.
4. Luego reemplaza las reglas por unas más seguras.

## Colecciones usadas
- `inventario`
- `ventas_helados`
- `ventas_dulceria`
- `config/helados_rapidos`

## Regla temporal de ejemplo
```txt
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if request.time < timestamp.date(2026, 6, 30);
    }
  }
}
```

## Recomendación
Cuando quieras, el siguiente paso ideal es agregar Firebase Authentication para cerrar la base y dejar de usar reglas abiertas.
