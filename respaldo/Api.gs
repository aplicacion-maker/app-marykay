/**
 * APP MARYKAY — PASO 2 (nuevo): el "cerebro" de la app web.
 *
 * Recibe las peticiones de la página web (GitHub Pages), revisa la clave,
 * lee y escribe en las hojas, y responde en formato JSON.
 *
 * Flujo de venta (igual que "Facturas a Caja"):
 *   Vendedor arma el pedido  ->  "Enviar a caja"  (Estado = Borrador, NO descuenta stock)
 *   Caja revisa y confirma   ->  Estado = Confirmada, descuenta stock y registra movimientos
 *   Caja puede anular        ->  Estado = Anulada (si ya estaba confirmada, devuelve el stock)
 *
 * Claves (hoja Config):
 *   Clave_App       -> vendedores (factura, mis pedidos, historial propio, ver productos)
 *   Clave_Productos -> administrador / caja (confirmar, anular, cobrar, editar productos y stock)
 *
 * Antes de publicar: ejecuta una vez la función configurarApi.
 * Para probar sin la página: ejecuta la función probarApi.
 */

const TZ = 'America/Bogota';
const MAX_FALLOS = 10;          // intentos de clave fallidos antes de bloquear
const MIN_BLOQUEO = 10;         // minutos de bloqueo

/* =========================== ENTRADA WEB =========================== */

function doGet(e) {
  // Por seguridad, por GET solo se responde "ping". Todo lo demás va por POST.
  const accion = e && e.parameter ? e.parameter.action : '';
  if (accion === 'ping') return responder_({ ok: true, hora: ahoraTxt_() });
  return responder_({ ok: false, error: 'Usa la página de la app para entrar.' });
}

function doPost(e) {
  let datos = {};
  try {
    datos = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return responder_({ ok: false, error: 'Solicitud inválida' });
  }
  return responder_(enrutar_(datos.action, datos));
}

function responder_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function enrutar_(accion, d) {
  try {
    switch (accion) {
      case 'ping':           return { ok: true, hora: ahoraTxt_() };
      case 'login':          return login_(d);
      case 'loginAdmin':     return loginAdmin_(d);
      case 'productos':      return { ok: true, productos: listarProductos_(validar_(d.token)) };
      case 'clientes':       validar_(d.token); return { ok: true, clientes: listarClientes_() };
      case 'crearCliente':   validar_(d.token); return crearCliente_(d.cliente || {});
      case 'crearPedido':    return crearPedido_(validar_(d.token), d);
      case 'misPedidos':     return { ok: true, pedidos: misPedidos_(validar_(d.token), d) };
      case 'detalle':        validar_(d.token); return detalleFactura_(d.id);
      case 'historial':      return { ok: true, facturas: historial_(validar_(d.token), d) };
      case 'caja':           validar_(d.token, 'admin'); return { ok: true, pedidos: pedidosCaja_() };
      case 'confirmar':      return confirmarPedido_(validar_(d.token, 'admin'), d.id);
      case 'anular':         return anularPedido_(validar_(d.token, 'admin'), d.id, d.motivo);
      case 'marcarPagada':   validar_(d.token, 'admin'); return marcarPagada_(d.id);
      case 'guardarProducto':return guardarProducto_(validar_(d.token, 'admin'), d.producto || {});
      case 'ajustarStock':   return ajustarStock_(validar_(d.token, 'admin'), d);
      default:               return { ok: false, error: 'Acción desconocida' };
    }
  } catch (err) {
    const msg = String(err && err.message || err);
    if (msg.indexOf('SESION') === 0) return { ok: false, sesion: true, error: 'Tu sesión terminó. Escribe la clave otra vez.' };
    return { ok: false, error: msg };
  }
}

/* =========================== CONFIGURACIÓN =========================== */

/** EJECUTA ESTA UNA VEZ antes de publicar (Implementar). */
function configurarApi() {
  const props = PropertiesService.getScriptProperties();
  props.setProperty('SHEET_ID', SpreadsheetApp.getActiveSpreadsheet().getId());
  if (!props.getProperty('SECRETO')) {
    props.setProperty('SECRETO', Utilities.getUuid() + Utilities.getUuid());
  }
  const cfg = config_();
  const faltan = ['Clave_App', 'Clave_Productos'].filter(function (k) { return !String(cfg[k] || '').trim(); });
  const msg = 'API configurada.\n\n' +
    (faltan.length ? '⚠️ Falta escribir en Config: ' + faltan.join(', ') : '✅ Claves encontradas en Config.') +
    '\n\nAhora ejecuta probarApi.';
  console.log(msg);
  try { SpreadsheetApp.getUi().alert(msg); } catch (e) { }
}

/** EJECUTA ESTA para probar sin la página web (no crea ventas). */
function probarApi() {
  const cfg = config_();
  const r = [];
  r.push('Ping: ' + JSON.stringify(enrutar_('ping', {}).ok));
  const malo = enrutar_('login', { clave: '___incorrecta___', vendedor: 'Prueba' });
  r.push('Clave incorrecta rechazada: ' + (malo.ok === false ? 'SÍ ✅' : 'NO ❌'));
  CacheService.getScriptCache().remove('fallos');
  const bien = enrutar_('login', { clave: String(cfg.Clave_App || ''), vendedor: 'Prueba' });
  r.push('Clave correcta aceptada: ' + (bien.ok ? 'SÍ ✅' : 'NO ❌ ' + (bien.error || '')));
  if (bien.ok) {
    const p = enrutar_('productos', { token: bien.token });
    r.push('Productos activos leídos: ' + (p.ok ? p.productos.length : '❌ ' + p.error));
    const c = enrutar_('clientes', { token: bien.token });
    r.push('Clientes activos leídos: ' + (c.ok ? c.clientes.length : '❌ ' + c.error));
    const caja = enrutar_('caja', { token: bien.token });
    r.push('Vendedor NO puede entrar a Caja: ' + (caja.ok ? 'NO ❌' : 'SÍ ✅'));
  }
  const admin = enrutar_('loginAdmin', { clave: String(cfg.Clave_Productos || '') });
  r.push('Clave de administrador aceptada: ' + (admin.ok ? 'SÍ ✅' : 'NO ❌ ' + (admin.error || '')));
  const msg = r.join('\n');
  console.log(msg);
  try { SpreadsheetApp.getUi().alert(msg); } catch (e) { }
}

function ss_() {
  const id = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
  return id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
}

function config_() {
  const datos = ss_().getSheetByName('Config').getDataRange().getValues();
  const cfg = {};
  for (let i = 1; i < datos.length; i++) cfg[String(datos[i][0]).trim()] = datos[i][1];
  return cfg;
}

/* =========================== SESIÓN Y CLAVES =========================== */

function login_(d) {
  controlarIntentos_();
  const cfg = config_();
  const clave = String(cfg.Clave_App || '').trim();
  if (!clave || String(d.clave || '').trim() !== clave) {
    registrarFallo_();
    return { ok: false, error: 'Clave incorrecta' };
  }
  const vendedor = String(d.vendedor || '').trim().slice(0, 60);
  if (!vendedor) return { ok: false, error: 'Escribe tu nombre' };

  // Registro de acceso (una fila por ingreso).
  const acc = ss_().getSheetByName('Accesos');
  if (acc) acc.appendRow([Utilities.getUuid().slice(0, 8), vendedor, new Date(), '']);

  return {
    ok: true,
    rol: 'vendedor',
    vendedor: vendedor,
    token: crearToken_('vendedor', vendedor, clave),
    negocio: datosNegocio_(cfg)
  };
}

function loginAdmin_(d) {
  controlarIntentos_();
  const cfg = config_();
  const clave = String(cfg.Clave_Productos || '').trim();
  if (!clave || String(d.clave || '').trim() !== clave) {
    registrarFallo_();
    return { ok: false, error: 'Clave de administrador incorrecta' };
  }
  return { ok: true, rol: 'admin', token: crearToken_('admin', 'Caja', clave), negocio: datosNegocio_(cfg) };
}

function datosNegocio_(cfg) {
  const lista = String(cfg.Vendedores || '').split(',').map(function (s) { return s.trim(); }).filter(String);
  return {
    nombre: cfg.Nombre_Negocio || '',
    telefono: String(cfg.Telefono_Negocio || ''),
    correo: cfg.Correo_Negocio || '',
    direccion: cfg.Direccion_Negocio || '',
    redes: cfg.Redes_Sociales || '',
    logo: cfg.Logo_URL || '',
    moneda: cfg.Moneda || 'COP',
    diasCredito: Number(cfg.Dias_Credito_Default) || 15,
    vendedores: lista
  };
}

// El token vale solo HOY y deja de servir si cambias la clave en Config.
function crearToken_(rol, nombre, claveActual) {
  const base = [rol, hoyTxt_(), encodeURIComponent(nombre)].join('|');
  return base + '|' + firmar_(base + '|' + claveActual);
}

function validar_(token, rolRequerido) {
  const p = String(token || '').split('|');
  if (p.length !== 4) throw new Error('SESION');
  const cfg = config_();
  const clave = String((p[0] === 'admin' ? cfg.Clave_Productos : cfg.Clave_App) || '').trim();
  const base = p.slice(0, 3).join('|');
  if (firmar_(base + '|' + clave) !== p[3]) throw new Error('SESION');
  if (p[1] !== hoyTxt_()) throw new Error('SESION');
  if (rolRequerido === 'admin' && p[0] !== 'admin') throw new Error('Esta opción necesita la clave de administrador.');
  return { rol: p[0], nombre: decodeURIComponent(p[2]) };
}

function firmar_(texto) {
  const secreto = PropertiesService.getScriptProperties().getProperty('SECRETO') || 'sin-configurar';
  const bytes = Utilities.computeHmacSha256Signature(texto, secreto);
  return Utilities.base64EncodeWebSafe(bytes).replace(/=+$/, '');
}

function controlarIntentos_() {
  const n = Number(CacheService.getScriptCache().get('fallos') || 0);
  if (n >= MAX_FALLOS) throw new Error('Demasiados intentos fallidos. Espera ' + MIN_BLOQUEO + ' minutos.');
}

function registrarFallo_() {
  const cache = CacheService.getScriptCache();
  const n = Number(cache.get('fallos') || 0) + 1;
  cache.put('fallos', String(n), MIN_BLOQUEO * 60);
}

/* =========================== LECTURA DE TABLAS =========================== */

// Lee una hoja completa en una sola llamada (rápido aunque haya 10.000 filas).
function tabla_(nombre) {
  const sh = ss_().getSheetByName(nombre);
  const valores = sh.getDataRange().getValues();
  const cab = valores.shift();
  const idx = {};
  cab.forEach(function (c, i) { idx[c] = i; });
  return { sh: sh, cab: cab, idx: idx, filas: valores };
}

function fila_(t, obj) {
  return t.cab.map(function (c) { return obj.hasOwnProperty(c) ? obj[c] : ''; });
}

function agregarFilas_(t, filas) {
  if (!filas.length) return;
  t.sh.getRange(t.sh.getLastRow() + 1, 1, filas.length, t.cab.length).setValues(filas);
}

function esSi_(v) { return v === true || String(v).toUpperCase() === 'TRUE'; }
function num_(v) { const n = Number(v); return isNaN(n) ? 0 : n; }
function hoyTxt_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }
function ahoraTxt_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'); }
function fechaTxt_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, TZ, 'yyyy-MM-dd');
  return String(v || '');
}
function idNuevo_(prefijo) { return prefijo + Utilities.getUuid().replace(/-/g, '').slice(0, 8).toUpperCase(); }

/* =========================== PRODUCTOS Y CLIENTES =========================== */

function listarProductos_(ses) {
  const t = tabla_('Productos');
  const i = t.idx;
  const verTodos = ses.rol === 'admin';
  const res = [];
  t.filas.forEach(function (f) {
    if (!f[i.ID_Producto]) return;
    const activo = esSi_(f[i.Activo]);
    if (!activo && !verTodos) return;
    res.push({
      id: String(f[i.ID_Producto]),
      codigo: String(f[i.Codigo]),
      nombre: String(f[i.Nombre]),
      categoria: String(f[i.Categoria] || ''),
      precio: num_(f[i.Precio_Venta]),
      costo: verTodos ? num_(f[i.Costo]) : undefined,
      stock: num_(f[i.Stock_Actual]),
      minimo: num_(f[i.Stock_Minimo]),
      activo: activo
    });
  });
  return res;
}

function listarClientes_() {
  const t = tabla_('Clientes');
  const i = t.idx;
  return t.filas.filter(function (f) { return f[i.ID_Cliente] && esSi_(f[i.Activo]); }).map(function (f) {
    return {
      id: String(f[i.ID_Cliente]),
      nombre: String(f[i.Nombre]),
      documento: String(f[i.Documento] || ''),
      telefono: String(f[i.Telefono_WhatsApp] || ''),
      correo: String(f[i.Correo] || ''),
      direccion: String(f[i.Direccion] || '')
    };
  });
}

function crearCliente_(c) {
  const nombre = String(c.nombre || '').trim();
  let tel = String(c.telefono || '').replace(/\D/g, '');
  if (!nombre) return { ok: false, error: 'Escribe el nombre del cliente' };
  if (tel.length === 10) tel = '57' + tel;                 // celular colombiano sin indicativo
  if (tel.length < 10) return { ok: false, error: 'Escribe un celular válido (ej: 3001234567)' };
  const t = tabla_('Clientes');
  const id = idNuevo_('CLI-');
  agregarFilas_(t, [fila_(t, {
    ID_Cliente: id, Nombre: nombre, Documento: String(c.documento || ''),
    Telefono_WhatsApp: tel, Correo: String(c.correo || ''), Direccion: String(c.direccion || ''),
    Activo: true, Fecha_Registro: new Date()
  })]);
  return { ok: true, cliente: { id: id, nombre: nombre, telefono: tel } };
}

/* =========================== PEDIDOS (VENDEDOR) =========================== */

function crearPedido_(ses, d) {
  const items = (d.items || []).map(function (x) {
    return { id: String(x.id || ''), cantidad: Math.floor(num_(x.cantidad)) };
  }).filter(function (x) { return x.id && x.cantidad > 0; });
  if (!items.length) return { ok: false, error: 'Agrega al menos un producto' };
  if (!d.idCliente) return { ok: false, error: 'Elige el cliente' };

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const prod = tabla_('Productos');
    const pi = prod.idx;
    const porId = {};
    prod.filas.forEach(function (f) { porId[String(f[pi.ID_Producto])] = f; });

    // Sumar cantidades repetidas y validar stock (todavía NO se descuenta).
    const total = {};
    items.forEach(function (x) { total[x.id] = (total[x.id] || 0) + x.cantidad; });
    const lineas = [];
    let suma = 0;
    Object.keys(total).forEach(function (id) {
      const f = porId[id];
      if (!f || !esSi_(f[pi.Activo])) throw new Error('Producto no disponible: ' + id);
      const stock = num_(f[pi.Stock_Actual]);
      if (total[id] > stock) throw new Error('Solo hay ' + stock + ' unidades de ' + f[pi.Nombre]);
      const precio = num_(f[pi.Precio_Venta]);
      lineas.push({ id: id, nombre: String(f[pi.Nombre]), cantidad: total[id], precio: precio, subtotal: precio * total[id] });
      suma += precio * total[id];
    });

    const cfg = config_();
    const numero = siguienteNumero_(cfg);
    const idFactura = idNuevo_('F-');
    const hoy = new Date();
    const dias = Math.max(0, Math.floor(num_(d.diasCredito) || num_(cfg.Dias_Credito_Default) || 15));
    const vence = new Date(hoy.getTime() + dias * 86400000);

    const fac = tabla_('Facturas');
    agregarFilas_(fac, [fila_(fac, {
      ID_Factura: idFactura, Numero_Factura: numero, Fecha_Emision: hoy,
      ID_Cliente: String(d.idCliente), Vendedor: ses.nombre, Dias_Credito: dias,
      Fecha_Vencimiento: vence, Total: suma, Estado: 'Borrador', Estado_Pago: 'Pendiente',
      Stock_Descontado: false, Recordatorio_Enviado: false, Notas: String(d.notas || '').slice(0, 500)
    })]);

    const det = tabla_('Detalle_Factura');
    agregarFilas_(det, lineas.map(function (l) {
      return fila_(det, {
        ID_Detalle: idNuevo_('D-'), ID_Factura: idFactura, ID_Producto: l.id,
        Cantidad: l.cantidad, Precio_Unitario: l.precio, Subtotal: l.subtotal, Fecha_Registro: hoy
      });
    }));

    return { ok: true, id: idFactura, numero: numero, total: suma, lineas: lineas };
  } finally {
    lock.releaseLock();
  }
}

function siguienteNumero_(cfg) {
  const sh = ss_().getSheetByName('Config');
  const datos = sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues();
  for (let r = 0; r < datos.length; r++) {
    if (datos[r][0] === 'Ultimo_Numero_Factura') {
      const n = num_(datos[r][1]) + 1;
      sh.getRange(r + 2, 2).setValue(n);
      return String(cfg.Prefijo_Factura || 'FAC-') + ('000000' + n).slice(-6);
    }
  }
  throw new Error('Falta la fila Ultimo_Numero_Factura en Config');
}

function resumenFacturas_(filtro, limite) {
  const fac = tabla_('Facturas');
  const fi = fac.idx;
  const cli = tabla_('Clientes');
  const nombres = {};
  cli.filas.forEach(function (f) { nombres[String(f[cli.idx.ID_Cliente])] = String(f[cli.idx.Nombre]); });
  const res = [];
  for (let r = fac.filas.length - 1; r >= 0 && res.length < (limite || 200); r--) {
    const f = fac.filas[r];
    if (!f[fi.ID_Factura] || !filtro(f, fi, nombres)) continue;
    res.push({
      id: String(f[fi.ID_Factura]), numero: String(f[fi.Numero_Factura]),
      fecha: fechaTxt_(f[fi.Fecha_Emision]), vence: fechaTxt_(f[fi.Fecha_Vencimiento]),
      cliente: nombres[String(f[fi.ID_Cliente])] || String(f[fi.ID_Cliente]),
      vendedor: String(f[fi.Vendedor]), total: num_(f[fi.Total]),
      estado: String(f[fi.Estado]), pago: String(f[fi.Estado_Pago]),
      pdf: String(f[fi.URL_Factura_PDF] || '')
    });
  }
  return res;
}

function misPedidos_(ses, d) {
  const desde = hace_(num_(d.dias) || 7);
  return resumenFacturas_(function (f, fi) {
    return String(f[fi.Vendedor]) === ses.nombre && fechaTxt_(f[fi.Fecha_Emision]) >= desde;
  }, 100);
}

function historial_(ses, d) {
  const desde = hace_(num_(d.dias) || 30);
  const q = String(d.q || '').toLowerCase().trim();
  return resumenFacturas_(function (f, fi, nombres) {
    if (ses.rol !== 'admin' && String(f[fi.Vendedor]) !== ses.nombre) return false;
    if (fechaTxt_(f[fi.Fecha_Emision]) < desde) return false;
    if (!q) return true;
    const texto = (String(f[fi.Numero_Factura]) + ' ' + (nombres[String(f[fi.ID_Cliente])] || '')).toLowerCase();
    return texto.indexOf(q) !== -1;
  }, 200);
}

function hace_(dias) {
  return Utilities.formatDate(new Date(Date.now() - dias * 86400000), TZ, 'yyyy-MM-dd');
}

function detalleFactura_(id) {
  const fac = resumenFacturas_(function (f, fi) { return String(f[fi.ID_Factura]) === String(id); }, 1)[0];
  if (!fac) return { ok: false, error: 'Factura no encontrada' };
  const det = tabla_('Detalle_Factura');
  const di = det.idx;
  const prod = tabla_('Productos');
  const nombres = {};
  prod.filas.forEach(function (f) { nombres[String(f[prod.idx.ID_Producto])] = [String(f[prod.idx.Codigo]), String(f[prod.idx.Nombre])]; });
  fac.lineas = det.filas.filter(function (f) { return String(f[di.ID_Factura]) === String(id); }).map(function (f) {
    const n = nombres[String(f[di.ID_Producto])] || ['', String(f[di.ID_Producto])];
    return { codigo: n[0], nombre: n[1], cantidad: num_(f[di.Cantidad]), precio: num_(f[di.Precio_Unitario]), subtotal: num_(f[di.Subtotal]) };
  });
  return { ok: true, factura: fac };
}

/* =========================== CAJA (ADMINISTRADOR) =========================== */

function pedidosCaja_() {
  return resumenFacturas_(function (f, fi) { return String(f[fi.Estado]) === 'Borrador'; }, 200);
}

function buscarFactura_(fac, id) {
  for (let r = 0; r < fac.filas.length; r++) {
    if (String(fac.filas[r][fac.idx.ID_Factura]) === String(id)) return r;
  }
  throw new Error('Factura no encontrada');
}

function guardarFilaFactura_(fac, r) {
  fac.sh.getRange(r + 2, 1, 1, fac.cab.length).setValues([fac.filas[r]]);
}

// Suma (signo +1) o resta (signo -1) las cantidades de una factura al stock.
function moverStock_(idFactura, signo, tipo, usuario) {
  const det = tabla_('Detalle_Factura');
  const di = det.idx;
  const cant = {};
  det.filas.forEach(function (f) {
    if (String(f[di.ID_Factura]) === String(idFactura)) {
      const p = String(f[di.ID_Producto]);
      cant[p] = (cant[p] || 0) + num_(f[di.Cantidad]);
    }
  });
  const prod = tabla_('Productos');
  const pi = prod.idx;
  const stocks = prod.filas.map(function (f) { return [num_(f[pi.Stock_Actual])]; });
  const fechas = prod.filas.map(function (f) { return [f[pi.Fecha_Actualizacion]]; });
  const movs = tabla_('Movimientos_Inventario');
  const nuevosMovs = [];
  const ahora = new Date();

  prod.filas.forEach(function (f, r) {
    const id = String(f[pi.ID_Producto]);
    if (!cant[id]) return;
    const nuevo = stocks[r][0] + signo * cant[id];
    if (nuevo < 0) throw new Error('Stock insuficiente de ' + f[pi.Nombre] + ' (hay ' + stocks[r][0] + ')');
    stocks[r][0] = nuevo;
    fechas[r][0] = ahora;
    nuevosMovs.push(fila_(movs, {
      ID_Movimiento: idNuevo_('M-'), Fecha: ahora, ID_Producto: id, Tipo: tipo,
      Cantidad: signo * cant[id], Stock_Resultante: nuevo, ID_Factura: idFactura, Usuario: usuario
    }));
  });

  // Escritura por lotes: una sola llamada por columna.
  if (prod.filas.length) {
    prod.sh.getRange(2, pi.Stock_Actual + 1, stocks.length, 1).setValues(stocks);
    prod.sh.getRange(2, pi.Fecha_Actualizacion + 1, fechas.length, 1).setValues(fechas);
  }
  agregarFilas_(movs, nuevosMovs);
}

function confirmarPedido_(ses, id) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const fac = tabla_('Facturas');
    const fi = fac.idx;
    const r = buscarFactura_(fac, id);
    if (String(fac.filas[r][fi.Estado]) !== 'Borrador') return { ok: false, error: 'Este pedido ya no está en caja' };
    moverStock_(id, -1, 'Salida_Venta', ses.nombre);
    fac.filas[r][fi.Estado] = 'Confirmada';
    fac.filas[r][fi.Stock_Descontado] = true;
    guardarFilaFactura_(fac, r);
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

function anularPedido_(ses, id, motivo) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const fac = tabla_('Facturas');
    const fi = fac.idx;
    const r = buscarFactura_(fac, id);
    const estado = String(fac.filas[r][fi.Estado]);
    if (estado === 'Anulada') return { ok: false, error: 'Ya estaba anulada' };
    if (esSi_(fac.filas[r][fi.Stock_Descontado])) {
      moverStock_(id, +1, 'Devolucion', ses.nombre);
      fac.filas[r][fi.Stock_Descontado] = false;
    }
    fac.filas[r][fi.Estado] = 'Anulada';
    fac.filas[r][fi.Notas] = String(fac.filas[r][fi.Notas] || '') + (motivo ? ' | Anulada: ' + motivo : ' | Anulada');
    guardarFilaFactura_(fac, r);
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

function marcarPagada_(id) {
  const fac = tabla_('Facturas');
  const fi = fac.idx;
  const r = buscarFactura_(fac, id);
  fac.filas[r][fi.Estado_Pago] = 'Pagada';
  fac.filas[r][fi.Fecha_Pago] = new Date();
  guardarFilaFactura_(fac, r);
  return { ok: true };
}

/* =========================== PRODUCTOS (ADMINISTRADOR) =========================== */

function guardarProducto_(ses, p) {
  const codigo = String(p.codigo || '').trim();
  const nombre = String(p.nombre || '').trim();
  if (!codigo || !nombre) return { ok: false, error: 'Código y nombre son obligatorios' };
  const precio = num_(p.precio);
  if (precio <= 0) return { ok: false, error: 'Escribe un precio mayor que 0' };

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const t = tabla_('Productos');
    const i = t.idx;
    let r = -1;
    for (let k = 0; k < t.filas.length; k++) {
      const f = t.filas[k];
      if (p.id && String(f[i.ID_Producto]) === String(p.id)) r = k;
      else if (String(f[i.Codigo]).trim() === codigo) return { ok: false, error: 'Ya existe otro producto con el código ' + codigo };
    }
    const ahora = new Date();
    if (r >= 0) {
      const f = t.filas[r];
      f[i.Codigo] = codigo; f[i.Nombre] = nombre; f[i.Categoria] = String(p.categoria || '');
      f[i.Precio_Venta] = precio; f[i.Costo] = num_(p.costo); f[i.Stock_Minimo] = num_(p.minimo);
      f[i.Activo] = p.activo !== false; f[i.Fecha_Actualizacion] = ahora;
      t.sh.getRange(r + 2, 1, 1, t.cab.length).setValues([f]);
      return { ok: true, id: String(f[i.ID_Producto]) };
    }
    const id = idNuevo_('PRD-');
    const stock = Math.max(0, Math.floor(num_(p.stock)));
    agregarFilas_(t, [fila_(t, {
      ID_Producto: id, Codigo: codigo, Nombre: nombre, Categoria: String(p.categoria || ''),
      Precio_Venta: precio, Costo: num_(p.costo), Stock_Actual: stock, Stock_Minimo: num_(p.minimo),
      Activo: true, Fecha_Actualizacion: ahora
    })]);
    if (stock > 0) {
      const m = tabla_('Movimientos_Inventario');
      agregarFilas_(m, [fila_(m, {
        ID_Movimiento: idNuevo_('M-'), Fecha: ahora, ID_Producto: id, Tipo: 'Entrada',
        Cantidad: stock, Stock_Resultante: stock, Usuario: ses.nombre, Nota: 'Stock inicial'
      })]);
    }
    return { ok: true, id: id };
  } finally {
    lock.releaseLock();
  }
}

// cantidad positiva = entrada de mercancía; negativa = ajuste/salida (daño, pérdida).
function ajustarStock_(ses, d) {
  const cantidad = Math.trunc(num_(d.cantidad));
  if (!cantidad) return { ok: false, error: 'Escribe una cantidad distinta de 0' };
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const t = tabla_('Productos');
    const i = t.idx;
    for (let r = 0; r < t.filas.length; r++) {
      const f = t.filas[r];
      if (String(f[i.ID_Producto]) !== String(d.id)) continue;
      const nuevo = num_(f[i.Stock_Actual]) + cantidad;
      if (nuevo < 0) return { ok: false, error: 'El stock no puede quedar negativo' };
      const ahora = new Date();
      t.sh.getRange(r + 2, i.Stock_Actual + 1).setValue(nuevo);
      t.sh.getRange(r + 2, i.Fecha_Actualizacion + 1).setValue(ahora);
      const m = tabla_('Movimientos_Inventario');
      agregarFilas_(m, [fila_(m, {
        ID_Movimiento: idNuevo_('M-'), Fecha: ahora, ID_Producto: String(d.id),
        Tipo: cantidad > 0 ? 'Entrada' : 'Ajuste', Cantidad: cantidad, Stock_Resultante: nuevo,
        Usuario: ses.nombre, Nota: String(d.nota || '').slice(0, 200)
      })]);
      return { ok: true, stock: nuevo };
    }
    return { ok: false, error: 'Producto no encontrado' };
  } finally {
    lock.releaseLock();
  }
}
