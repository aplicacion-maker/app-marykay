# APP MARYKAY — Nueva arquitectura (app web con clave)

Decisión (14/12/2026): se reemplaza AppSheet por una app web propia, inspirada en "Facturas a Caja".
El vendedor solo necesita **un enlace y la clave**. Sin cuenta de Google, sin invitaciones, gratis.

| Parte | Tecnología | Archivo |
|---|---|---|
| Pantalla (lo que ve el vendedor) | Página web en GitHub Pages | `web/index.html` (Paso 3) |
| Cerebro (API) | Google Apps Script publicado como aplicación web | `apps-script/Api.gs` (Paso 2) |
| Datos | Google Sheets `APP_MARYKAY_DB` (mismas hojas del Paso 1) | `apps-script/Paso1_Estructura.gs` |

## Lo que se toma de "Facturas a Caja"
- Barra inferior: **Factura · Mis pedidos · Caja · Historial · Productos**.
- Factura con Vendedor y Cliente, fila de producto con **Código o nombre · Cant. · Valor**, **TOTAL** en vivo.
- **Escanear código de barras** con la cámara.
- Botones **Enviar a caja** y **Cancelar**.
- Flujo en dos pasos: el vendedor envía, **la caja confirma** (ahí se descuenta el stock).

## Mejoras propias
- Clave diaria del vendedor (Clave_App) y clave de administrador/caja (Clave_Productos).
- La clave se revisa en el servidor; bloqueo de 10 minutos tras 10 intentos fallidos; si cambias la clave en Config, todas las sesiones se cierran.
- No deja vender más de lo que hay en stock; cada movimiento queda en Movimientos_Inventario.
- Anular una venta confirmada devuelve el stock.
- Crear cliente rápido desde la factura (celular de 10 dígitos → se le agrega 57).
- Datos del negocio (nombre, logo, dirección, redes) desde Config.
- Lista opcional de vendedores: fila `Vendedores` en Config, separados por coma (ej: `Ana, Luis`).

## Estados de una factura
| Estado | Significa | Stock |
|---|---|---|
| Borrador | Enviada a caja, esperando confirmación | No descontado |
| Confirmada | Venta hecha | Descontado |
| Anulada | Cancelada | Devuelto si ya se había descontado |

Estado_Pago: Pendiente / Pagada (lo marca la caja).

## Acciones de la API (POST JSON, `Content-Type: text/plain`)
ping · login · loginAdmin · productos · clientes · crearCliente · crearPedido · misPedidos · detalle · historial · caja* · confirmar* · anular* · marcarPagada* · guardarProducto* · ajustarStock*
(* requieren token de administrador)

## Publicación de la API (14/12/2026)
- Implementación: "API app web v1" · Ejecutar como: karolrivas.consultora@gmail.com · Acceso: Cualquier usuario
- URL: https://script.google.com/macros/s/AKfycbzBRnBvjR-qla4G7KW9qvDrfXWKlTmGt2qRec8OSM7ZDVpXxsyyOJi1mU8CfHoPPqaWiQ/exec
- Prueba: `?action=ping` → `{"ok":true,"hora":"2026-12-14 07:57"}` ✅
- probarApi con datos reales: clave incorrecta rechazada ✅, correcta aceptada ✅, 3 productos, 1 cliente, vendedor bloqueado en Caja ✅, clave admin ✅
- Si se cambia el código: Implementar → Gestionar implementaciones → editar (lápiz) → Versión: Nueva → Implementar. Así la URL no cambia.
