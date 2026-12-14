# APP MARYKAY — Estructura de hojas (Paso 1, versión 2)

Archivo de Google Sheets: **APP_MARYKAY_DB** · Zona horaria: America/Bogota · Configuración regional: Colombia (es_CO)

## Reglas de oro
1. Fila 1 = encabezados. Nunca cambiarles el nombre después de conectar AppSheet.
2. Una fila = un registro. Sin celdas combinadas, sin filas en blanco en medio, sin totales al final.
3. No usar fórmulas en las hojas: los cálculos los hace AppSheet o Apps Script (así rinde con 10.000 productos).
4. Los ID son texto y nunca se repiten. No se borran filas: se marcan `Activo = FALSE` o `Estado = Anulada`.
5. Teléfonos en formato internacional sin "+" ni espacios: `573001234567`.

## Acceso a la app
- Cada vendedor entra con su cuenta de Google **una sola vez por dispositivo** (gratis, AppSheet en modo prototipo).
- Quién puede entrar se controla con la lista de correos autorizados en AppSheet (Paso 2). No hay hoja Vendedores.
- La app pide **una clave única (Config → Clave_App) una vez al día**. Cada desbloqueo correcto queda en la hoja Accesos.
- Si alguien deja de trabajar en el negocio: se le quita de la lista de AppSheet y se cambia Clave_App.
- La clave es una cerradura extra; la seguridad principal es el inicio de sesión con Google.

## Productos
| Columna | Tipo | Ejemplo | Para qué |
|---|---|---|---|
| ID_Producto | Texto (clave) | PRD-0001 | Identificador único interno |
| Codigo | Texto | 10001 | Código/referencia para buscar rápido |
| Nombre | Texto | Labial Supreme Rojo | Nombre visible |
| Categoria | Texto | Maquillaje | Filtrar |
| Precio_Venta | Moneda | 45000 | Precio actual |
| Costo | Moneda | 25000 | Costo (opcional) |
| Stock_Actual | Entero | 30 | Existencias disponibles |
| Stock_Minimo | Entero | 5 | Aviso de stock bajo |
| Activo | Sí/No | TRUE | Ocultar descontinuados |
| Fecha_Actualizacion | Fecha y hora | 13/12/2026 10:00 | Último cambio |

## Clientes
ID_Cliente · Nombre · Documento · Telefono_WhatsApp · Correo · Direccion · Activo · Fecha_Registro

## Facturas (encabezado)
| Columna | Tipo | Notas |
|---|---|---|
| ID_Factura | Texto (clave) | Lo genera AppSheet |
| Numero_Factura | Texto | FAC-000001 (consecutivo) |
| Fecha_Emision | Fecha | |
| ID_Cliente | Referencia → Clientes | |
| Vendedor | Correo | Se llena solo con el correo de quien factura |
| Dias_Credito | Entero | Por defecto 15 (Config) |
| Fecha_Vencimiento | Fecha | Fecha_Emision + Dias_Credito |
| Total | Moneda | Suma del detalle (lo guarda el sistema) |
| Estado | Lista | Borrador / Confirmada / Anulada |
| Estado_Pago | Lista | Pendiente / Pagada |
| Fecha_Pago | Fecha | Cuando se marca Pagada |
| Stock_Descontado | Sí/No | Evita descontar inventario dos veces |
| URL_Factura_PDF | Texto (URL) | Enlace al PDF (Paso 3) |
| Link_WhatsApp | Texto (URL) | Mensaje de cobro listo (Paso 4) |
| Recordatorio_Enviado | Sí/No | Evita avisos repetidos |
| Fecha_Recordatorio | Fecha y hora | Cuándo se avisó |
| Notas | Texto | Libre |

## Detalle_Factura (productos de cada factura)
| Columna | Tipo | Notas |
|---|---|---|
| ID_Detalle | Texto (clave) | |
| ID_Factura | Referencia → Facturas | "Es parte de" la factura |
| ID_Producto | Referencia → Productos | |
| Cantidad | Entero | > 0 y ≤ Stock_Actual |
| Precio_Unitario | Moneda | Se copia del producto al vender (queda congelado) |
| Subtotal | Moneda | Cantidad × Precio_Unitario |
| Fecha_Registro | Fecha y hora | |

## Movimientos_Inventario (historial de cada cambio de stock)
ID_Movimiento · Fecha · ID_Producto · Tipo (Entrada / Salida_Venta / Ajuste / Devolucion) · Cantidad · Stock_Resultante · ID_Factura · Usuario (correo) · Nota

## Accesos (desbloqueo diario con la clave)
ID_Acceso · Correo · Fecha_Hora · Clave_Ingresada — una fila cada vez que alguien pone bien la clave (Clave_Ingresada es el campo donde se escribe la clave en la app). La app revisa si ese correo ya tiene una fila de hoy.

## Config (ajustes sin tocar código)
| Clave | Valor inicial |
|---|---|
| Nombre_Negocio | Mi Negocio Mary Kay |
| Telefono_Negocio | |
| Correo_Negocio | |
| Moneda | COP |
| Prefijo_Factura | FAC- |
| Ultimo_Numero_Factura | 0 |
| Dias_Credito_Default | 15 |
| Dias_Aviso | 3 |
| Carpeta_Facturas_ID | (Paso 3) |
| Plantilla_Factura_ID | (Paso 3) |
| Clave_App | Clave de acceso (personal): la app la pide una vez al día (texto, 4 a 6 números) |
| Clave_Productos | Clave de Productos: la pide la app para crear o editar productos y existencias |
| Direccion_Negocio | Dirección del almacén (sale en la factura) |
| Logo_URL | Logo (URL de la imagen) para la factura (Paso 3) |
| Redes_Sociales | Redes sociales del negocio |

Las claves se guardan como texto (conservan ceros a la izquierda) y nunca se suben a GitHub.

## Relaciones
Clientes 1—N Facturas · Facturas 1—N Detalle_Factura · Productos 1—N Detalle_Factura · Productos 1—N Movimientos_Inventario

## Canal de avisos de cobro (decisión)
Ambos: enlace de WhatsApp listo (canal principal, un toque para enviar) + correo automático cuando el cliente tenga correo.
