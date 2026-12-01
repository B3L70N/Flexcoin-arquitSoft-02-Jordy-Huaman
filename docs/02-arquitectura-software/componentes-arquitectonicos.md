# Componentes arquitectónicos

## Objetivo

Mostrar los componentes principales de QuillaCoin y distinguir el backend de la wallet, la red y el marketplace externo.

## Diagrama

```mermaid
flowchart TB
    User["Usuario"]
    Wallet["Wallet externa<br/>claves y firma"]
    P2P["Marketplace P2P<br/>externo"]

    subgraph App ["QuillaCoin"]
        Web["Frontend Vite<br/>Wagmi/Viem configurado"]
        API["API Express<br/>JWT y rutas"]
        Auth["Auth"]
        WalletModule["Wallets<br/>nonce / verifyMessage"]
        Saved["Direcciones guardadas<br/>API y UI"]
        Onchain["Historial/metadatos<br/>API y UI"]
        TST["Balance/transferencia TST<br/>demo legacy"]
        DB[("PostgreSQL<br/>usuarios, wallets, desafíos,<br/>metadatos y TST")]
    end

    RPC["RPC Polygon<br/>fallback configurable"]
    Polygon["Polygon Amoy<br/>80002"]

    User --> Web
    Web -->|HTTPS/JSON + JWT| API
    API --> Auth
    API --> WalletModule
    API --> Saved
    API --> Onchain
    API --> TST
    Auth --> DB
    WalletModule --> DB
    Saved -.-> DB
    Onchain -.-> DB
    TST --> DB
    Web -->|firma solicitada| Wallet
    Wallet -->|transacción aprobada| RPC
    Web --> RPC
    RPC --> Polygon
    User --> P2P
```

## Componentes y estado

| Componente | Responsabilidad | Estado |
|---|---|---|
| Frontend | Login, wallet inyectada, consulta y envío on-chain, libreta, historial, notificaciones y asistente | MVP implementado; pruebas de red reportadas |
| API/Auth | Sesiones QuillaCoin y autorización | Implementado; requiere configuración segura de despliegue |
| Wallets | Desafío de un solo uso, firma EOA y vínculo por usuario JWT | Endpoints y migración inicial incorporados |
| Direcciones guardadas | Etiquetas y destinos externos | Tabla, API y UI implementadas |
| Metadatos on-chain | Historial consultable por red/hash | Tabla, API y UI implementadas; estado es observación del cliente/RPC |
| `TST` | Demostración local de balances y transferencias | Implementado; separado de USDC |
| RPC/Polygon | Lectura de red y transacciones autorizadas por wallet | Amoy y Polygon PoS configurados; reportes de pruebas disponibles |
| Marketplace P2P | Compra/venta entre usuarios externos | Enlaces disponibles; pagos y negociación no se integran |
| IA/notificaciones | Asistencia informativa, procesamiento de outbox y centro de avisos | Implementados; AC10 y revisión administrativa pendientes |

QuillaCoin no contiene pasarela de pago ni custodio. El contrato de USDC nativo de Polygon PoS (`0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359`) corresponde a chain ID `137`, no a Amoy. El ledger `TST` no representa fondos de ningún token.
