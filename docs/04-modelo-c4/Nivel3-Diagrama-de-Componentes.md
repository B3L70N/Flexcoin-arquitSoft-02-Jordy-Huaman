# Nivel 3 · Diagrama de componentes

> **Proyecto:** QuillaCoin · **Contenedor detallado:** API QuillaCoin<br>
> **Modelo:** C4 · Nivel 3 de 4 · **Versión:** 1.1

## 1. Objetivo

Mostrar los componentes de la API y sus límites respecto de la wallet externa, Polygon y el ledger de demostración `TST`.

> **Estado:** autenticación, `TST` y la vinculación inicial de wallets forman parte del backend. La conexión visual, lectura/envío USDC, direcciones guardadas e historial on-chain todavía no están implementados. Clean Architecture completa permanece pendiente.

## 2. Diagrama

```mermaid
flowchart TB
    WebApp["Frontend<br/>Vite + Wagmi/Viem"]
    Wallet["Wallet del usuario<br/>claves y firma"]
    RPC["RPC Polygon<br/>Amoy activo"]
    Polygon["Polygon"]

    subgraph API ["API QuillaCoin [Node.js + Express]"]
        APIRest["Rutas REST y middleware<br/>JWT, validación y errores"]
        Auth["Auth<br/>registro, login y sesión"]
        Wallets["Wallets<br/>nonce, verifyMessage y listado"]
        Saved["Direcciones guardadas<br/>pendiente"]
        Onchain["Metadatos on-chain<br/>pendiente"]
        Legacy["Saldos/transferencias TST<br/>ledger demo"]
    end

    DB[("PostgreSQL<br/>users, wallet_nonces, user_wallets,<br/>saved_addresses, onchain_transactions,<br/>ledger TST legacy")]

    WebApp -->|HTTPS/JSON + JWT| APIRest
    APIRest --> Auth
    APIRest --> Wallets
    APIRest --> Saved
    APIRest --> Onchain
    APIRest --> Legacy
    Auth --> DB
    Wallets -->|transacción atómica| DB
    Saved -.-> DB
    Onchain -.-> DB
    Legacy --> DB
    WebApp -->|solicita firma| Wallet
    Wallet -->|firma/transacción aprobada| RPC
    WebApp -->|lecturas y transacción firmada| RPC
    RPC --> Polygon
```

## 3. Componentes

| Componente | Responsabilidad | Ubicación/estado |
|---|---|---|
| API REST | Rutas `/api/v1`, middleware, validación y errores | Implementado en `tegnologias/backend/src/app.ts` |
| Auth | Registro, login, refresh y perfil | Parcial en `src/modules/auth/` |
| Wallets | Crear desafío y verificar firma EOA, listar direcciones del usuario | `src/modules/wallets/`; migración `002`; pruebas PostgreSQL `_test` aprobadas |
| Direcciones guardadas | CRUD de destinatarios externos ligados a usuario/red | API y flujo de frontend implementados |
| On-chain | Índice/metadatos de transacciones, sin autoridad sobre fondos | API e historial de frontend implementados; recibos no verificados independientemente por backend |
| Saldos/transferencias `TST` | Demostración local de doble partida e idempotencia | Implementado en `src/modules/balances/` y `src/modules/transfers/`; no es USDC |
| Frontend wallet client | Conectar wallet, leer balance y enviar con firma del usuario | Implementado; pruebas reportadas en Amoy y lectura en Polygon mainnet |
| IA/notificaciones/worker | Asistencia, procesamiento de outbox y alertas no vinculantes | Implementados; la evaluación AC10 y la revisión administrativa siguen pendientes |

## 4. Flujo de vinculación

1. El usuario inicia sesión y envía `POST /api/v1/wallets/nonce` con dirección y `chainId`.
2. El middleware toma el usuario del JWT; la API no acepta un ID de usuario del body. Solo la red configurada está habilitada.
3. La API genera un mensaje con dominio, URI, dirección, red, nonce aleatorio y expiración; persiste el desafío.
4. El frontend solicita a la wallet que firme el mensaje. La clave permanece en la wallet y el usuario confirma la firma.
5. El cliente envía `challengeId` y firma a `POST /api/v1/wallets/verify`.
6. La API bloquea el desafío, verifica la firma con `viem.verifyMessage`, registra la dirección y consume el desafío en una transacción PostgreSQL.
7. El endpoint `GET /api/v1/wallets` devuelve solo las direcciones asociadas al usuario del JWT.

Firmas inválidas no consumen el desafío; una firma válida consume su nonce incluso si la wallet ya está asociada a otra cuenta. El soporte inicial es para EOA; wallets de contrato que requieran EIP-1271 quedan pendientes.

## 5. Límites de integración

| Componente | Destino | Descripción |
|---|---|---|
| Frontend | Wallet externa | Solicita firma explícita; nunca obtiene la clave privada |
| Frontend | RPC Polygon | Lee estado y envía transacciones firmadas; usa fallback configurable |
| API | PostgreSQL | Persiste desafíos y metadatos; no mantiene saldos USDC |
| Frontend | Marketplace P2P | Enlace/guía futura; negociación y pago fuera de QuillaCoin |
| Ledger legacy | PostgreSQL | Solo prueba `TST`, sin relación con USDC on-chain |

## 6. Reglas de diseño

| # | Regla | Motivo |
|---|---|---|
| 1 | No aceptar ni guardar claves privadas, seed phrases o material de firma | El usuario conserva custodia y autoridad |
| 2 | Derivar el usuario exclusivamente del JWT validado | Evita vincular wallets a una identidad arbitraria del cliente |
| 3 | Ligar el desafío a dominio, URI, dirección, red, expiración y usuario | Mitiga replay y uso cruzado de mensajes |
| 4 | Consumir desafíos de forma atómica y única | Evita reutilización concurrente |
| 5 | No presentar `TST` como saldo USDC | Mantiene separado el ledger demo del estado on-chain |
| 6 | No tratar datos locales como autoridad de la cadena | La red y contrato activo determinan saldo/liquidación |
| 7 | El asistente y el análisis no firman ni ejecutan operaciones | Mantiene decisiones bajo control explícito del usuario |
