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
| Adapter | Pagos y retiros → proveedores externos | Aislar APIs de terceros y permitir sustituirlas | API REST del proveedor seleccionado | Pendiente; no hay integraciones de pagos/custodia |
| Repository | Módulos → almacenamiento transaccional | Evitar acoplar reglas y casos de uso a PostgreSQL | Puerto de repositorio y adaptador PostgreSQL | Parcial/pendiente; `transfers.service.ts` contiene SQL y transacciones directamente |
| Decorator / caché | Consultas de saldos | Acelerar lecturas sin sustituir el origen autoritativo | Caché derivada con política de invalidación | No implementado |
| Transactional Outbox | Transferencias → análisis asíncrono | Persistir el evento junto al movimiento | Tabla PostgreSQL insertada en la transacción financiera; worker reclama y reintenta | Parcial: tabla y escritura implementadas; worker, reintentos y análisis no implementados |
| Consumer idempotente | Worker de análisis de riesgo | Tolerar entregas repetidas sin duplicar alertas | Identificador único y persistencia idempotente | No implementado |
| Adapter / Strategy | Chat y análisis → proveedor de IA | Aislar al proveedor/modelo de los casos de uso | Puerto y adaptadores para API del proveedor | No implementado; proveedor por seleccionar |

## Cómo funciona cada patrón

| Patrón | En pocas palabras |
|---|---|
| Adapter | Traduce las operaciones de compra o retiro externo al contrato de un proveedor. Las transferencias entre usuarios no llaman a ese adaptador. |
| Repository | En el diseño objetivo, el caso de uso solicita registrar un movimiento; el repositorio aplica débito, crédito y transferencia atómicamente. El servicio actual lo realiza directamente con SQL. |
| Decorator | Puede servir una vista temporal de lectura; el saldo disponible siempre se valida contra el libro autoritativo. |
| Transactional Outbox | El evento se guarda junto con la transferencia en una sola transacción. El backend actual lo persiste, pero aún no hay worker que lo reclame/procese y reintente. |
| Consumer idempotente | El worker registra que procesó cada evento de modo que recibirlo otra vez no duplica el efecto lógico. |
| Adapter / Strategy | Los casos de uso dependen de un contrato, no de un proveedor específico de IA; el resultado sigue siendo una sugerencia. |

## Beneficio

- Cambiar la pasarela o el proveedor custodial afecta a su adaptador, no a las transferencias internas.
- La tecnología de caché se puede sustituir; no participa en la contabilización ni en la autorización de fondos.
- La transferencia implementada registra juntos movimientos, proyección de saldos y evento outbox en una transacción PostgreSQL; falta la conciliación operativa antes del piloto productivo con fondos reales.
- La IA queda fuera de la ruta crítica. Su demora puede postergar alertas, nunca alterar el resultado de una transferencia confirmada.
- La puntuación del modelo no confirma fraude ni produce suspensiones automáticas; las alertas requieren revisión autorizada y auditada.

## Patrones previstos para siguientes iteraciones

| Patrón | Dónde se aplicaría | Cuándo |
|---|---|---|
| Observer | Operaciones → Notificaciones | Al implementar las notificaciones de estado |
| Factory | Compras → Transferencias | Si crear la operación se vuelve complejo por validaciones cruzadas |
| Facade | Comunicación entre módulos | Cuando los módulos crezcan y necesiten una única puerta de entrada |
| Strategy | Adaptadores de pago y custodia | Cuando haya más de un proveedor que deba intercambiarse |
| Circuit Breaker | Llamadas del chat/worker al proveedor de IA | Si la integración requiere limitar fallos repetidos y recuperar el servicio de forma controlada |