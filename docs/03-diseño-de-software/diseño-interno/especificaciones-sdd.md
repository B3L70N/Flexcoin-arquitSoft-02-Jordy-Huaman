# Especificaciones de diseño (SDD)

## Alcance y estado

Esta especificación deriva los requisitos RF01–RF15 y AC01–AC10 a criterios comprobables y tareas técnicas. «Implementado» describe el código y las pruebas locales del repositorio; no implica despliegue productivo ni certificación de seguridad. La autoridad del USDC es Polygon, mientras que PostgreSQL guarda cuentas y metadatos. `TST` es un ledger de demostración separado.

## Requisitos funcionales

| ID | Criterio de aceptación (Dado / Cuando / Entonces) | Tareas técnicas y evidencia |
|---|---|---|
| RF01 | Dado un visitante con credenciales válidas, cuando registra e inicia sesión, entonces recibe un JWT breve y una cookie de refresh protegida; contraseña incorrecta no inicia sesión. | Argon2id, rotación y revocación de refresh, límites en registro/login, validación y tests de auth. Estado: implementado; producción requiere secretos/origen/cookie configurados. |
| RF02 | Dado un usuario autenticado, cuando solicita vincular una wallet EVM en Polygon admitida, entonces recibe un desafío de un solo uso ligado a cuenta, dirección, red, dominio y expiración. | `POST /wallets/nonce`, nonce aleatorio en PostgreSQL, TTL de cinco minutos. Implementado. |
| RF03 | Dado un desafío vigente, cuando el usuario firma y envía la firma, entonces la API verifica la firma y consume desafío y vínculo atómicamente; un replay falla. | `viem.verifyMessage`, identidad solo desde JWT, constraint de unicidad y transacción PostgreSQL. Implementado y probado. |
| RF04 | Dada una cuenta autenticada, cuando lista wallets, entonces recibe únicamente sus vínculos y no puede reclamar una dirección ya asociada a otra cuenta en la misma red. | Consulta filtrada por user_id, unicidad dirección/red y respuesta de lista. Implementado. |
| RF05 | Dado el navegador con una wallet Web3 inyectada, cuando el usuario conecta, entonces la UI muestra la dirección pública para recibir sin crear depósito interno. | Wagmi/Viem `injected()`, QR de recepción de dirección; no WalletConnect externo. Compatibilidad depende de wallet/navegador. Implementado. |
| RF06 | Dada una wallet conectada a Amoy o Polygon PoS, cuando consulta USDC, entonces ve saldo del contrato de la red activa y el identificador de red; fallo RPC se muestra como desconocido. | Contratos separados por chain ID, lecturas desde navegador por RPC. Probar dirección/token correcto por red. Implementado; pruebas reportadas en README. |
| RF07 | Dado monto y destino válidos, cuando prepara un envío, entonces la wallet externa muestra la transacción y solo la firma tras aprobación explícita; API nunca firma ni custodia. | Construcción de llamada ERC-20 en cliente, estimación de gas/saldo, solicitud al proveedor inyectado, POL para gas. Implementado. |
| RF08 | Dado un usuario y una red, cuando guarda/lista/elimina una dirección, entonces solo puede consultar o alterar sus filas de esa red. | `saved_addresses`, validación, filtros por usuario/red. Implementado. |
| RF09 | Dado un hash de transacción asociado a wallet vinculada, cuando registra o consulta historial, entonces ve hash, red, monto y estado observado sin tratar el dato como recibo verificado por backend. | API idempotente por chain/hash; outbox en cambio de estado. Implementado; recepción de estado reportada por cliente/RPC. |
| RF10 | Dado un usuario que solicita opciones P2P, cuando abre un enlace, entonces sale a un tercero y QuillaCoin no procesa pagos, ofertas ni disputas. | Enlaces informativos y descargos en UI. Implementado; terceros están fuera de control de QuillaCoin. |
| RF11 | Dado entorno de demostración aislado, cuando consulta o transfiere TST, entonces el ledger simulado aplica consistencia y nunca se presenta como USDC u operación on-chain. | Ledger PostgreSQL, transacción ACID, clave idempotente y pruebas de concurrencia. Implementado como demo. |
| RF12 | Dada una ruta privada, cuando recibe solicitud, entonces autentica JWT, autoriza por propietario, valida esquema y aplica límites pertinentes. | Middleware `authenticate`, Zod, ownership en SQL y rate limits en rutas sensibles. Implementado parcialmente; endurecimiento y revisión antes del piloto. |
| RF13 | Dado un cambio de estado persistido, cuando el worker procesa el evento, entonces crea una notificación interna idempotente visible solo al propietario y permite marcarla leída. | Transactional outbox, worker separado, `user_notifications`, GET y PATCH autenticados. Implementado; no incluye correo ni push móvil. |
| RF14 | Dado un usuario autenticado, cuando consulta sobre QuillaCoin, uso de wallet, Polygon, USDC, POL, seguridad o P2P, entonces recibe ayuda sin acceso a datos de cuenta, firma o ejecución. | `POST /asistente/mensajes`, prompt de alcance, filtro de datos sensibles, rate limit y adapter IA. Implementado; respuesta de proveedor puede fallar con 503. |
| RF15 | Dado evento elegible, cuando worker evalúa atributos minimizados, entonces persiste evaluación trazable y alerta informativa sin bloquear ni alterar operación; reintento no duplica resultado lógico. | Outbox con leases/backoff, `ai_risk_assessments`, clave única por evento/versión, resultado LOW/REVIEW. Implementado en flujo base; medición AC10 y revisión administrativa pendientes. |

## Atributos de calidad

| ID | Criterio de aceptación (Dado / Cuando / Entonces) | Tareas técnicas y evidencia |
|---|---|---|
| AC01 Rendimiento | Dada carga representativa, cuando llegan consultas/transacciones concurrentes, entonces p95 cumple el umbral que defina el piloto sin saturar el pool. | Medir p50/p95, carga k6 y ajustar pool/índices. Suite y presentación incluyen mediciones locales; falta objetivo operativo acordado. |
| AC02 Consistencia | Dadas operaciones concurrentes sobre un saldo TST, cuando se confirman, entonces no se sobregira ni se pierde actualización. | SQL transaccional, bloqueo/actualización condicional, constraints, idempotencia y pruebas de concurrencia. Implementado para ledger demo; USDC se liquida en Polygon. |
| AC03 Disponibilidad | Dada caída de una dependencia, cuando se consulta una ruta, entonces health/ready diferencia proceso de disponibilidad de DB y RPC dispone de fallback cliente configurado. | `/health`, `/ready`, fallback RPC del cliente y monitoreo de servicios. Implementación parcial; SLO/alertas y prueba de caos pendientes. |
| AC04 Escalabilidad | Dado aumento de peticiones y eventos, cuando se incrementan instancias, entonces consumidores pueden competir por trabajo sin reclamar un evento simultáneamente. | Servicio API sin estado local, PostgreSQL compartido, `SKIP LOCKED`, límites y escalado horizontal medido. El pool debe dimensionarse por réplicas. |
| AC05 Seguridad | Dado intento de acceso o abuso, cuando se ejecuta, entonces solo dueño autenticado accede a su dato y secretos no llegan al cliente. | JWT, cookies Secure/HttpOnly/SameSite, CORS, Helmet, rate limit, validación, TLS, rotación y revisión de dependencias. Endurecimiento operacional sigue requerido. |
| AC06 Mantenibilidad | Dado cambio aislado de proveedor o requisito, cuando se modifica, entonces rutas, reglas de servicio y adaptadores tienen responsabilidades identificables y cobertura. | Módulos por capacidad, SRP, puertos AI separados, typecheck/build/CI. Repositorios aún acoplados parcialmente a SQL/pool. |
| AC07 Resiliencia asíncrona | Dada indisponibilidad temporal del worker/proveedor, cuando se recupera, entonces eventos pendientes se reintentan y transferencia original no se revierte ni duplica efectos. | Lease `locked_until`, `next_retry_at`, intentos, backoff, estado terminal e idempotencia en una transacción. Implementado en flujo actual. |
| AC08 Privacidad | Dada consulta chat/análisis, cuando se envía al proveedor, entonces no se adjuntan secretos, identificadores de cuenta ni datos ajenos y se usa el mínimo contexto. | Filtro de chat, contexto de producto aprobado, atributos de análisis reducidos y proveedor configurable. Filtros textuales son defensa parcial; revisar política de retención del proveedor. |
| AC09 Supervisión | Dada evaluación emitida, cuando se consulta almacenamiento, entonces existe event_id, versión analizador/modelo, nivel y explicación; ninguna medida automática se ejecuta. | Tabla `ai_risk_assessments`, estado de revisión y notificación etiquetada no vinculante. Implementado sin interfaz de revisión administrativa. |
| AC10 Efectividad | Dado conjunto de casos etiquetados y versión del analizador, cuando se evalúa, entonces métricas y umbrales aprobados respaldan cualquier afirmación de rendimiento. | Crear dataset autorizado, protocolo y métricas (precisión/recall/calibración), evaluación antes de cambiar modelo/reglas. Pendiente; no afirmar detección confiable de fraude. |

## No objetivos y límites

- El backend no firma, custodia activos ni verifica de forma independiente recibos Polygon.
- El chat no obtiene saldos, historial, claves o identidad adicional del usuario.
- Las evaluaciones no son asesoría financiera, detección confirmada de fraude, bloqueo ni autorización.
- Esta especificación no reemplaza los requisitos operativos, jurídicos ni de seguridad para un piloto con fondos reales.
