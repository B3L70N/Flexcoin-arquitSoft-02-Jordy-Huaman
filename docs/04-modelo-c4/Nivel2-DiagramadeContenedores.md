# Nivel 2 · Diagrama de contenedores

> **Proyecto:** QuillaCoin<br>
> **Modelo:** C4 · Nivel 2 de 4 · **Versión:** 1.1

## 1. Objetivo

Mostrar las aplicaciones y almacenes de datos de QuillaCoin y cómo se conectan con las wallets y servicios externos en el modelo no custodial.

> La vista combina arquitectura objetivo y estado parcial. La API actual implementa autenticación, `TST` y vinculación inicial de wallets. La interfaz Wagmi/Viem está configurada, pero todavía no implementa los flujos completos de USDC.

## 2. Diagrama

```mermaid
flowchart TB
    Usuario["Usuario"]
    Wallet["Wallet externa<br/>[Extensión/app del usuario]"]

    subgraph QuillaCoin ["QuillaCoin [Sistema de software]"]
        WebApp["Frontend web<br/>[HTML/CSS/JS + Vite]<br/>Login y futura UX on-chain"]
        API["API QuillaCoin<br/>[Node.js + Express]<br/>Auth, vinculación y API"]
        DB[("PostgreSQL<br/>Usuarios, desafíos, wallets, direcciones y metadatos;<br/>ledger TST solo de demostración")]
        Worker["Worker de outbox<br/>[Proceso separado]<br/>No participa en firmas"]
    end

    RPC["RPC Polygon<br/>[Proveedor configurable con fallback]"]
    Polygon["Polygon<br/>Amoy 80002; mainnet 137 separada"]
    P2P["Marketplace P2P<br/>[Tercero]"]
    IA["Proveedor IA configurable"]

    Usuario -->|HTTPS| WebApp
    WebApp -->|HTTPS/JSON, JWT| API
    API -->|SQL/TCP| DB
    WebApp -->|Solicitud de firma; no recibe clave| Wallet
    Wallet -->|Firma/transacción aprobada| RPC
    WebApp -->|Lecturas y envío firmado| RPC
    RPC --> Polygon
    Usuario -->|Navegación directa| P2P
    Worker -.-> IA
    DB -.-> Worker

    style WebApp fill:#2e86de,stroke:#1b4f72,color:#ffffff
    style API fill:#2e86de,stroke:#1b4f72,color:#ffffff
    style DB fill:#d5dbdb,stroke:#566573,color:#000000
    style Wallet fill:#bdc3c7,stroke:#2c3e50,color:#000000
    style RPC fill:#bdc3c7,stroke:#2c3e50,color:#000000
    style Polygon fill:#bdc3c7,stroke:#2c3e50,color:#000000
    style P2P fill:#bdc3c7,stroke:#2c3e50,color:#000000
```

## 3. Contenedores

| Contenedor | Tecnología | Responsabilidad | Datos |
|---|---|---|---|
| Frontend web | HTML/CSS/JavaScript, Vite, Wagmi y Viem | Login; preparación de conexión a wallet y RPC. Las operaciones futuras requieren aprobación de la wallet del usuario. | Estado de UI y token de acceso solo en memoria |
| API QuillaCoin | Node.js + Express | Autenticación, desafíos y verificación de firmas, vínculo de dirección y endpoints de aplicación | No almacena claves privadas ni mantiene saldo USDC |
| PostgreSQL | PostgreSQL | Usuarios, desafíos, wallets vinculadas, destinos guardados y metadatos on-chain | Ledger `TST` separado y simulado; no autoritativo para USDC |
| Worker de outbox | Proceso separado | Notificaciones y análisis posterior, fuera de la ruta financiera | Señales minimizadas y notificaciones no vinculantes |

## 4. Relaciones

| Origen | Destino | Descripción | Protocolo |
|---|---|---|---|
| Usuario | Frontend | Usa el servicio | HTTPS |
| Frontend | API | Login, JWT, desafío, verificación y datos privados | HTTPS/JSON |
| API | PostgreSQL | Persiste cuentas y metadatos | PostgreSQL/TCP |
| Frontend | Wallet externa | Solicita firmas; la wallet presenta detalles al usuario | Proveedor del navegador |
| Wallet / Frontend | RPC Polygon | Consulta la red y transmite solo transacciones firmadas | JSON-RPC/HTTPS |
| RPC | Polygon | Lectura y difusión de transacciones | Protocolo de red |
| Usuario | Marketplace P2P | Compra/venta negociada por fuera | Web del tercero |

## 5. Seguridad y límites

- El JWT autentica la cuenta QuillaCoin, no sustituye la aprobación de la wallet.
- El backend recibe una firma de mensaje para vincular dirección, nunca una seed phrase o clave privada.
- El frontend activa Amoy (`80002`). El USDC nativo de Polygon mainnet (`137`) está parametrizado por separado y no se usa en Amoy.
- RPC fallback mejora resiliencia, pero no garantiza servicio gratuito ni ilimitado. Las variables `VITE_*` son públicas y no deben contener secretos.
- PostgreSQL puede guardar el hash, estado y metadatos de una operación; la red es autoridad de balance y confirmación.
- El P2P, los medios de pago, el precio, las tarifas y las disputas son responsabilidad del usuario y del marketplace.
- `TST` es el único saldo en el ledger legado; no se mezcla con token, dirección o transacción USDC.

La compra/venta integrada, custodia, pagos en PEN, depósitos y retiros de servidor están fuera del modelo aprobado. La IA, caché y notificaciones no intervienen en una firma ni en la liquidación. La efectividad del análisis de riesgo todavía requiere evaluación con datos etiquetados.
