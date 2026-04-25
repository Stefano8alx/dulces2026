/**
 * modules/reporte.js
 * Reporte diario consultando Firestore.
 */

async function renderReporteDiario() {

  // 🔐 PROTECCIÓN CON CONTRASEÑA
  const password = prompt('🔐 Ingrese la contraseña para ver el reporte:');

  if (password !== 'Elis8al') {
    toast('Contraseña incorrecta', 'error');
    return;
  }

  // 👉 si la contraseña es correcta sigue normal
  const fechaInput = todayInputValue();

  renderPage(
    '<div class="page-header">' +
      '<h1 class="page-title">📄 Reporte Diario</h1>' +
      '<p class="page-subtitle">Vista de ventas por fecha con desglose por método de pago</p>' +
    '</div>' +
    '<div class="card">' +
      '<div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">' +
        '<div class="form-group" style="flex:0 0 auto;">' +
          '<label class="form-label">Fecha del reporte</label>' +
          '<input class="form-input" type="date" id="rpt-fecha" value="' + fechaInput + '" onchange="actualizarVistaReporte()" />' +
        '</div>' +
        '<button class="btn btn-teal" style="align-self:flex-end;" onclick="descargarPDF()">⬇ Descargar PDF</button>' +
        '<button class="btn btn-ghost" style="align-self:flex-end;" onclick="imprimirReporte()">🖨 Imprimir</button>' +
      '</div>' +
    '</div>' +
    '<div id="rpt-preview" class="card"><p style="color:var(--ink-muted);">Cargando reporte...</p></div>'
  );

  await actualizarVistaReporte();
}

async function getDatosReporte(fecha) {
  const fechaStr = new Date(fecha).toDateString();

  const [ventasHelados, ventasDulceria] = await Promise.all([
    HeladosStore.getAll(),
    DulceriaVentasStore.getAll()
  ]);

  const heladosDelDia = ventasHelados.filter(v => new Date(v.fecha).toDateString() === fechaStr);
  const dulceriaDelDia = ventasDulceria.filter(v => new Date(v.fecha).toDateString() === fechaStr);

  const heladosEfectivo = heladosDelDia.filter(v => (v.metodoPago || 'efectivo') === 'efectivo');
  const heladosTransferencia = heladosDelDia.filter(v => v.metodoPago === 'transferencia');
  const dulceriaEfectivo = dulceriaDelDia.filter(v => (v.metodoPago || 'efectivo') === 'efectivo');
  const dulceriaTransferencia = dulceriaDelDia.filter(v => v.metodoPago === 'transferencia');

  const totalHE = sumVentas(heladosEfectivo);
  const totalHT = sumVentas(heladosTransferencia);
  const totalDE = sumVentas(dulceriaEfectivo);
  const totalDT = sumVentas(dulceriaTransferencia);

  return {
    ventasHelados: heladosDelDia,
    ventasDulceria: dulceriaDelDia,
    heladosEfectivo,
    heladosTransferencia,
    dulceriaEfectivo,
    dulceriaTransferencia,
    totalHeladosEfectivo: totalHE,
    totalHeladosTransferencia: totalHT,
    totalDulceriaEfectivo: totalDE,
    totalDulceriaTransferencia: totalDT,
    totalHelados: totalHE + totalHT,
    totalDulceria: totalDE + totalDT,
    totalGeneral: totalHE + totalHT + totalDE + totalDT
  };
}

function buildColPreview(titulo, bgHeader, bgFooter, colorFooter, ventas, total) {
  let filas = '';
  if (ventas.length === 0) {
    filas = '<tr><td colspan="2" style="text-align:center;padding:12px;color:var(--ink-light);font-size:12px;">Sin ventas</td></tr>';
  } else {
    for (let i = 0; i < ventas.length; i++) {
      const v = ventas[i];
      filas += '<tr>' +
        '<td style="padding:6px 8px;font-size:11px;white-space:nowrap;border-bottom:1px solid var(--border);">' + formatHora(v.fecha) + '</td>' +
        '<td style="padding:6px 8px;text-align:right;font-size:11px;font-weight:500;border-bottom:1px solid var(--border);white-space:nowrap;">' + formatCOP(v.total) + '</td>' +
      '</tr>';
    }
  }

  return '<div>' +
    '<div style="background:' + bgHeader + ';color:#fff;padding:8px 10px;border-radius:var(--radius-sm) var(--radius-sm) 0 0;font-size:11.5px;font-weight:500;">' + titulo + '</div>' +
    '<div style="border:1px solid var(--border);border-top:none;border-radius:0 0 var(--radius-sm) var(--radius-sm);overflow:hidden;">' +
      '<table style="width:100%;">' +
        '<thead><tr>' +
          '<th style="padding:5px 8px;font-size:9.5px;background:var(--cream-dark);text-transform:uppercase;letter-spacing:.04em;color:var(--ink-muted);">Hora</th>' +
          '<th style="padding:5px 8px;font-size:9.5px;background:var(--cream-dark);text-transform:uppercase;letter-spacing:.04em;color:var(--ink-muted);text-align:right;">Total</th>' +
        '</tr></thead>' +
        '<tbody>' + filas + '</tbody>' +
      '</table>' +
      '<div style="padding:8px 10px;display:flex;justify-content:space-between;font-weight:600;background:' + bgFooter + ';font-size:11.5px;">' +
        '<span style="color:' + colorFooter + ';">Subtotal</span>' +
        '<span style="color:' + colorFooter + ';">' + formatCOP(total) + '</span>' +
      '</div>' +
    '</div>' +
  '</div>';
}

async function actualizarVistaReporte() {
  const fechaVal = document.getElementById('rpt-fecha') ? document.getElementById('rpt-fecha').value : '';
  if (!fechaVal) return;

  const prev = document.getElementById('rpt-preview');
  if (!prev) return;
  prev.innerHTML = '<p style="color:var(--ink-muted);">Cargando reporte...</p>';

  const datos = await getDatosReporte(fechaVal + 'T12:00:00');
  const labelFecha = new Date(fechaVal + 'T12:00:00').toLocaleDateString('es-CO', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  });

  const totalVentas = datos.ventasHelados.length + datos.ventasDulceria.length;

  const statsHtml =
    '<div class="stat-row" style="margin-bottom:24px;">' +
      '<div class="stat-chip accent-teal"><div class="stat-chip-label">Total ventas</div><div class="stat-chip-value">' + totalVentas + '</div></div>' +
      '<div class="stat-chip accent-teal"><div class="stat-chip-label">🍦 Efectivo</div><div class="stat-chip-value" style="font-size:15px;">' + formatCOP(datos.totalHeladosEfectivo) + '</div></div>' +
      '<div class="stat-chip" style="background:var(--teal-light);"><div class="stat-chip-label">🍦 Transf.</div><div class="stat-chip-value" style="font-size:15px;">' + formatCOP(datos.totalHeladosTransferencia) + '</div></div>' +
      '<div class="stat-chip accent-terra"><div class="stat-chip-label">🍬 Efectivo</div><div class="stat-chip-value" style="font-size:15px;">' + formatCOP(datos.totalDulceriaEfectivo) + '</div></div>' +
      '<div class="stat-chip" style="background:var(--terracotta-light);"><div class="stat-chip-label">🍬 Transf.</div><div class="stat-chip-value" style="font-size:15px;">' + formatCOP(datos.totalDulceriaTransferencia) + '</div></div>' +
    '</div>';

  const fechaHtml = '<div style="font-family:var(--font-display);font-size:15px;color:var(--ink-muted);margin-bottom:20px;text-transform:capitalize;">' + labelFecha + '</div>';

  const colsHtml =
  '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;">' +
      buildColPreview('💵 Heladería Efectivo', 'var(--teal)', 'var(--teal-light)', 'var(--teal)', datos.heladosEfectivo, datos.totalHeladosEfectivo) +
      buildColPreview('📲 Heladería Transf.', '#2A7D6F', 'var(--teal-light)', 'var(--teal)', datos.heladosTransferencia, datos.totalHeladosTransferencia) +
      buildColPreview('💵 Dulcería Efectivo', 'var(--terracotta)', 'var(--terracotta-light)', '#7A3015', datos.dulceriaEfectivo, datos.totalDulceriaEfectivo) +
      buildColPreview('📲 Dulcería Transf.', '#A8461F', 'var(--terracotta-light)', '#7A3015', datos.dulceriaTransferencia, datos.totalDulceriaTransferencia) +
    '</div>';

  const granTotalHtml =
    '<div style="margin-top:20px;background:var(--ink);color:#fff;border-radius:var(--radius-md);padding:16px 20px;display:flex;justify-content:space-between;align-items:center;">' +
      '<div>' +
        '<div style="font-size:11px;letter-spacing:.06em;opacity:.6;text-transform:uppercase;">Gran Total del Día</div>' +
        '<div style="font-size:12px;opacity:.5;margin-top:2px;text-transform:capitalize;">' + labelFecha + '</div>' +
      '</div>' +
      '<div style="font-family:var(--font-display);font-size:26px;font-weight:700;">' + formatCOP(datos.totalGeneral) + '</div>' +
    '</div>';

  prev.innerHTML = statsHtml + fechaHtml + colsHtml + granTotalHtml;
}

function buildFilasPDF(ventas) {
  if (!ventas.length) {
    return '<tr><td colspan="3" style="text-align:center;color:#A89F94;padding:10px;">Sin ventas</td></tr>';
  }
  let out = '';
  for (let i = 0; i < ventas.length; i++) {
    const v = ventas[i];
    const detalle = v.items.map(it => it.nombre + ' x' + it.cantidad).join(', ');
    out += '<tr><td>' + formatHora(v.fecha) + '</td><td>' + detalle + '</td><td style="text-align:right;font-weight:500;">' + formatCOP(v.total) + '</td></tr>';
  }
  return out;
}

function buildColPDF(titulo, bg, bgSub, colorSub, ventas, total) {
  return '<div>' +
    '<div style="background:' + bg + ';color:#fff;padding:7px 9px;font-size:9pt;font-weight:bold;">' + titulo + '</div>' +
    '<table style="width:100%;border-collapse:collapse;font-size:8.5pt;">' +
      '<thead><tr>' +
        '<th style="padding:4px 7px;background:#F0EBE1;font-size:7.5pt;text-transform:uppercase;letter-spacing:.04em;color:#6B6257;text-align:left;">Hora</th>' +
        '<th style="padding:4px 7px;background:#F0EBE1;font-size:7.5pt;text-transform:uppercase;letter-spacing:.04em;color:#6B6257;text-align:left;">Detalle</th>' +
        '<th style="padding:4px 7px;background:#F0EBE1;font-size:7.5pt;text-transform:uppercase;letter-spacing:.04em;color:#6B6257;text-align:right;">Total</th>' +
      '</tr></thead>' +
      '<tbody>' + buildFilasPDF(ventas) + '</tbody>' +
    '</table>' +
    '<div style="display:flex;justify-content:space-between;padding:6px 8px;font-weight:700;font-size:9pt;background:' + bgSub + ';color:' + colorSub + ';">' +
      '<span>Subtotal</span><span>' + formatCOP(total) + '</span>' +
    '</div>' +
  '</div>';
}

async function descargarPDF() {
  const fechaVal = document.getElementById('rpt-fecha') ? document.getElementById('rpt-fecha').value : '';
  if (!fechaVal) return;

  const datos = await getDatosReporte(fechaVal + 'T12:00:00');
  const labelFecha = new Date(fechaVal + 'T12:00:00').toLocaleDateString('es-CO', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  });

  const col1 = buildColPDF('💵 Heladería Efectivo', '#1F6B5E', '#B2D9D3', '#1F6B5E', datos.heladosEfectivo, datos.totalHeladosEfectivo);
  const col2 = buildColPDF('📲 Heladería Transf.', '#2A7D6F', '#B2D9D3', '#1F6B5E', datos.heladosTransferencia, datos.totalHeladosTransferencia);
  const col3 = buildColPDF('💵 Dulcería Efectivo', '#C4552A', '#F0C5B2', '#7A3015', datos.dulceriaEfectivo, datos.totalDulceriaEfectivo);
  const col4 = buildColPDF('📲 Dulcería Transf.', '#A8461F', '#F0C5B2', '#7A3015', datos.dulceriaTransferencia, datos.totalDulceriaTransferencia);

  const html = '<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"/>' +
    '<title>Reporte ' + fechaVal + '</title>' +
    '<style>' +
      'body{font-family:Arial,sans-serif;font-size:10pt;color:#1A1612;padding:20px;}' +
      '.header{display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:16px;padding-bottom:12px;border-bottom:2px solid #1A1612;}' +
      '.stats{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin-bottom:16px;}' +
      '.sbox{background:#F0EBE1;border-radius:5px;padding:8px 10px;}' +
      '.sbox-label{font-size:7pt;text-transform:uppercase;letter-spacing:.05em;color:#6B6257;}' +
      '.sbox-val{font-size:12pt;font-weight:700;margin-top:2px;}' +
      '.cols{display:grid;grid-template-columns:1fr 1fr 1fr 1fr;gap:10px;margin-bottom:14px;}' +
      '.gran{display:flex;justify-content:space-between;align-items:center;background:#1A1612;color:#fff;border-radius:6px;padding:12px 16px;}' +
      '.footer{margin-top:16px;padding-top:10px;border-top:1px solid #E8E2DA;font-size:8pt;color:#A89F94;display:flex;justify-content:space-between;}' +
      '@media print{@page{margin:1cm;size:landscape;}}' +
    '</style></head><body>' +
    '<div class="header">' +
      '<div><b style="font-size:18pt;">Dulcynea</b><br><span style="color:#888;font-size:9pt;">Reporte de ventas diario</span></div>' +
      '<div style="text-align:right;color:#6B6257;font-size:9.5pt;text-transform:capitalize;">' + labelFecha + '</div>' +
    '</div>' +
    '<div class="stats">' +
      '<div class="sbox"><div class="sbox-label">Total ventas</div><div class="sbox-val">' + (datos.ventasHelados.length + datos.ventasDulceria.length) + '</div></div>' +
      '<div class="sbox"><div class="sbox-label">🍦 Efectivo</div><div class="sbox-val" style="font-size:10pt;">' + formatCOP(datos.totalHeladosEfectivo) + '</div></div>' +
      '<div class="sbox"><div class="sbox-label">🍦 Transferencia</div><div class="sbox-val" style="font-size:10pt;">' + formatCOP(datos.totalHeladosTransferencia) + '</div></div>' +
      '<div class="sbox"><div class="sbox-label">🍬 Efectivo</div><div class="sbox-val" style="font-size:10pt;">' + formatCOP(datos.totalDulceriaEfectivo) + '</div></div>' +
      '<div class="sbox"><div class="sbox-label">🍬 Transferencia</div><div class="sbox-val" style="font-size:10pt;">' + formatCOP(datos.totalDulceriaTransferencia) + '</div></div>' +
    '</div>' +
    '<div class="cols">' + col1 + col2 + col3 + col4 + '</div>' +
    '<div class="gran">' +
      '<div><div style="font-size:8.5pt;opacity:.6;text-transform:uppercase;letter-spacing:.06em;">Gran Total del Día</div>' +
      '<div style="font-size:8.5pt;opacity:.45;margin-top:2px;text-transform:capitalize;">' + labelFecha + '</div></div>' +
      '<div style="font-size:18pt;font-weight:700;">' + formatCOP(datos.totalGeneral) + '</div>' +
    '</div>' +
    '<div class="footer"><span>Dulcynea — Sistema de Gestión</span><span>Generado: ' + new Date().toLocaleString('es-CO') + '</span></div>' +
    '</body></html>';

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'reporte-' + fechaVal + '.html';
  a.click();
  URL.revokeObjectURL(url);
  toast('Reporte descargado — ábrelo en el navegador e imprime como PDF');
}

async function imprimirReporte() {
  const fechaVal = document.getElementById('rpt-fecha') ? document.getElementById('rpt-fecha').value : '';
  if (!fechaVal) return;

  const datos = await getDatosReporte(fechaVal + 'T12:00:00');
  const labelFecha = new Date(fechaVal + 'T12:00:00').toLocaleDateString('es-CO', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  });

  const col1 = buildColPDF('💵 Heladería Efectivo', '#1F6B5E', '#B2D9D3', '#1F6B5E', datos.heladosEfectivo, datos.totalHeladosEfectivo);
  const col2 = buildColPDF('📲 Heladería Transf.', '#2A7D6F', '#B2D9D3', '#1F6B5E', datos.heladosTransferencia, datos.totalHeladosTransferencia);
  const col3 = buildColPDF('💵 Dulcería Efectivo', '#C4552A', '#F0C5B2', '#7A3015', datos.dulceriaEfectivo, datos.totalDulceriaEfectivo);
  const col4 = buildColPDF('📲 Dulcería Transf.', '#A8461F', '#F0C5B2', '#7A3015', datos.dulceriaTransferencia, datos.totalDulceriaTransferencia);

  const win = window.open('', '_blank', 'width=1100,height=750');
  win.document.write(
    '<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Reporte ' + fechaVal + '</title>' +
    '<style>' +
      'body{font-family:Arial,sans-serif;font-size:9.5pt;padding:18px;color:#1A1612;}' +
      '.header{display:flex;justify-content:space-between;margin-bottom:14px;padding-bottom:10px;border-bottom:2px solid #1A1612;}' +
      '.stats{display:grid;grid-template-columns:repeat(5,1fr);gap:6px;margin-bottom:14px;}' +
      '.sbox{background:#f0ebe1;border-radius:4px;padding:7px 9px;}' +
      '.cols{display:grid;grid-template-columns:1fr 1fr 1fr 1fr;gap:10px;margin-bottom:14px;}' +
      '.gran{display:flex;justify-content:space-between;background:#1A1612;color:#fff;padding:10px 14px;border-radius:6px;}' +
      '@media print{@page{margin:1cm;size:landscape;}}' +
    '</style></head><body>' +
    '<div class="header"><div><b style="font-size:15pt;">Don Dulce</b><br><span style="color:#888;font-size:8.5pt;">Reporte diario</span></div>' +
    '<div style="text-align:right;color:#6b6257;font-size:9pt;text-transform:capitalize;">' + labelFecha + '</div></div>' +
    '<div class="stats">' +
      '<div class="sbox"><div style="font-size:7pt;text-transform:uppercase;color:#6b6257;">Total ventas</div><b style="font-size:13pt;">' + (datos.ventasHelados.length + datos.ventasDulceria.length) + '</b></div>' +
      '<div class="sbox"><div style="font-size:7pt;text-transform:uppercase;color:#6b6257;">🍦 Efectivo</div><b>' + formatCOP(datos.totalHeladosEfectivo) + '</b></div>' +
      '<div class="sbox"><div style="font-size:7pt;text-transform:uppercase;color:#6b6257;">🍦 Transf.</div><b>' + formatCOP(datos.totalHeladosTransferencia) + '</b></div>' +
      '<div class="sbox"><div style="font-size:7pt;text-transform:uppercase;color:#6b6257;">🍬 Efectivo</div><b>' + formatCOP(datos.totalDulceriaEfectivo) + '</b></div>' +
      '<div class="sbox"><div style="font-size:7pt;text-transform:uppercase;color:#6b6257;">🍬 Transf.</div><b>' + formatCOP(datos.totalDulceriaTransferencia) + '</b></div>' +
    '</div>' +
    '<div class="cols">' + col1 + col2 + col3 + col4 + '</div>' +
    '<div class="gran"><b>Gran Total del Día</b><b style="font-size:16pt;">' + formatCOP(datos.totalGeneral) + '</b></div>' +
    '<script>window.onload=function(){window.print();}' + '<\/script>' +
    '</body></html>'
  );
  win.document.close();
}
