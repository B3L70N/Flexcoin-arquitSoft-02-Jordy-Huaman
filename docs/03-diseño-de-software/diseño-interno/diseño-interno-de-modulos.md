# Diseño interno de módulos

> **Estado:** arquitectura objetivo de un producto destinado a un piloto productivo con fondos reales. La implementación actual es parcial y no está habilitada para procesarlos.
>
> **Modelo:** libro interno de saldos con fondos agrupados en un proveedor custodial.
>
> **Decisiones relacionadas:** [ADR007–ADR010](../../01-analisis-del-sistema/07-decisiones-arquitectonicas.md).

## 1. Propósito y alcance

Este documento describe las responsabilidades y límites de los módulos del backend. La transferencia interna y el retiro externo son casos de uso distintos:

- Una **transferencia interna** mueve saldo entre dos usuarios de QuillaCoin, actualizando el libro autoritativo en una operación atómica. No llama al proveedor custodial ni a una blockchain.
- Un **retiro externo** solicita al proveedor custodial enviar activos a un destino externo. Tendrá su propio registro, estados, clave de idempotencia y reconciliación. El backend actual no implementa retiros; desarrollo/validación usarán sandbox y producción el proveedor real seleccionado.

El modelo de producción usa un libro interno y custodia externa agrupada; QuillaCoin no almacena claves privadas de usuarios. Desarrollo y validación se mantienen aislados con sandbox, simuladores y datos no productivos. El backend actual solo tiene el activo local simulado `TST` y no implementa depósitos, compras, pagos ni retiros. PostgreSQL es el motor elegido; su hosting y la caché siguen pendientes.

### Estado de la implementación actual

| Capacidad | Estado y ubicación |
|---|---|
| API HTTP y manejo de errores | Implementados en `tegnologias/backend/src/app.ts` y `src/server.ts`. |
| Registro, login, refresh y perfil | Implementados parcialmente en `src/modules/auth/`; las rutas de refresh/logout validan `Origin` y usan cookie protegida. |
| Consulta de saldos | Implementada en `src/modules/balances/balances.routes.ts`. |
| Transferencia interna | Implementada en `src/modules/transfers/`; el servicio contiene SQL y coordina la transacción PostgreSQL, idempotencia, apuntes y outbox. |
| Clean Architecture completa | Pendiente: faltan capas explícitas de dominio, casos de uso y puertos/repositorios desacoplados de Express/`pg`. |
| Compras, depósitos, retiros, pagos, chat, notificaciones, worker y caché | No implementados. |

El objetivo de producción con fondos reales requiere completar la arquitectura y las integraciones, además de superar las condiciones de salida operativas, de seguridad y regulatorias. Las pruebas locales/sandbox no sustituyen esa preparación.

El diagrama C4 de Nivel 4 contiene el detalle de clases y secuencia para la transferencia interna: [`Nivel4-DiagramadeCodigo.md`](../../04-modelo-c4/Nivel4-DiagramadeCodigo.md). Las decisiones de custodia, IA, autenticación y libro están en [ADR007–ADR010](../../01-analisis-del-sistema/07-decisiones-arquitectonicas.md).

## 2. Organización propuesta

La separación por módulos es lógica; la forma de despliegue objetivo sigue siendo un monolito modular. El siguiente árbol describe el diseño objetivo, no la estructura completa que existe hoy.

```text
src/
├── modules/
│   ├── usuarios/          # registro, autenticación y sesiones
│   ├── libro-saldos/
│   ├── transferencias/
│   ├── retiros/
│   ├── compras/
│   ├── pagos/
│   └── notificaciones/
├── workers/
│   └── analisis-riesgo/
└── shared/
    ├── autenticacion/
    └── errores/
```

| Módulo | Responsabilidad y límites |
|---|---|
| `usuarios` | Identidad, autenticación, perfiles y permisos. |
| `libro-saldos` | Libro inmutable de doble partida y proyección transaccional de saldos por usuario y activo en PostgreSQL. |
| `transferencias` | Valida y solicita movimientos internos al libro. No conoce proveedores ni redes blockchain. |
| `retiros` | Registra solicitudes externas, su ciclo de estados e idempotencia; coordina el proveedor custodial mediante un puerto. |
| `compras` y `pagos` | Gestiona órdenes y pagos en PEN mediante una pasarela, seleccionada posteriormente. Un pago confirmado no debe acreditarse dos veces. |
| `notificaciones` | Comunica cambios de estado; no decide si una operación financiera fue confirmada. |
| `asistencia` | Atiende el chat mediante la API. Consulta información de cuenta solo por casos de uso autorizados; no tiene herramientas para ejecutar operaciones financieras. |
| `workers/analisis-riesgo` | Consume eventos durables del outbox/cola, aplica reglas y/o consulta un proveedor de IA, y persiste alertas no vinculantes para revisión. Se ejecuta fuera del proceso HTTP. |
| Adaptadores externos | Implementarán contratos para pagos y custodia. El backend aún no tiene esos adaptadores; proveedor real por seleccionar y sandbox/simuladores para desarrollo y validación. |

## 3. Dependencias entre capas

El diseño objetivo aplica Clean Architecture: Presentación invoca Aplicación; Aplicación coordina reglas y contratos del Dominio; Infraestructura implementa dichos contratos. En el backend actual esta organización está pendiente: los servicios aún acceden directamente a PostgreSQL y no existen todas las capas, entidades y puertos descritos. Las dependencias del dominio del diseño objetivo no deben apuntar a frameworks, almacenamiento ni SDK de proveedores.

```mermaid
flowchart LR
    P[Presentación / API REST] --> A[Aplicación / casos de uso]
    A --> D[Dominio / reglas y contratos]
    I[Infraestructura / adaptadores y repositorios] -. implementa contratos .-> D
    A --> L[Puerto del libro autoritativo]
    R[Casos de uso de retiros] --> C[Puerto del proveedor custodial]
    C -. implementado en desarrollo por .-> S[Adaptador sandbox/simulado; producción usa proveedor seleccionado]
```

La raíz de composición debe conectar las implementaciones concretas. El backend actual usa Node.js + Express y PostgreSQL; hosting, caché y proveedores de IA siguen por seleccionar. La composición actual no implementa todavía los puertos/adaptadores descritos por el diseño objetivo.

## 4. Asistencia conversacional

**Capacidad prevista; no implementada en el backend actual.** El frontend enviará preguntas al backend autenticado. La API incorporará al contexto únicamente información general de ayuda y, cuando corresponda, datos operativos del propio usuario obtenidos mediante casos de uso autorizados. No se expondrá al modelo una conexión directa a la base de datos ni se habilitarán herramientas que ejecuten compras, transferencias, retiros, cambios de permisos o bloqueos.

El proveedor se integra mediante un puerto/adaptador. Se limita el tamaño y frecuencia de las consultas, se evita enviar credenciales, secretos y datos personales innecesarios, y se trata el texto del usuario como entrada no confiable. Si el servicio de IA falla o demora, el chat informa que no puede responder; las funciones financieras siguen disponibles.

## 5. Autenticación y sesión

El módulo `usuarios` gestiona registro y autenticación con correo y contraseña. La contraseña se guarda exclusivamente como hash Argon2id. El JWT de acceso es de vida corta y el cliente lo conserva solo en memoria; el refresh token rota en cada renovación, viaja en cookie `HttpOnly`, `Secure` y con `SameSite` apropiado, y su hash se persiste para poder revocarlo. El cierre de sesión revoca el refresh token. Los endpoints mínimos son `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `POST /api/v1/auth/refresh`, `POST /api/v1/auth/logout` y `GET /api/v1/auth/me`.

Las rutas que usan refresh cookie se protegen frente a CSRF validando el `Origin` permitido. El middleware valida firma, expiración y estado de cuenta del JWT y coloca el `usuarioId` autenticado en el contexto de la petición. La API nunca toma la identidad de origen financiera del body. Verificación de correo y recuperación de contraseña no están implementadas; las expiraciones actuales son 15 minutos para el access token y 30 días para el refresh token.

## 6. Transferencia interna

El endpoint toma la identidad de origen de la sesión autenticada, valida el destinatario, el activo y el monto, y entrega la operación al servicio transaccional. En la implementación actual, esta orquestación vive en la ruta y el servicio PostgreSQL; aún no existe un caso de uso ni una entidad de dominio separados.

La persistencia debe comprobar fondos e idempotencia y registrar el débito, el crédito, la actualización de los saldos y la transferencia como una única transacción PostgreSQL. Si falla cualquier paso, no queda un movimiento parcial. Las cuentas involucradas se serializan con escrituras condicionales o bloqueos de fila en orden determinista; no se usan bloqueos en memoria.

El contrato es `POST /api/v1/transferencias`, autenticado mediante `Authorization: Bearer <access_token>`, con `Idempotency-Key` obligatorio. El JSON contiene `destinoId`, `activo` y `montoUnidades` como cadena decimal entera positiva; no acepta un origen indicado por el cliente. Se rechazan cuentas inactivas, activos incompatibles, auto-transferencias y montos no positivos. No se cobra comisión inicialmente.

En éxito devuelve `201 Created` con `transferenciaId`, `estado`, `activo` y `montoUnidades`. La misma clave con los mismos datos devuelve el resultado original sin repetir el movimiento; la misma clave con datos diferentes devuelve `409 Conflict`. Una solicitud autenticada, válida y procesada que se rechaza por fondos insuficientes consume la clave: se persiste el resultado `409` para que los reintentos devuelvan el mismo rechazo aunque el saldo cambie después. Para volver a intentar tras agregar fondos, el cliente debe enviar una clave nueva. Los errores de autenticación o validación ocurren antes de reservar la clave y no la consumen; los errores técnicos transitorios revierten la reserva y permiten reintentar con la misma clave. El rechazo por fondos no crea transferencia, apuntes, cambios de saldo ni evento outbox. Ningún rechazo deja movimientos parciales.

Los importes no se calculan con números binarios de punto flotante: se expresan en unidades mínimas enteras del activo y se transportan como cadenas decimales. La precisión y límites por activo se definen en el catálogo. En PostgreSQL se propone `NUMERIC(38,0)` para unidades enteras; el esquema final y las restricciones se validarán con los controladores y pruebas. El caché puede servir lecturas derivadas, pero no autoriza débitos ni es fuente de verdad del saldo disponible.

El esquema lógico implementado comprende:

| Tabla lógica | Datos/garantías |
|---|---|
| `accounts` | Una cuenta por usuario y activo; estado y unidades disponibles no negativas. |
| `transfers` | Identificador, origen, destino, activo, monto, estado y marcas de tiempo. |
| `ledger_entries` | Apuntes inmutables de cada operación; débito y crédito por igual monto, balance neto cero por activo. |
| `idempotency_records` | Clave única por usuario/operación, hash de solicitud y respuesta HTTP original, incluidos rechazos terminales como fondos insuficientes. Errores de autenticación/validación no crean registro; fallos técnicos revierten la reserva. |
| `outbox_events` | Evento pendiente de análisis insertado en la misma transacción; estado de procesamiento y reintentos. |

Una corrección se registra con apuntes compensatorios; no se actualizan ni eliminan apuntes confirmados. La proyección de `accounts` se actualiza en la misma transacción que el libro. Antes de producción deben implementarse y operarse procesos de conciliación/reconstrucción de saldos y alertas ante diferencias.

Al confirmar la transferencia, el evento requerido para análisis se inserta en `outbox_events` en la misma transacción del libro. Si no puede persistirse el evento, se revierte la transferencia. El worker procesa fuera de la ruta HTTP y usa identificadores idempotentes para tolerar reintentos.

## 7. Análisis asíncrono de riesgo (previsto; no implementado)

Inicialmente, el worker analiza transferencias internas confirmadas que tengan un evento en el outbox. Reclama los eventos pendientes, construye un conjunto minimizado de señales —preferentemente atributos derivados y seudónimos, no identificadores personales directos— y ejecuta reglas deterministas y/o solicita una evaluación al proveedor de IA. El resultado contiene una alerta o puntuación no vinculante, referencia al evento, señales resumidas, versión del analizador y estado de revisión. No demuestra por sí solo fraude.

Los errores temporales se reintentan; los eventos no procesables deben quedar visibles para recuperación manual. El procesamiento es idempotente para no duplicar alertas. El worker no accede a claves ni firma movimientos, y no puede suspender usuarios ni rechazar operaciones. Las medidas sobre cuentas se realizan únicamente a través de funciones administrativas autorizadas y auditadas.

## 8. Retiro externo (previsto; no implementado)

**Capacidad prevista; no implementada.** El retiro tendrá un flujo independiente de la transferencia interna:

1. Validar usuario, activo, monto y destino externo.
2. Registrar la solicitud con una clave idempotente y un estado inicial antes de invocar al adaptador.
3. En desarrollo/validación, enviar la solicitud al sandbox o simulador; en producción, al proveedor custodial seleccionado.
4. Persistir la respuesta o mantener un estado pendiente cuando el resultado sea incierto.
5. Reconciliar el estado con el proveedor antes de tratarlo como final y comunicar el resultado.

Los reintentos no deben crear retiros duplicados. QuillaCoin no envía transacciones directamente a la blockchain en esta fase; la liquidación externa corresponde al proveedor. La política exacta de reserva, liberación y contabilización del saldo de un retiro queda pendiente de especificación antes de implementar.

## 9. Decisiones aún abiertas

- Proveedor de pagos disponible para Perú y sus tarifas, límites y condiciones.
- Proveedor custodial de producción, disponibilidad de sandbox, activos, redes y condiciones de operación.
- Activos admitidos, redes, precisión, mínimos, liquidez y comisiones.
- Proveedor/hosting de PostgreSQL, copias de seguridad y monitoreo.
- Duración del JWT, verificación de correo, recuperación de contraseña y política de bloqueo de intentos.
- Política para idempotencia en rechazos deterministas; catálogo de activos, precisión y límites.
- Tecnología y política de invalidación del caché.
- Estados de retiro, tratamiento de fondos reservados y procedimientos de reconciliación.
- Flujo automatizado de CI/CD y controles para promover despliegues.
- Proveedor/modelo de IA, datos permitidos, política de retención y metas de latencia.
- Política de reclamación/concurrencia del worker, reintentos, retención del outbox y tratamiento de eventos agotados; un broker externo podría añadirse si el volumen lo justifica.
- Señales, umbrales, explicación de alertas, permisos administrativos y procedimiento de revisión.

Estas decisiones no deben inferirse de ejemplos tecnológicos anteriores ni considerarse elegidas hasta documentarse.
