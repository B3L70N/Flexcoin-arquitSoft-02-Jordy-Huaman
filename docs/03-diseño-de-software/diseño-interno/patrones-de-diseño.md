# Patrones de diseño

## Objetivo

Documentar los patrones de diseño aplicados en el backend de QuillaCoin, indicando dónde se usan, qué problema resuelven y con qué tecnología se implementan, para que el equipo programe de forma uniforme.

## Contexto

- **Estilo:** monolito modular (Node.js + Express).
- **Enfoque interno:** Clean Architecture.
- **Base:** diagrama de componentes (C4 nivel 3).

## Patrones del diseño objetivo y estado actual

El backend es una implementación parcial. La tabla distingue patrones que ya aparecen en el código de los que siguen siendo decisiones objetivo; no implica que todos estén implementados.

| Patrón | Dónde se usa | Problema que resuelve | Implementación objetivo | Estado en el backend |
|---|---|---|---|---|
| Adapter / Fallback RPC | Wallet y RPC Polygon desde el navegador | Aislar el proveedor inyectado y continuar lecturas si falla el RPC primario | Wagmi/Viem `injected()` y transporte fallback | Implementado en frontend; no implica WalletConnect por QR |
| Challenge de un solo uso | Vinculación de wallets | Evitar vincular una dirección sin control de firma y limitar replay | Nonce aleatorio, mensaje ligado a usuario/red/dominio/expiración y consumo atómico | Implementado inicialmente con PostgreSQL y `viem.verifyMessage`; validar integración |
| Enlace externo | Acceso a marketplace P2P | Mantener compra/venta fuera de la aplicación | Navegación a un marketplace elegido | Pendiente; no se integra pago, cotización ni liquidación |
| Repository | Módulos → almacenamiento transaccional | Evitar acoplar reglas y casos de uso a PostgreSQL | Puerto de repositorio y adaptador PostgreSQL | Parcial/pendiente; `transfers.service.ts` contiene SQL y transacciones directamente |
| Decorator / caché | Consultas de saldos | Acelerar lecturas sin sustituir el origen autoritativo | Caché derivada con política de invalidación | No implementado |
| Transactional Outbox | Transferencias y cambios de estado → notificación/análisis | Persistir evento junto a cambio en PostgreSQL | Tabla, worker con `SKIP LOCKED`, leases, backoff y claves únicas | Implementado; AC10 sigue pendiente |
| Consumer idempotente | Worker de análisis/notificaciones | Tolerar reentregas sin duplicar el efecto lógico | Unicidad por usuario/evento/tipo y evento/versión | Implementado en persistencia de resultados |
| Adapter / Strategy | Chat y análisis → proveedor de IA | Aislar proveedor/modelo de los servicios | Puertos de chat/riesgo y adaptadores Fake/Groq | Implementado; Fake por defecto local y Groq configurable |
| Fallback RPC | Lecturas Polygon en navegador | Probar RPC alternativos ante error del primario | Transporte fallback configurado por red en Wagmi/Viem | Implementado para lecturas; disponibilidad depende de endpoints/cuotas |

## Cómo funciona cada patrón

| Patrón | En pocas palabras |
|---|---|
| Wallet y RPC | El frontend solicita la firma a la wallet externa; el RPC solo transporta la lectura o transacción firmada. QuillaCoin no obtiene claves ni opera como custodio. |
| Challenge de un solo uso | El backend genera un mensaje con usuario, dirección, red, dominio y expiración. Bloquea el desafío, verifica la firma y consume el nonce con el registro del vínculo. |
| Enlace externo | Presenta acceso a un tercero; pago, tarifas, verificación y disputas no se procesan en QuillaCoin. |
| Repository | En el diseño objetivo, el caso de uso solicita registrar un movimiento; el repositorio aplica débito, crédito y transferencia atómicamente. El servicio actual lo realiza directamente con SQL. |
| Decorator | Puede servir una vista temporal de lectura; el saldo disponible siempre se valida contra el libro autoritativo. |
| Transactional Outbox | El evento se guarda junto al cambio PostgreSQL. El worker lo reclama con lease y `FOR UPDATE SKIP LOCKED`, reintenta con backoff y marca fallos terminales. |
| Consumer idempotente | Restricciones únicas impiden duplicar alerta o evaluación para el mismo evento/versionado aunque el procesamiento se reintente. |
| Adapter | Chat/análisis dependen de puertos. `FakeAiAdapter` y `GroqAiAdapter` implementan resultados acotados; el resultado de riesgo es solo señal. |
| Fallback RPC | Wagmi/Viem usa configuración de endpoints alternativos para lecturas; no cambia la firma, que permanece en la wallet del usuario. |
| Repository / Service | Los servicios orquestan reglas y consultas PostgreSQL. La capa Service está presente; Repository como abstracción completa no, porque varios servicios importan `pool` y SQL directamente. |

## Beneficio

- Cambiar un RPC o conector no cambia el control de claves: las firmas permanecen en la wallet del usuario.
- PostgreSQL puede almacenar metadatos, pero no es autoridad del saldo USDC; `TST` conserva su ledger simulado independiente.
- La transferencia `TST` implementada registra movimientos y outbox en una transacción PostgreSQL; no representa liquidación on-chain.
- La IA queda fuera de la ruta de firma y liquidación. Su demora o fallo no autoriza ni revierte una transacción.
- La puntuación del modelo no confirma fraude ni produce suspensiones automáticas; las alertas requieren revisión autorizada y auditada.

## Patrones previstos para siguientes iteraciones

| Patrón | Dónde se aplicaría | Cuándo |
|---|---|---|
| Observer | Operaciones → Notificaciones | Al implementar las notificaciones de estado |
| Factory | Compras → Transferencias | Si crear la operación se vuelve complejo por validaciones cruzadas |
| Facade | Comunicación entre módulos | Cuando los módulos crezcan y necesiten una única puerta de entrada |
| Strategy | Selección/fallback de RPC | Cuando se formalicen métricas, cuotas y reglas de failover |
| Circuit Breaker | Llamadas del chat/worker al proveedor de IA | Si la integración requiere limitar fallos repetidos y recuperar el servicio de forma controlada |
