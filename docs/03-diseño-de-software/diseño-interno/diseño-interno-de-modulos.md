# Diseño interno de módulos

> **Modelo:** aplicación no custodial para wallets externas y USDC on-chain. El ledger `TST` es una simulación heredada y separada.
>
> **Decisiones relacionadas:** [ADR007–ADR010](../../01-analisis-del-sistema/07-decisiones-arquitectonicas.md).

## 1. Propósito y alcance

Este documento describe responsabilidades y límites. En el modelo de producto, el usuario conserva su clave privada y firma desde una wallet externa. QuillaCoin no custodia USDC, no mantiene un saldo interno de USDC y no firma ni transmite operaciones en nombre del usuario.

- **Vinculación de wallet:** el usuario autenticado solicita un desafío limitado por usuario, dirección, red, dominio y expiración; el backend verifica la firma y consume el desafío una sola vez.
- **USDC on-chain:** la wallet del usuario firma los envíos; el navegador consulta la red por RPC. Las transferencias no son movimientos internos instantáneos y PostgreSQL no es la fuente de verdad del saldo.
- **Compra/venta P2P:** ocurre fuera de QuillaCoin. La aplicación puede presentar enlaces o instrucciones, pero no procesa PEN, no garantiza métodos disponibles y no promete comisión cero.
- **`TST`:** el activo y libro existentes continúan como demostración local aislada. No representan USDC, depósitos ni fondos reales.

El desarrollo inicial usa Polygon Amoy (`80002`). El USDC nativo de Polygon PoS (`137`, `0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359`) no es un token de Amoy y permanece deshabilitado allí. PostgreSQL es el motor elegido; el hosting y la caché siguen pendientes.

### Estado de la implementación actual

| Capacidad | Estado y ubicación |
|---|---|
| API HTTP y manejo de errores | Implementados en `tegnologias/backend/src/app.ts` y `src/server.ts`. |
| Registro, login, refresh y perfil | Implementados parcialmente en `src/modules/auth/`; las rutas de refresh/logout validan `Origin` y usan cookie protegida. |
| Consulta de saldos | Implementada en `src/modules/balances/balances.routes.ts`. |
| Transferencia interna | Implementada en `src/modules/transfers/`; el servicio contiene SQL y coordina la transacción PostgreSQL, idempotencia, apuntes y outbox. |
| Vinculación de wallets | Endpoints autenticados de desafío, verificación `viem.verifyMessage` y listado en `src/modules/wallets/`; migración `002` y pruebas de integración PostgreSQL `_test` aprobadas. |
| Clean Architecture completa | Pendiente: faltan capas explícitas de dominio, casos de uso y puertos/repositorios desacoplados de Express/`pg`. |
| Conexión visual de wallet, consulta/envío USDC, direcciones guardadas e historial on-chain | Implementados en el frontend; las operaciones se firman en la wallet del usuario. |
| Compras/ventas integradas, depósitos custodiados y retiros de servidor | Fuera del modelo no custodial aprobado. Los enlaces P2P externos aún no están implementados. |
| Chat, notificaciones y worker | Implementados en el backend y frontend; caché pendiente. |

El uso en producción con fondos reales requiere controles operativos, de seguridad y regulatorios. Las pruebas locales/sandbox no sustituyen esa preparación. El análisis de riesgo aún requiere evaluación con datos etiquetados antes de atribuirle efectividad.

El diagrama C4 de Nivel 4 contiene el detalle de clases y secuencia para la transferencia interna: [`Nivel4-DiagramadeCodigo.md`](../../04-modelo-c4/Nivel4-DiagramadeCodigo.md). Las decisiones de custodia, IA, autenticación y libro están en [ADR007–ADR010](../../01-analisis-del-sistema/07-decisiones-arquitectonicas.md).

## 2. Organización propuesta

La separación por módulos es lógica; la forma de despliegue objetivo sigue siendo un monolito modular. El siguiente árbol describe el diseño objetivo, no la estructura completa que existe hoy.

```text
src/
├── modules/
│   ├── auth/              # identidad QuillaCoin y sesiones
│   ├── wallets/           # desafíos y direcciones vinculadas
│   ├── saved-addresses/   # destinos externos del usuario
│   ├── onchain/           # metadatos de transacciones observadas
│   ├── balances/          # saldo TST legacy; lectura USDC futura
│   └── transfers/         # transferencias TST legacy
├── workers/
│   └── analisis-riesgo/
└── shared/
    ├── autenticacion/
    └── errores/
```

| Módulo | Responsabilidad y límites |
|---|---|
| `auth` | Identidad, autenticación y perfiles de QuillaCoin. |
| `wallets` | Genera y verifica desafíos de firma ligados al usuario autenticado, red, dirección, dominio y expiración; nunca recibe ni almacena claves privadas. |
| `saved-addresses` | Guarda etiquetas y destinos públicos por usuario y red; no transmite fondos. |
| `onchain` | Persiste metadatos de transacciones observadas; Polygon sigue siendo autoridad del estado y saldo. |
| `balances` y `transfers` | Mantienen el saldo simulado `TST` para demostración local. No acreditan ni transfieren USDC. |
| `frontend wallet client` | Usa Wagmi/Viem, wallet externa y RPC fallback; prepara operaciones que el usuario revisa y firma. No es un módulo de custodia. |
| `P2P externo` | Enlaces/guías hacia terceros; sin creación de órdenes, pagos PEN ni estados de liquidación dentro de QuillaCoin. |
| `notificaciones` | Comunica cambios de estado; no decide si una operación financiera fue confirmada. |
| `asistencia` | Atiende el chat mediante la API. Consulta información de cuenta solo por casos de uso autorizados; no tiene herramientas para ejecutar operaciones financieras. |
| `workers/analisis-riesgo` | Consume eventos durables del outbox/cola, aplica reglas y/o consulta un proveedor de IA, y persiste alertas no vinculantes para revisión. Se ejecuta fuera del proceso HTTP. |
| Adaptadores externos | El cliente de wallet y el RPC se usan desde el navegador. No se implementan adaptadores de pagos ni de custodia. |

## 3. Dependencias entre capas

El diseño objetivo aplica Clean Architecture: Presentación invoca Aplicación; Aplicación coordina reglas y contratos del Dominio; Infraestructura implementa dichos contratos. En el backend actual esta organización está pendiente: los servicios aún acceden directamente a PostgreSQL y no existen todas las capas, entidades y puertos descritos. Las dependencias del dominio del diseño objetivo no deben apuntar a frameworks, almacenamiento ni SDK de proveedores.

```mermaid
flowchart LR
    U[Usuario] --> W[Wallet externa: firma y claves]
    W --> RPC[RPC Polygon Amoy]
    P[Frontend / API REST] --> A[Backend / casos de uso]
    A --> D[Reglas de dominio]
    A --> I[PostgreSQL: usuarios, desafíos y metadatos]
    A --> V[Verificación local viem.verifyMessage]
    W -->|firma de desafío| P
    P -->|lecturas y transacciones firmadas| RPC
    L[Ledger local TST] -. solo demo .-> I
```

La clave privada nunca cruza los límites de la wallet. La API solo verifica un mensaje de vinculación; no recibe una transacción para firmarla. El backend actual usa Node.js + Express y PostgreSQL; hosting, caché y proveedores de IA siguen por seleccionar.

## 4. Asistencia conversacional

**Capacidad prevista; no implementada en el backend actual.** El frontend enviará preguntas al backend autenticado. La API incorporará al contexto únicamente información general de ayuda y, cuando corresponda, datos operativos del propio usuario obtenidos mediante casos de uso autorizados. No se expondrá al modelo una conexión directa a la base de datos ni se habilitarán herramientas que ejecuten compras, transferencias, retiros, cambios de permisos o bloqueos.

El proveedor se integra mediante un puerto/adaptador. Se limita el tamaño y frecuencia de las consultas, se evita enviar credenciales, secretos y datos personales innecesarios, y se trata el texto del usuario como entrada no confiable. Si el servicio de IA falla o demora, el chat informa que no puede responder; las funciones financieras siguen disponibles.

El contrato técnico propuesto para el chat y el worker de riesgo, incluidos los límites de datos, reintentos y criterios de aceptación, se detalla en [Diseño de integración de IA](./diseño-integracion-ia.md).

## 5. Autenticación y sesión

El módulo `usuarios` gestiona registro y autenticación con correo y contraseña. La contraseña se guarda exclusivamente como hash Argon2id. El JWT de acceso es de vida corta y el cliente lo conserva solo en memoria; el refresh token rota en cada renovación, viaja en cookie `HttpOnly`, `Secure` y con `SameSite` apropiado, y su hash se persiste para poder revocarlo. El cierre de sesión revoca el refresh token. Los endpoints mínimos son `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `POST /api/v1/auth/refresh`, `POST /api/v1/auth/logout` y `GET /api/v1/auth/me`.

Las rutas que usan refresh cookie se protegen frente a CSRF validando el `Origin` permitido. El middleware valida firma, expiración y estado de cuenta del JWT y coloca el `usuarioId` autenticado en el contexto de la petición. La API nunca toma la identidad de origen financiera del body. Verificación de correo y recuperación de contraseña no están implementadas; las expiraciones actuales son 15 minutos para el access token y 30 días para el refresh token.

## 6. Transferencia interna heredada de `TST`

Esta sección describe exclusivamente la simulación local `TST`. No es una transferencia de USDC ni forma parte del modelo no custodial. El endpoint toma la identidad de origen de la sesión autenticada, valida el destinatario, el activo y el monto, y entrega la operación al servicio transaccional.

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

El worker analiza transferencias confirmadas que tienen un evento en el outbox. Reclama eventos pendientes con lease, construye señales minimizadas y solicita una evaluación al adaptador configurado. El resultado se guarda como evaluación no vinculante ligada al evento y versión del analizador. No demuestra por sí solo fraude; AC10 requiere evaluación con datos etiquetados.

Los errores temporales se reintentan; los eventos no procesables deben quedar visibles para recuperación manual. El procesamiento es idempotente para no duplicar alertas. El worker no accede a claves ni firma movimientos, y no puede suspender usuarios ni rechazar operaciones. Las medidas sobre cuentas se realizan únicamente a través de funciones administrativas autorizadas y auditadas.

## 8. Wallets y operaciones on-chain

La vinculación de dirección está implementada en el backend con `POST /api/v1/wallets/nonce`, `POST /api/v1/wallets/verify` y `GET /api/v1/wallets`. El cliente se autentica con el JWT de QuillaCoin. El nonce/challenge se asocia a usuario, dirección, `chainId`, mensaje exacto y expiración; durante la verificación se bloquea, se valida la firma con `viem.verifyMessage`, se registra la wallet y se consume el desafío dentro de una transacción.

El contrato no permite que el cliente elija el `userId`, la red debe coincidir con `POLYGON_CHAIN_ID`, las direcciones se normalizan y una dirección ya vinculada no puede apropiarse desde otra cuenta. La implementación inicial verifica firmas EOA; wallets de contrato que requieran EIP-1271 no están cubiertas.

La configuración Wagmi/Viem del frontend tiene Polygon Amoy (`80002`) activo y fallback RPC configurable. La dirección del USDC nativo de Polygon PoS (`137`) está separada; no existe un contrato Amoy predeterminado. Aún no están implementados los controles visuales de wallet, lectura de saldo, envío, QR, libreta de direcciones ni indexación/historial.

Cuando se implementen envíos, el navegador debe presentar monto, token, red y destinatario para aprobación explícita desde la wallet. No se debe pedir una seed phrase ni una clave privada. Los datos `onchain_transactions` serán un índice/metadato y su estado deberá contrastarse con la red.

## 9. Decisiones aún abiertas

- Si y cuándo habilitar Polygon mainnet, junto con el contrato, límites, confirmaciones, soporte y control de riesgos.
- Contrato de token de prueba para Amoy; no asumir que el USDC de mainnet existe en testnet.
- Proveedores RPC y cuotas, política de fallback, seguridad del navegador y observabilidad de indisponibilidad.
- Soporte futuro de wallets de contrato (EIP-1271) además de firmas EOA.
- Límites, confirmaciones, historial y comportamiento de transacciones reemplazadas/revertidas.
- Marketplace P2P a enlazar, términos, disponibilidad local y revisión legal; no se garantiza medio de pago ni tarifa.
- Proveedor/hosting de PostgreSQL, copias de seguridad y monitoreo.
- Duración del JWT, verificación de correo, recuperación de contraseña y política de bloqueo de intentos.
- Tecnología y política de invalidación del caché.
- Flujo automatizado de CI/CD y controles para promover despliegues.
- Proveedor/modelo de IA, datos permitidos, política de retención y metas de latencia.
- Política de reclamación/concurrencia del worker, reintentos, retención del outbox y tratamiento de eventos agotados; un broker externo podría añadirse si el volumen lo justifica.
- Señales, umbrales, explicación de alertas, permisos administrativos y procedimiento de revisión.

Estas decisiones no deben inferirse de ejemplos tecnológicos anteriores ni considerarse elegidas hasta documentarse.
