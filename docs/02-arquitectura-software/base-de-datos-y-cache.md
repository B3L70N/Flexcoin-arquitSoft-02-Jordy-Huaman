# Persistencia y estrategia de caché

## PostgreSQL

PostgreSQL guarda cuentas, refresh tokens, desafíos de firma, direcciones, metadatos de transacciones, ledger de demostración `TST`, outbox, notificaciones y evaluaciones de IA. No es fuente autoritativa de saldos USDC ni sustituye Polygon.

### Transacciones, índices y concurrencia

- La creación de una transferencia TST y su evento outbox ocurre en una transacción. La atomicidad ACID evita que se persista el movimiento sin el evento asociado, o viceversa.
- El registro/actualización de metadatos on-chain y evento de outbox comparten transacción DB. Los registros son idempotentes por red/hash y estados avanzan desde pendiente.
- El worker selecciona filas disponibles con `FOR UPDATE SKIP LOCKED`, registra lease `locked_until` y agenda `next_retry_at`. Esto permite varios workers sin procesar a la vez la misma fila, dentro de la transacción de reclamo.
- El outbox usa un índice parcial para eventos sin procesar/no terminales, ordenado por próximo reintento y creación. `user_notifications` tiene índice parcial `(user_id, created_at DESC)` para no leídas y restricción única por usuario/evento/tipo. `ai_risk_assessments` tiene índice parcial por fecha para revisiones pendientes y unicidad por evento/versión.
- Las tablas de wallets y direcciones restringen propiedad con `user_id`; índices y restricciones de unicidad protegen duplicados. El detalle vigente está en `tegnologias/backend/migrations/`.

### Pool y conexiones

`pg.Pool` usa máximo 10 conexiones por proceso, `idleTimeoutMillis=30000` y `connectionTimeoutMillis=5000`. La suma del máximo de conexiones de todas las instancias API, workers y migraciones debe quedar bajo el límite de Neon. El pool no crea un único límite global. `DATABASE_SSL=true` activa TLS con verificación del certificado; en Neon usa su cadena de conexión SSL.

## Caché y lecturas

| Nivel | Estado real | Comportamiento |
|---|---|---|
| Navegador, RPC | Implementado en el cliente | Wagmi/Viem lee Polygon desde RPC configurables con fallback. El RPC puede mantener cachés internas; QuillaCoin no controla su consistencia. La cadena sigue siendo autoridad. |
| Cache de aplicación/API | No implementado | No hay Redis ni caché local de balances. Endpoints privados consultan estado actualizado. No reutilizar respuesta de otro usuario. |
| HTTP | No implementado para API | No hay política explícita de `Cache-Control` para respuestas REST. Las consultas autenticadas deben tratarse como privadas; definir `no-store` antes de publicar cache HTTP general. |
| CDN/Cloudflare | Vercel para frontend estático; Cloudflare futuro | Vercel distribuye assets del frontend. No se cachean respuestas privadas de API en CDN. Cloudflare se contempla solo como opción futura de borde/protección DNS/CDN, sin configuración actual. |

Antes de añadir caché de saldo, definir TTL corto, clave por dirección+chainId+contrato, invalidación tras envío y señal de antigüedad/error RPC. Nunca presentar datos cacheados como confirmación de transacción.
