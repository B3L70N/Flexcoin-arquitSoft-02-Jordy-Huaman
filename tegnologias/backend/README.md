# QuillaCoin backend

## Estado de esta implementación

Este backend implementa autenticación, saldo/transferencias del activo simulado `TST`, vinculación de wallets externas y persistencia de direcciones e historial de transacciones USDC. QuillaCoin sigue un modelo no custodial: no recibe claves privadas ni lleva un saldo interno de USDC. Las transacciones se firman en la wallet del usuario; la API registra el hash y el estado informado por el cliente/RPC, pero no verifica independientemente recibos on-chain y esos estados no son una fuente financiera autoritativa.

La integración no conecta pasarelas PEN, custodios ni proveedores P2P. Completar estos flujos no habilita por sí solo un piloto con valor real; siguen siendo necesarios controles operativos, seguridad, observabilidad, recuperación y revisión legal/regulatoria aplicable.

## Requisitos

- Node.js 22 o superior
- Docker con el plugin Compose, o PostgreSQL 16 accesible

## Arranque local

```powershell
Copy-Item .env.example .env
docker compose up -d postgres
npm install
npm run migrate
npm run dev
```

La API escucha en `http://localhost:3000`; `GET /health` comprueba el proceso y `GET /ready` comprueba PostgreSQL. El activo `TST` de la migración es exclusivamente simulado, tiene cero decimales y no representa un activo negociable.

La especificación OpenAPI 3.0 y Swagger UI están disponibles en `GET /api/docs`; el documento YAML se sirve en `/api/docs/openapi.yaml`.

En otra terminal, inicia el worker local con `npm run dev:worker` para procesar notificaciones y análisis del outbox.

## Rutas iniciales

| Método | Ruta | Acceso |
|---|---|---|
| `POST` | `/api/v1/auth/register` | Público |
| `POST` | `/api/v1/auth/login` | Público, limitado por IP |
| `POST` | `/api/v1/auth/refresh` | Cookie de refresh + `Origin` permitido |
| `POST` | `/api/v1/auth/logout` | Cookie de refresh + `Origin` permitido |
| `GET` | `/api/v1/auth/me` | Bearer JWT |
| `GET` | `/api/v1/saldos` | Bearer JWT |
| `POST` | `/api/v1/transferencias` | Bearer JWT + `Idempotency-Key` |
| `GET` | `/api/v1/wallets` | Bearer JWT |
| `POST` | `/api/v1/wallets/nonce` | Bearer JWT |
| `POST` | `/api/v1/wallets/verify` | Bearer JWT |
| `GET` | `/api/v1/saved-addresses?chainId=137` | Bearer JWT |
| `POST` | `/api/v1/saved-addresses` | Bearer JWT |
| `DELETE` | `/api/v1/saved-addresses/:id` | Bearer JWT |
| `GET` | `/api/v1/onchain-transactions?chainId=137&limit=30` | Bearer JWT |
| `POST` | `/api/v1/onchain-transactions` | Bearer JWT |
| `GET` | `/api/v1/notifications?limit=30` | Bearer JWT |
| `PATCH` | `/api/v1/notifications/:id/read` | Bearer JWT |
| `POST` | `/api/v1/asistente/mensajes` | Bearer JWT, limitado por usuario/IP |

El cuerpo de transferencia es `{"destinoId":"<uuid>","activo":"TST","montoUnidades":"10"}`. Las cuentas nuevas tienen saldo cero; la función de fondeo no está implementada.

El registro `POST /api/v1/auth/register` acepta `{"name":"Nombre","email":"persona@ejemplo.com","password":"al menos 12 caracteres"}`. El nombre se guarda en la cuenta y, tras un registro exitoso, el frontend inicia sesión llamando a `/api/v1/auth/login`.

La vinculación se inicia con `{"address":"0x…","chainId":80002}` o `chainId:137` en `/api/v1/wallets/nonce`; la wallet firma el mensaje devuelto y el cliente envía `{"challengeId":"<uuid>","signature":"0x…"}` a `/api/v1/wallets/verify`. El usuario se determina del JWT. El desafío expira a los cinco minutos, se consume una sola vez y se verifica como firma EOA con `viem.verifyMessage`. No se guarda ninguna clave privada. Se admiten Polygon Amoy (`80002`) y Polygon PoS (`137`).

La libreta acepta `{ "label":"Mi wallet", "address":"0x…", "chainId":137 }`; cada fila pertenece al usuario autenticado y a una red específica. El historial acepta hashes ERC-20 USDC y verifica que la wallet correspondiente esté vinculada al usuario. Los registros son idempotentes por red/hash; los estados solo avanzan desde `PENDING` a `CONFIRMED` o `FAILED`.

El contrato de Polygon mainnet es fijo: `0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359`. Para Amoy, configura `POLYGON_AMOY_USDC_ADDRESS` con la dirección de un token de prueba ERC-20; mientras esté vacío, no se puede consultar ni registrar ese contrato como USDC. `POLYGON_CHAIN_ID` conserva `80002` como valor predeterminado para solicitudes que no indiquen red.

## Notificaciones y asistente

La migración `004_notifications_and_ai.sql` agrega leases y reintentos al outbox, además de `user_notifications` y `ai_risk_assessments`. La migración `005_recipient_onchain_history.sql` permite que el mismo hash tenga un registro por usuario, para conservar el movimiento de salida y el entrante. Si `toAddress` pertenece a otra wallet vinculada en la misma red, el registro del envío, el historial recibido y sus eventos Outbox se escriben atómicamente. El worker publica notificaciones internas y procesa eventos `TRANSFER_COMPLETED` con señales minimizadas. Las sugerencias de riesgo no son decisiones ni verificaciones de fraude.

El proceso web ejecuta el worker Outbox cada cinco segundos por defecto. Configura `ENABLE_INLINE_OUTBOX_WORKER=false` para desactivarlo, por ejemplo si se ejecuta un worker dedicado. También puedes iniciar el proceso separado:

```powershell
npm run start:worker
```

El chat acepta `{"mensaje":"¿Cómo consulto mis saldos?"}` y devuelve `requestId` y `respuesta`. No recibe datos de usuario del cliente, no accede a datos de cuenta y no tiene herramientas de firma. Si `AI_PROVIDER` no se define, desarrollo/pruebas usan `FakeAiAdapter` y producción selecciona Groq y requiere `GROQ_API_KEY`. También puedes configurar explícitamente `AI_PROVIDER=groq`. El valor inicial de `GROQ_MODEL` es `openai/gpt-oss-20b`. El backend evita enviar correos, tokens, frases semilla, claves privadas o contraseñas detectados en el mensaje. Revisa las condiciones de tratamiento del proveedor y limita el acceso a la clave.

El worker debe ejecutarse después de migrar la base y con las mismas variables de entorno. `OUTBOX_MAX_ATTEMPTS` limita reintentos; eventos agotados quedan en `terminal_status=DEAD` y deben inspeccionarse y recuperarse mediante operación controlada. RF13 usa notificaciones dentro de la aplicación, no correo ni push móvil.

## Verificación

```powershell
npm test
npm run build
npm run typecheck:test
```

Las pruebas de integración de transferencias y wallets usan una base PostgreSQL dedicada cuyo nombre termine en `_test`. Con Compose, créala y migra el esquema:

```powershell
docker compose exec -T postgres createdb -U quilla quillacoin_test
$env:DATABASE_URL='postgresql://quilla:quilla@localhost:5433/quillacoin_test'
npm run migrate
$env:RUN_DATABASE_TESTS='true'
npm test
```

La suite usa una base dedicada cuyo esquema puede eliminarse al finalizar. El entorno de pruebas debe tener un nombre terminado en `_test`.

Antes de usarlo, cambia `JWT_ACCESS_SECRET` y configura `APP_ORIGIN`. En producción detrás de un proxy HTTPS, configura `COOKIE_SECURE=true`, `DATABASE_SSL=true` y `TRUST_PROXY_HOPS=1` para Render. Producción falla al arrancar si no habilitas cookie segura y al menos un salto proxy. Para desarrollo local, `TRUST_PROXY_HOPS=0`. La clave de acceso y la contraseña de PostgreSQL del Compose son solo para desarrollo local.

## Imagen de producción

La imagen es multi-stage, ejecuta Node como usuario no privilegiado e incluye solo dependencias de producción y los artefactos compilados. No contiene archivos `.env`, dependencias de desarrollo ni resultados de carga.

Desde esta carpeta:

```powershell
docker build -t quillacoin-backend:local .
```

Configura las variables requeridas en el entorno del contenedor: `DATABASE_URL`, `JWT_ACCESS_SECRET`, `APP_ORIGIN`, `COOKIE_SECURE`, `DATABASE_SSL` y `POLYGON_CHAIN_ID`. `POLYGON_AMOY_USDC_ADDRESS` solo es necesario para los flujos de USDC de prueba en Amoy. Para desplegar, inyecta los secretos desde el gestor de secretos de la plataforma, configura `NODE_ENV=production` y `COOKIE_SECURE=true`, y conecta la aplicación a PostgreSQL mediante una red privada y TLS.

Las migraciones son un paso separado del arranque de la API. Ejecuta una sola instancia de la imagen como tarea de despliegue, con las mismas variables de entorno y conectividad a la base. Desde un contenedor, `localhost` apunta al propio contenedor, no al host ni a otro servicio. Para la base local de Compose en Docker Desktop, usa `host.docker.internal` y el puerto publicado `5433`; en despliegue usa el hostname privado de la base administrada.

```powershell
docker run --rm --env-file .env `
  -e DATABASE_URL=postgresql://quilla:quilla@host.docker.internal:5433/quillacoin `
  quillacoin-backend:local node dist/scripts/migrate.js
```

Después inicia el servicio:

```powershell
docker run --rm -p 3000:3000 --env-file .env quillacoin-backend:local
```

`/health` se usa como healthcheck del contenedor y `/ready` comprueba la conexión a PostgreSQL. Estos comandos ilustran el ciclo de ejecución; una base local en Compose debe ser accesible desde la red del contenedor, y los valores de desarrollo del `.env.example` no son secretos aptos para producción.

## Integración continua

`.github/workflows/backend-ci.yml` ejecuta en cada push y pull request: instalación reproducible, migraciones y pruebas contra PostgreSQL 16, build, typecheck de pruebas y build de la imagen. El pipeline no publica la imagen ni despliega a producción.
