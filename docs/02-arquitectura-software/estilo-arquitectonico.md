# Estilo Arquitectónico

## Objetivo

Definir la estructura global de QuillaCoin y los límites entre su API, frontend, wallet externa y red Polygon.

## Estilo seleccionado

**Monolito modular para la API, frontend web separado y worker asíncrono.**

La API Node.js + Express agrupa módulos que pueden evolucionar de forma cohesionada. El frontend Vite se despliega por separado y se comunica con la API mediante REST. Las lecturas y transacciones on-chain se realizan desde el navegador mediante Wagmi/Viem, una wallet Web3 inyectada y RPC con fallback. La clave privada permanece bajo control del usuario. Un worker separado procesa notificaciones y señales de IA fuera de la ruta de firma y liquidación.

## Estado de implementación

El backend implementa autenticación, el activo simulado `TST`, vinculación de wallets, APIs para direcciones e historial on-chain, notificaciones, chat informativo y worker de análisis. El frontend permite conectar wallets, consultar USDC/POL, recibir y enviar transacciones firmadas, gestionar direcciones, consultar notificaciones e interactuar con el asistente. Las pruebas reportadas cubren Amoy y lectura de USDC en Polygon mainnet mediante Alchemy. El backend no verifica por sí mismo los recibos on-chain. Clean Architecture completa y caché siguen pendientes; la efectividad del análisis requiere validación con datos etiquetados.

## Justificación

| Driver | Respuesta arquitectónica |
|---|---|
| DA01 Consistencia | Las transacciones PostgreSQL protegen únicamente el ledger de prueba `TST`; la autoridad de USDC es Polygon. |
| DA02 Rendimiento | RPC configurable con fallback para lecturas; no asumir que RPC público tiene disponibilidad ilimitada. |
| DA03 Seguridad | JWT para la cuenta QuillaCoin; la firma de wallet es independiente y la clave privada no llega a la API. |
| DA04 Wallet y red externas | Wagmi/Viem, wallet EVM y RPC en el navegador; enlaces P2P no procesan pagos en QuillaCoin. |
| DA05 API REST | Contrato REST entre SPA y API para auth, vinculación y datos de aplicación. |
| DA06 Mantenibilidad | Módulos y capas explícitos; el backend actual todavía combina parte de la lógica y SQL. |
| DA08–DA10 IA | Análisis asíncrono con contexto minimizado y resultado no vinculante; no firma ni bloquea operaciones. |

## Capas y módulos

| Módulo/capa | Responsabilidad |
|---|---|
| Presentación | SPA Vite; login, wallet inyectada, consulta on-chain, recepción, envío firmado, historial, notificaciones y asistente. |
| API / autenticación | JWT, perfiles, validación y autorización de cuenta. |
| Wallets | Desafíos con expiración y verificación de firma EOA mediante `viem.verifyMessage`; no maneja claves. |
| Direcciones e historial | APIs para destinos guardados y metadatos on-chain; la red sigue siendo la autoridad del estado de las transacciones. |
| `TST` legacy | Saldo y transferencias simuladas en PostgreSQL, separadas de USDC. |
| Worker/IA | Proceso separado que consume outbox, publica notificaciones y persiste análisis minimizado; no está en la ruta crítica ni autoriza operaciones. |

## Organización por capas y patrones

La presentación HTTP vive en rutas Express y validadores; los servicios de módulo aplican orquestación y reglas; la persistencia se realiza con SQL mediante `pg`. La separación es modular, pero no una Clean Architecture estricta porque algunos servicios dependen directamente del pool. En IA, los puertos segregan chat y análisis, y los adaptadores `FakeAiAdapter`/`GroqAiAdapter` permiten cambiar proveedor sin alterar esos servicios (DIP/SRP). El outbox ofrece publicación confiable, `SKIP LOCKED` permite varios consumidores, y Wagmi/Viem aplica adapter y fallback RPC para lecturas. No existe todavía un Repository genérico que oculte PostgreSQL; se documenta como patrón parcial Service/Repository.

La especificación REST y Swagger UI se publican en `/api/docs`; la caché no se aplica a respuestas privadas de API. Véase [persistencia y estrategia de caché](base-de-datos-y-cache.md) y [SDD](../03-diseño-de-software/diseño-interno/especificaciones-sdd.md).

## Sistemas externos

| Sistema | Propósito |
|---|---|
| Wallet EVM del usuario | Conserva las claves y firma únicamente después de aprobación explícita |
| RPC Polygon | Lecturas y difusión de transacciones firmadas; fallback Amoy configurable |
| Polygon | Fuente del estado, balance y liquidación |
| Marketplace P2P | Negociación de terceros fuera de la plataforma, con términos propios |
| Notificaciones/IA | Notificaciones dentro de la aplicación y asistencia/análisis no vinculantes |

## Diagrama de dependencias

```mermaid
flowchart LR
    U[Usuario] --> WEB[Frontend Vite]
    WEB -->|REST + JWT| API[API Express modular]
    API --> AUTH[Auth QuillaCoin]
    API --> WL[Wallets: nonce y verifyMessage]
    API --> DB[(PostgreSQL: usuarios y metadatos)]
    API --> TST[Ledger local TST]
    TST --> DB
    WEB --> WALLET[Wallet externa]
    WALLET --> RPC[RPC Polygon con fallback]
    WEB --> RPC
    RPC --> CHAIN[Polygon]
    U --> P2P[Marketplace P2P externo]
    API -. futuro .-> AI[Worker/IA]
```

Polygon Amoy (`80002`) es la red de desarrollo activa. USDC nativo de Polygon mainnet (`137`, `0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359`) permanece separado y no se usa en Amoy. `TST` no es una representación del token.
