# Decisiones Arquitectónicas (ADR)

## Objetivo

Documentar las decisiones arquitectónicas importantes tomadas durante el diseño de QuillaCoin, junto con su justificación y los drivers que las motivan.

ADR significa Architecture Decision Record (Registro de Decisión Arquitectónica).

---

## Listado de decisiones arquitectónicas

| ID | Decisión arquitectónica | Driver relacionado | Justificación | Resultado |
|----|-------------------------|--------------------|---------------|-----------|
| ADR001 | Arquitectura en capas | DA06 Mantenibilidad | Separar Presentación, Lógica de negocio y Datos permite modificar una capa sin afectar las demás. | Capas de Presentación, Lógica de negocio y Datos. |
| ADR002 | Integridad transaccional del ledger demo `TST` | DA01 Consistencia | Los cambios del activo de prueba deben registrar juntos los apuntes relacionados en PostgreSQL. | Débito/crédito `TST` atómicos; no aplica a USDC on-chain. |
| ADR003 | Estrategia de caché para consultas de saldos | DA02 Rendimiento | Reducir consultas repetitivas a la base de datos y mejorar los tiempos de respuesta bajo alta concurrencia. | Decisión objetivo; el backend actual consulta PostgreSQL directamente. Incorporar caché solo con mediciones y política de invalidación coherente. |
| ADR004 | Integración no custodial con wallet y RPC; compraventa P2P externa | DA04 Servicios externos | El usuario firma desde su wallet; RPC y marketplaces permanecen fuera del núcleo y de la custodia de QuillaCoin. | Wagmi/Viem y fallback RPC como base técnica; P2P externo sin cobros ni compras integrados. |
| ADR005 | API REST como mecanismo de comunicación | DA05 API REST | La restricción RC03 exige que el frontend y el backend se comuniquen mediante una API REST. | Contratos REST entre frontend y backend. |
| ADR006 | Clean Architecture como enfoque interno | DA06 Mantenibilidad | Separar las reglas de negocio de los detalles tecnológicos facilita las pruebas y el mantenimiento. | Enfoque objetivo; backend parcialmente organizado por módulos. Faltan casos de uso, entidades y puertos/repositorios separados de Express y PostgreSQL. |
| ADR007 | Modelo no custodial: wallets externas y USDC on-chain | DA03 Seguridad, DA04 Wallet y red externas, DA07 Autoridad on-chain | El usuario conserva claves y firma; QuillaCoin no mantiene un saldo interno de USDC. | Polygon Amoy como red de desarrollo; Polygon mainnet y USDC nativo quedan separados. `TST` sigue siendo simulación legacy. |
| ADR008 | Asistencia conversacional y análisis de riesgo desacoplado | DA08 Resiliencia asíncrona, DA09 Uso responsable de IA, DA10 Calidad del análisis | La IA aporta asistencia y señales de riesgo sin introducir latencia o autoridad sobre el libro y las cuentas. | Chat acotado y separado; análisis asíncrono desde outbox durable; alertas no vinculantes, evaluadas y sujetas a revisión administrativa. |
| ADR009 | Autenticación de API con JWT y refresh rotatorio | DA03 Seguridad | La API REST y la SPA requieren autenticación interoperable y sesiones renovables con revocación. | Contraseña con Argon2id, JWT de acceso breve y refresh token rotatorio en cookie HttpOnly/Secure; secretos de refresh persistidos como hash. |
| ADR010 | PostgreSQL para autenticación, wallets vinculadas y ledger legacy `TST` | DA01 Consistencia, DA07 Custodia | PostgreSQL persiste datos de aplicación y la simulación heredada, pero no es libro de USDC. | La fuente de verdad de USDC es Polygon; PostgreSQL conserva metadatos de wallet/transacción y `TST` de prueba. |

---

## Relación con los drivers arquitectónicos

| ADR | Driver | Tipo de driver |
|-----|--------|----------------|
| ADR001 | DA06 | Mantenibilidad |
| ADR002 | DA01 | Consistencia |
| ADR003 | DA02 | Rendimiento |
| ADR004 | DA04 | Servicios externos |
| ADR005 | DA05 | API REST |
| ADR006 | DA06 | Mantenibilidad |
| ADR007 | DA03, DA04, DA07 | Seguridad, integración y autoridad on-chain |
| ADR008 | DA08, DA09, DA10 | Resiliencia, privacidad, trazabilidad, supervisión y efectividad |
| ADR009 | DA03 | Seguridad de autenticación y sesiones |
| ADR010 | DA01, DA07 | Integridad transaccional, auditoría e idempotencia |

---

## Descripción de cada decisión

### ADR001 - Arquitectura en capas

**Decisión.** Organizar el sistema en tres capas: Presentación, Lógica de negocio y Datos.

**Justificación.** El driver DA06 (Mantenibilidad) exige que los cambios en una parte del sistema no obliguen a modificar otras. La separación por capas permite esa independencia y facilita el mantenimiento.

**Resultado.** Capas de Presentación, Lógica de negocio y Datos.

---

### ADR002 - Integridad transaccional del ledger demo `TST`

**Decisión.** Aplicar las transferencias simuladas `TST` mediante una operación transaccional PostgreSQL. La operación comprueba los fondos disponibles y registra conjuntamente el débito, el crédito y la transferencia. Esta decisión describe exclusivamente el ledger heredado de demostración; USDC no se contabiliza en PostgreSQL y sus operaciones son on-chain.

**Justificación.** El driver DA01 (Consistencia) sigue siendo relevante para el ledger local `TST`. Un bloqueo en memoria no coordina varias instancias y no sustituye la atomicidad del almacenamiento. El caso histórico de 2014 demuestra el riesgo de no controlar operaciones concurrentes.

**Resultado.** La demo `TST` previene sobregiros, duplicaciones y movimientos parciales con transacciones y restricciones. No constituye custodia ni saldo de USDC.

---

### ADR003 - Estrategia de caché para consultas de saldos

**Decisión.** Incorporar caché para las consultas frecuentes de saldos.

**Justificación.** El driver DA02 (Rendimiento) exige tiempos de respuesta adecuados bajo alta concurrencia. Las consultas repetitivas pueden servirse desde una vista temporal de caché, reduciendo carga sin hacer del caché la fuente autoritativa del saldo ni usarlo para aprobar movimientos.

**Resultado.** La estrategia objetivo es una caché derivada para lecturas frecuentes; tecnología y política de invalidación por seleccionar. No está implementada en el backend actual. La validación de fondos y la contabilización se realizan contra PostgreSQL.

---

### ADR004 - Integración no custodial con wallet y RPC; compraventa P2P externa

**Decisión.** El usuario conecta una wallet EVM externa mediante Wagmi/Viem y firma mensajes y transacciones en esa wallet. El navegador consulta la red mediante RPC con fallback configurable. La compra/venta en PEN se limita a orientación y enlaces a marketplaces P2P externos; QuillaCoin no integra una pasarela, widget de compra, custodia ni liquidación P2P.

**Justificación.** El control de claves y aprobación de transacciones permanece en el usuario. Separar el RPC, la wallet y los sitios P2P de la lógica del backend evita que QuillaCoin reciba credenciales de firma o datos de pago. Los RPC públicos pueden tener límites y los marketplaces aplican sus propios términos.

**Resultado.** `@wagmi/core`, `@wagmi/connectors` y Viem quedan configurados en el frontend con Polygon Amoy y fallback RPC. El backend usa Viem para verificar firmas de mensajes de vinculación. La interfaz completa de wallet, lecturas/escrituras on-chain y los enlaces P2P aún no están implementados. Los RPC definitivos, cuotas y condiciones de marketplaces deben validarse antes de producción.

---

### ADR005 - API REST como mecanismo de comunicación

**Decisión.** Usar API REST como único mecanismo de comunicación entre el frontend y el backend.

**Justificación.** La restricción RC03 (API REST) lo exige. Además, REST es un estándar ampliamente soportado y permite desacoplar el frontend del backend.

**Resultado.** Contratos REST entre frontend y backend.

---

### ADR006 - Clean Architecture como enfoque interno

**Decisión.** Aplicar los principios de Clean Architecture para organizar internamente el código.

**Justificación.** El driver DA06 (Mantenibilidad) exige que las reglas de negocio estén aisladas de los detalles tecnológicos. Clean Architecture garantiza esa separación mediante la regla de dependencias hacia el dominio.

**Resultado.** Clean Architecture es el enfoque objetivo. La implementación actual separa API y módulos, pero aún concentra SQL y parte de la orquestación en servicios; falta completar la separación de Presentación, Aplicación, Dominio e Infraestructura.

---

### ADR007 - Modelo no custodial: wallets externas y USDC on-chain

**Estado.** Aceptada como dirección de producto para el MVP. La implementación es parcial y no habilita todavía operaciones con USDC mainnet.

**Decisión.** El usuario conecta y controla una wallet EVM externa. QuillaCoin conserva su autenticación propia, vincula direcciones mediante un desafío de firma autenticado, de un solo uso y con expiración, y no guarda claves privadas ni firma transacciones. El alcance inicial de desarrollo es Polygon Amoy (`80002`). Polygon PoS mainnet (`137`) es una red separada; el USDC nativo de mainnet es `0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359` y no es un contrato de Amoy. No se debe habilitar mainnet hasta aprobarlo y validar controles, RPC, seguridad y obligaciones aplicables.

Las acciones de producto son **Recibir USDC** (mostrar dirección pública/QR) y **Enviar USDC** (preparar una transacción y requerir firma explícita del usuario). La lectura y liquidación de USDC ocurren en Polygon; PostgreSQL no lleva saldos USDC ni puede revertir una transacción confirmada. Las transferencias no son movimientos internos instantáneos. `TST` y sus tablas actuales siguen intactos como demostración aislada y no representan fondos reales.

La compraventa con PEN se realiza fuera de QuillaCoin mediante un marketplace P2P elegido por el usuario. QuillaCoin no procesa pagos, no garantiza que Yape, Plin, BCP o Interbank estén disponibles ni que una operación tenga comisión cero. Las verificaciones, tarifas, disputas y condiciones del marketplace pertenecen a ese tercero.

**Drivers.** DA03 (Seguridad), DA04 (Servicios externos) y DA07 (Custodia y autoridad sobre activos).

**Justificación.** Mantener las claves bajo control del usuario reduce la custodia técnica asumida por QuillaCoin y hace explícito quién autoriza cada movimiento. La arquitectura debe separar los metadatos de aplicación del estado on-chain y evitar promesas de recuperación, disponibilidad o costo que dependan de wallets, RPC, red o terceros.

**Consecuencias y restricciones.**

- Los endpoints de vinculación requieren JWT; el desafío queda ligado a usuario, dirección, red, dominio y expiración, se bloquea durante la verificación y se consume en la misma transacción que registra la wallet.
- La verificación inicial con `viem.verifyMessage` cubre firmas EOA. Las wallets de contrato que requieran EIP-1271 necesitan soporte y pruebas específicas.
- La configuración Amoy permite RPC fallback; URL de RPC en el navegador no debe contener secretos. Los límites de RPC, gas POL y cargos de terceros no se pueden prometer como cero.
- Los datos `user_wallets`, `saved_addresses` y `onchain_transactions` son metadatos; la red y el contrato determinan balances y confirmaciones.
- El frontend actual todavía muestra `TST`; conectar una wallet, leer USDC, recibir, enviar y mostrar historial on-chain siguen pendientes.
- El acceso a mainnet, el contrato de USDC, la experiencia de confirmación, límites y tarifas requiere pruebas, revisión operativa y legal/regulatoria en Perú.

---

### ADR008 - Asistencia conversacional y análisis de riesgo desacoplado

**Estado.** Aceptada e implementada en el backend y frontend. Se usa PostgreSQL Outbox y adaptadores Fake/Groq. No se persiste historial conversacional. La política de retención de métricas y evaluaciones requiere definición operativa.

**Decisión.** QuillaCoin ofrece un chat informativo mediante el backend y análisis asíncrono de señales de operaciones. El chat responde preguntas generales sobre el producto y no consulta datos de cuenta. No ejecuta transferencias, compras, retiros ni acciones administrativas.

Para análisis de riesgo, los eventos de negocio se escriben en un outbox durable dentro de la misma transacción que confirma el movimiento correspondiente. Un worker los reclama y procesa fuera de la ruta HTTP mediante un adaptador configurable. La salida genera una sugerencia no vinculante, no una decisión financiera o de seguridad. El worker no cambia saldos ni estados de transacciones.

**Drivers.** DA08 (Análisis asíncrono), DA09 (Uso responsable de IA) y DA10 (Calidad del análisis).

**Justificación.** La generación de texto y los modelos externos tienen latencia, errores y resultados probabilísticos. Separarlos evita que una falla externa afecte la consistencia del libro, mientras que el outbox permite reintentar el análisis sin perder eventos confirmados.

**Consecuencias y restricciones.**

- La transferencia no espera al proveedor de IA. El evento debe ser durable, identificable y procesado de forma idempotente; los fallos deben reintentarse y quedar observables para su recuperación.
- La falta temporal del proveedor puede retrasar alertas, pero no alterar el resultado ya confirmado ni impedir las operaciones financieras.
- El modelo solo recibe señales minimizadas y autorizadas; no se envían credenciales, secretos ni información personal innecesaria. Deben evaluarse las condiciones de uso, retención y tratamiento de datos del proveedor antes de integrarlo.
- Las respuestas y puntuaciones deben conservar la referencia del evento y la versión de reglas/modelo. Una alerta no equivale a fraude confirmado.
- Solo un administrador autorizado puede revisar y resolver alertas. Cualquier suspensión o restricción se ejecuta mediante una acción separada, explícita y auditada; la IA no congela cuentas ni bloquea operaciones.
- El chat no es fuente de verdad ni canal para ejecutar transacciones. Si el proveedor no está disponible, se informa el fallo y se mantienen independientes las funciones principales.
- El worker reclama eventos pendientes directamente desde el outbox; un broker externo solo se añade si los requisitos de escala lo justifican. Los reintentos y eventos agotados quedan identificados en base de datos y requieren recuperación operativa.
- Los umbrales de calidad, el historial conversacional y las políticas de retención quedan por definir antes de implementar. Los resultados se evalúan con datos etiquetados y no se presentan como detección cierta de fraude.
- El contrato técnico y la secuencia de integración se detallan en [Diseño de integración de IA](../03-diseño-de-software/diseño-interno/diseño-integracion-ia.md).

---

### ADR009 - Autenticación de API con JWT y refresh rotatorio

**Estado.** Aceptada para el backend inicial. Verificación de correo, recuperación de contraseña, expiración exacta y política de bloqueo por intentos requieren especificación antes de implementar esas funciones.

**Decisión.** Los usuarios se registran e inician sesión con correo y contraseña. La contraseña se almacena únicamente como hash Argon2id con parámetros vigentes y configurables. La API emite un JWT de acceso de vida corta para las llamadas autenticadas y renueva la sesión mediante refresh token rotatorio en cookie `HttpOnly`, `Secure` y con `SameSite` apropiado. Los refresh tokens se almacenan en forma de hash para permitir rotación, revocación y cierre de sesión.

El JWT de acceso se envía en el encabezado `Authorization: Bearer <access_token>` y el frontend lo mantiene solo en memoria; no se guarda en `localStorage`. Las rutas que reciben el refresh token mediante cookie aplican protección CSRF adecuada al diseño de origen/CORS.

**Justificación.** La SPA puede consumir la API REST mediante tokens sin mantener una sesión de servidor para cada petición, mientras que la rotación y revocación limitan la exposición de sesiones largas.

**Consecuencias.**

- Los endpoints mínimos son `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `POST /api/v1/auth/refresh`, `POST /api/v1/auth/logout` y `GET /api/v1/auth/me`.
- La identidad del usuario se obtiene del JWT validado por middleware; nunca se acepta un `userId` de origen financiero desde el cliente.
- Refresh tokens usados o revocados no pueden volver a utilizarse; la rotación debe detectar reutilización y revocar la sesión/token family correspondiente.
- Las respuestas de autenticación no deben revelar si un correo registrado existe, y se aplican límites a intentos de inicio de sesión.

---

### ADR010 - PostgreSQL para autenticación, wallets vinculadas y ledger legacy `TST`

**Estado.** Aceptada para el backend existente y la persistencia de metadatos. Hosting, copias de seguridad y operación de PostgreSQL siguen pendientes.

**Decisión.** PostgreSQL almacena usuarios, sesiones, wallets vinculadas, desafíos, direcciones guardadas y metadatos de transacciones on-chain. El esquema anterior de cuentas, doble partida e idempotencia se conserva para `TST`, un activo local simulado. No se crea un libro interno ni una proyección de saldo para USDC; su saldo y liquidación se consultan en Polygon.

La migración `002_external_wallets.sql` es aditiva: crea `user_wallets`, `wallet_nonces`, `saved_addresses` y `onchain_transactions` sin alterar la migración `001` ni el ledger `TST`. Los datos guardados no contienen claves privadas ni son autoridad sobre el estado de Polygon.

**Contrato HTTP legacy de `TST`.**

- El endpoint legado `POST /api/v1/transferencias` opera sobre `TST` dentro de pruebas locales; no es una transferencia de USDC ni una capacidad de producción.
- Se conservan las garantías de atomicidad e idempotencia del esquema `001` para validar el ejemplo contable.
- La autoridad de saldo USDC es el contrato on-chain de la red activa. Un dato almacenado localmente debe enlazarse a red, contrato y hash de transacción y mostrarse como observación, no como saldo conciliado.
- La migración `002_external_wallets.sql` es aditiva y no cambia `assets`, `accounts`, `transfers` o `ledger_entries`.
