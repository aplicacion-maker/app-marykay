/**
 * APP MARYKAY — PASO 1 (versión 2): Crear la estructura de hojas y columnas.
 *
 * Cambios de la versión 2:
 *  - Se quita la hoja Vendedores.
 *  - La clave de la app (PIN único) va en Config: Clave_App.
 *  - En Facturas, ID_Vendedor pasa a llamarse Vendedor (guarda el correo de quien factura).
 *  - Nueva hoja Accesos: registra quién desbloqueó la app cada día.
 *
 * Se puede ejecutar varias veces: NO borra datos de las hojas que se usan.
 */

const ESTRUCTURA = [
  {
    hoja: 'Productos', color: '#F8BBD0',
    columnas: ['ID_Producto', 'Codigo', 'Nombre', 'Categoria', 'Precio_Venta', 'Costo',
               'Stock_Actual', 'Stock_Minimo', 'Activo', 'Fecha_Actualizacion'],
    texto: ['ID_Producto', 'Codigo', 'Nombre', 'Categoria'],
    moneda: ['Precio_Venta', 'Costo'],
    enteros: ['Stock_Actual', 'Stock_Minimo'],
    fechaHora: ['Fecha_Actualizacion'],
    listas: { Activo: ['TRUE', 'FALSE'] }
  },
  {
    hoja: 'Clientes', color: '#E1BEE7',
    columnas: ['ID_Cliente', 'Nombre', 'Documento', 'Telefono_WhatsApp', 'Correo',
               'Direccion', 'Activo', 'Fecha_Registro'],
    texto: ['ID_Cliente', 'Nombre', 'Documento', 'Telefono_WhatsApp', 'Correo', 'Direccion'],
    fechaHora: ['Fecha_Registro'],
    listas: { Activo: ['TRUE', 'FALSE'] }
  },
  {
    hoja: 'Facturas', color: '#BBDEFB',
    columnas: ['ID_Factura', 'Numero_Factura', 'Fecha_Emision', 'ID_Cliente', 'Vendedor',
               'Dias_Credito', 'Fecha_Vencimiento', 'Total', 'Estado', 'Estado_Pago',
               'Fecha_Pago', 'Stock_Descontado', 'URL_Factura_PDF', 'Link_WhatsApp',
               'Recordatorio_Enviado', 'Fecha_Recordatorio', 'Notas'],
    texto: ['ID_Factura', 'Numero_Factura', 'ID_Cliente', 'Vendedor',
            'URL_Factura_PDF', 'Link_WhatsApp', 'Notas'],
    moneda: ['Total'],
    enteros: ['Dias_Credito'],
    fechas: ['Fecha_Emision', 'Fecha_Vencimiento', 'Fecha_Pago'],
    fechaHora: ['Fecha_Recordatorio'],
    listas: {
      Estado: ['Borrador', 'Confirmada', 'Anulada'],
      Estado_Pago: ['Pendiente', 'Pagada'],
      Stock_Descontado: ['TRUE', 'FALSE'],
      Recordatorio_Enviado: ['TRUE', 'FALSE']
    }
  },
  {
    hoja: 'Detalle_Factura', color: '#B2EBF2',
    columnas: ['ID_Detalle', 'ID_Factura', 'ID_Producto', 'Cantidad',
               'Precio_Unitario', 'Subtotal', 'Fecha_Registro'],
    texto: ['ID_Detalle', 'ID_Factura', 'ID_Producto'],
    moneda: ['Precio_Unitario', 'Subtotal'],
    enteros: ['Cantidad'],
    fechaHora: ['Fecha_Registro']
  },
  {
    hoja: 'Movimientos_Inventario', color: '#C8E6C9',
    columnas: ['ID_Movimiento', 'Fecha', 'ID_Producto', 'Tipo', 'Cantidad',
               'Stock_Resultante', 'ID_Factura', 'Usuario', 'Nota'],
    texto: ['ID_Movimiento', 'ID_Producto', 'ID_Factura', 'Usuario', 'Nota'],
    enteros: ['Cantidad', 'Stock_Resultante'],
    fechaHora: ['Fecha'],
    listas: { Tipo: ['Entrada', 'Salida_Venta', 'Ajuste', 'Devolucion'] }
  },
  {
    hoja: 'Accesos', color: '#CFD8DC',
    columnas: ['ID_Acceso', 'Correo', 'Fecha_Hora', 'Clave_Ingresada'],
    texto: ['ID_Acceso', 'Correo', 'Clave_Ingresada'],
    fechaHora: ['Fecha_Hora']
  },
  {
    hoja: 'Config', color: '#FFE0B2',
    columnas: ['Clave', 'Valor', 'Descripcion'],
    texto: ['Clave', 'Descripcion']
  }
];

const HOJAS_ELIMINADAS = ['Vendedores'];

const CONFIG_INICIAL = [
  ['Nombre_Negocio', 'Mi Negocio Mary Kay', 'Nombre que sale en la factura y en los avisos'],
  ['Telefono_Negocio', '', 'Teléfono del negocio (ej: 573001234567)'],
  ['Correo_Negocio', '', 'Correo que firma los avisos de cobro'],
  ['Moneda', 'COP', 'Moneda de los precios'],
  ['Prefijo_Factura', 'FAC-', 'Texto antes del número de factura'],
  ['Ultimo_Numero_Factura', 0, 'Último consecutivo usado (lo actualiza el sistema)'],
  ['Dias_Credito_Default', 15, 'Días de plazo para pagar si no se indica otro'],
  ['Dias_Aviso', 3, 'Cuántos días antes del vencimiento se avisa al cliente'],
  ['Carpeta_Facturas_ID', '', 'ID de la carpeta de Drive donde se guardan los PDF (Paso 3)'],
  ['Plantilla_Factura_ID', '', 'ID del documento plantilla de factura (Paso 3)'],
  ['Clave_App', '', 'Clave de acceso (personal): la app la pide una vez al día. Solo números, de 4 a 6.'],
  ['Clave_Productos', '', 'Clave de Productos: la pide la app para crear o editar productos y existencias.'],
  ['Direccion_Negocio', '', 'Dirección del almacén (sale en la factura)'],
  ['Logo_URL', '', 'Logo (URL de la imagen) que sale en la factura (Paso 3)'],
  ['Redes_Sociales', '', 'Redes sociales (ej: Instagram @minegocio · Facebook /minegocio)']
];

const CLAVES_SECRETAS = ['Clave_App', 'Clave_Productos'];

/** EJECUTA ESTA: crea o actualiza toda la estructura. */
function crearEstructura() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ss.setSpreadsheetTimeZone('America/Bogota');
  ss.setSpreadsheetLocale('es_CO');

  migrar_(ss);
  ESTRUCTURA.forEach(function (def) { prepararHoja_(ss, def); });
  cargarConfigInicial_(ss);
  borrarHojasVaciasSobrantes_(ss);
  ss.setActiveSheet(ss.getSheetByName('Config'));

  mostrar_('Estructura creada.\n\nAhora ejecuta la función verificarEstructura.');
}

/** EJECUTA ESTA DESPUÉS: revisa que todo esté bien. */
function verificarEstructura() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const informe = [];
  let todoBien = true;

  ESTRUCTURA.forEach(function (def) {
    const sh = ss.getSheetByName(def.hoja);
    if (!sh) {
      todoBien = false;
      informe.push('❌ Falta la hoja ' + def.hoja);
      return;
    }
    const cab = sh.getRange(1, 1, 1, def.columnas.length).getValues()[0];
    const malas = def.columnas.filter(function (c, i) { return cab[i] !== c; });
    if (malas.length) {
      todoBien = false;
      informe.push('❌ ' + def.hoja + ': revisar columnas ' + malas.join(', '));
    } else {
      informe.push('✅ ' + def.hoja + ' (' + def.columnas.length + ' columnas)');
    }
  });

  HOJAS_ELIMINADAS.forEach(function (nombre) {
    if (ss.getSheetByName(nombre)) {
      todoBien = false;
      informe.push('❌ La hoja ' + nombre + ' todavía existe (ejecuta crearEstructura)');
    }
  });

  CLAVES_SECRETAS.forEach(function (nombre) {
    const clave = leerConfig_(ss, nombre);
    if (clave === null) {
      todoBien = false;
      informe.push('❌ Falta la fila ' + nombre + ' en Config');
    } else if (String(clave).trim() === '') {
      informe.push('⚠️ ' + nombre + ' está vacía: escríbela en Config (columna Valor)');
    } else {
      informe.push('✅ ' + nombre + ' configurada');
    }
  });

  mostrar_((todoBien ? 'TODO CORRECTO\n\n' : 'HAY ERRORES\n\n') + informe.join('\n'));
}

/** OPCIONAL: agrega unos pocos datos de prueba (solo si las hojas están vacías). */
function cargarDatosPrueba() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ahora = new Date();

  agregarSiVacia_(ss.getSheetByName('Productos'), [
    ['PRD-0001', '10001', 'Crema hidratante TimeWise', 'Cuidado facial', 85000, 50000, 20, 5, true, ahora],
    ['PRD-0002', '10002', 'Labial Supreme Rojo', 'Maquillaje', 45000, 25000, 30, 5, true, ahora],
    ['PRD-0003', '10003', 'Base Luminous 2', 'Maquillaje', 70000, 40000, 15, 3, true, ahora]
  ]);
  agregarSiVacia_(ss.getSheetByName('Clientes'), [
    ['CLI-0001', 'Cliente de Prueba', '1234567890', '573001234567', 'cliente@ejemplo.com', 'Calle 1 # 2-3', true, ahora]
  ]);

  mostrar_('Datos de prueba cargados (solo en hojas que estaban vacías).');
}

/* ---------------- Funciones internas (no hace falta ejecutarlas) ---------------- */

function migrar_(ss) {
  // 1) Quitar hojas que ya no se usan.
  HOJAS_ELIMINADAS.forEach(function (nombre) {
    const sh = ss.getSheetByName(nombre);
    if (sh && ss.getSheets().length > 1) ss.deleteSheet(sh);
  });
  // 2) Facturas: la columna ID_Vendedor pasa a llamarse Vendedor.
  const fac = ss.getSheetByName('Facturas');
  if (fac && fac.getMaxColumns() >= 5 && fac.getRange(1, 5).getValue() === 'ID_Vendedor') {
    fac.getRange(1, 5).setValue('Vendedor');
  }
}

function prepararHoja_(ss, def) {
  let sh = ss.getSheetByName(def.hoja);
  if (!sh) sh = ss.insertSheet(def.hoja);
  const n = def.columnas.length;

  if (sh.getMaxColumns() < n) {
    sh.insertColumnsAfter(sh.getMaxColumns(), n - sh.getMaxColumns());
  }

  // Encabezados: escribir los que falten; detenerse si alguno es distinto.
  const actual = sh.getRange(1, 1, 1, n).getValues()[0];
  const compatible = actual.every(function (v, i) { return v === '' || v === def.columnas[i]; });
  if (compatible) {
    sh.getRange(1, 1, 1, n).setValues([def.columnas]);
  } else {
    throw new Error('La hoja "' + def.hoja + '" ya tiene encabezados distintos. ' +
                    'Revísala (o bórrala si está vacía) y vuelve a ejecutar.');
  }

  if (sh.getMaxColumns() > n && sh.getLastColumn() <= n) {
    sh.deleteColumns(n + 1, sh.getMaxColumns() - n);
  }

  const cab = sh.getRange(1, 1, 1, n);
  cab.setFontWeight('bold').setBackground(def.color).setHorizontalAlignment('center');
  sh.setFrozenRows(1);

  const filas = Math.max(sh.getMaxRows() - 1, 1);
  const col = function (nombre) { return def.columnas.indexOf(nombre) + 1; };
  const aplicar = function (lista, formato) {
    (lista || []).forEach(function (c) {
      sh.getRange(2, col(c), filas, 1).setNumberFormat(formato);
    });
  };
  aplicar(def.texto, '@');
  aplicar(def.moneda, '"$"#,##0');
  aplicar(def.enteros, '0');
  aplicar(def.fechas, 'dd/mm/yyyy');
  aplicar(def.fechaHora, 'dd/mm/yyyy hh:mm');

  Object.keys(def.listas || {}).forEach(function (c) {
    const regla = SpreadsheetApp.newDataValidation()
      .requireValueInList(def.listas[c], true)
      .setAllowInvalid(true)
      .build();
    sh.getRange(2, col(c), filas, 1).setDataValidation(regla);
  });

  const yaProtegido = sh.getProtections(SpreadsheetApp.ProtectionType.RANGE)
    .some(function (p) { return p.getDescription() === 'Encabezados'; });
  if (!yaProtegido) cab.protect().setDescription('Encabezados').setWarningOnly(true);

  sh.autoResizeColumns(1, n);
}

function cargarConfigInicial_(ss) {
  const sh = ss.getSheetByName('Config');
  const ultima = sh.getLastRow();
  const existentes = ultima > 1
    ? sh.getRange(2, 1, ultima - 1, 1).getValues().map(function (r) { return r[0]; })
    : [];

  // Agregar solo las claves que falten (no toca los valores que ya escribiste).
  const faltan = CONFIG_INICIAL.filter(function (f) { return existentes.indexOf(f[0]) === -1; });
  if (faltan.length) {
    sh.getRange(ultima + 1, 1, faltan.length, 3).setValues(faltan);
  }

  // La clave se guarda como texto para conservar ceros a la izquierda (ej: 0123).
  const claves = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues();
  claves.forEach(function (r, i) {
    if (CLAVES_SECRETAS.indexOf(r[0]) !== -1) sh.getRange(i + 2, 2).setNumberFormat('@');
  });

  sh.autoResizeColumns(1, 3);
}

function leerConfig_(ss, clave) {
  const sh = ss.getSheetByName('Config');
  if (!sh || sh.getLastRow() < 2) return null;
  const datos = sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues();
  for (let i = 0; i < datos.length; i++) {
    if (datos[i][0] === clave) return datos[i][1];
  }
  return null;
}

function borrarHojasVaciasSobrantes_(ss) {
  const nombres = ESTRUCTURA.map(function (d) { return d.hoja; });
  ss.getSheets().forEach(function (sh) {
    if (nombres.indexOf(sh.getName()) === -1 && sh.getLastRow() === 0 && ss.getSheets().length > 1) {
      ss.deleteSheet(sh);
    }
  });
}

function agregarSiVacia_(sh, filas) {
  if (!sh || sh.getLastRow() > 1 || !filas.length) return;
  sh.getRange(2, 1, filas.length, filas[0].length).setValues(filas);
}

function mostrar_(mensaje) {
  console.log(mensaje);
  try { SpreadsheetApp.getUi().alert(mensaje); } catch (e) { }
}
