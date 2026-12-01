# Nivel 1 · Diagrama de contexto del sistema

> **Proyecto:** QuillaCoin<br>
> **Modelo:** C4 · Nivel 1 de 4 · **Versión:** 1.1

## 1. Objetivo

Mostrar QuillaCoin, sus usuarios y los sistemas externos con los que interactúa en el modelo no custodial.

## 2. Diagrama

```mermaid
flowchart TB
    Usuario["Usuario en Perú<br/>[Persona]<br/>Gestiona su cuenta y usa su wallet externa"]
    Admin["Administrador<br/>[Persona]<br/>Administra el servicio; no firma por usuarios"]
    Wallet["Wallet EVM del usuario<br/>[Sistema externo]<br/>Guarda claves y solicita aprobación de firmas"]

    QuillaCoin["QuillaCoin<br/>[Sistema de software]<br/>Interfaz no custodial; no custodia USDC ni tiene ledger interno de USDC"]

    RPC["RPC de Polygon<br/>[Sistema externo]<br/>Lecturas y difusión de transacciones firmadas"]
    Polygon["Polygon<br/>[Red blockchain]<br/>Amoy para desarrollo; mainnet requiere habilitación separada"]
    P2P["Marketplace P2P<br/>[Sistema externo]<br/>Compra/venta en PEN fuera de QuillaCoin"]
    Notif["Servicio de notificaciones<br/>[Sistema externo opcional]<br/>Avisa cambios observados"]
    ProveedorIA["Proveedor de IA configurable<br/>[Sistema externo]<br/>Asistencia acotada; sin autoridad de firma"]

    Usuario -->|Usa HTTPS| QuillaCoin
    Usuario -->|Aprueba mensajes y transacciones| Wallet
    QuillaCoin -->|Desafío JWT autenticado; verifica firma| Wallet
    Wallet -->|Firma y transacción aprobada| RPC
    QuillaCoin -->|Lecturas públicas / consulta| RPC
    RPC -->|Consulta y difusión| Polygon
    Usuario -->|Negocia directamente bajo términos externos| P2P
    QuillaCoin -.->|Avisos si se implementan| Notif
    QuillaCoin -.->|Asistencia futura con datos minimizados| ProveedorIA

    style Usuario fill:#1f3a93,stroke:#0d1e4c,color:#ffffff
    style Admin fill:#1f3a93,stroke:#0d1e4c,color:#ffffff
    style QuillaCoin fill:#2e86de,stroke:#1b4f72,color:#ffffff
    style Wallet fill:#bdc3c7,stroke:#2c3e50,color:#000000
    style RPC fill:#bdc3c7,stroke:#2c3e50,color:#000000
    style Polygon fill:#bdc3c7,stroke:#2c3e50,color:#000000
    style P2P fill:#bdc3c7,stroke:#2c3e50,color:#000000
```

## 3. Personas

| Persona | Descripción | Qué hace |
|---|---|---|
| Usuario | Persona que controla una wallet EVM externa | Inicia sesión, vincula una dirección, consulta datos on-chain y aprueba firmas en su wallet |
| Administrador | Responsable del servicio QuillaCoin | Gestiona el acceso y la operación; no accede a claves privadas ni mueve fondos |

## 4. Sistemas

| Sistema | Tipo | Responsabilidad |
|---|---|---|
| QuillaCoin | En alcance | Autenticación, vinculación de dirección, interfaz y metadatos de aplicación; conserva `TST` solo como demo legacy |
| Wallet EVM | Externo | Conserva las claves y firma únicamente con aprobación explícita del usuario |
| RPC de Polygon | Externo | Provee acceso de lectura y transporte de transacciones firmadas; puede tener límites o indisponibilidad |
| Polygon | Externo | Autoridad de balances y liquidación on-chain |
| Marketplace P2P | Externo | Facilita negociaciones que ocurren fuera de QuillaCoin |
| Servicio de notificaciones | Futuro | Avisa estados observados; no reemplaza confirmaciones de la red |
| Proveedor de IA | Futuro opcional | Asistencia acotada sin capacidad para firmar o ejecutar operaciones |

## 5. Relaciones

| Origen | Destino | Descripción |
|---|---|---|
| Usuario | QuillaCoin | Login y uso de la interfaz |
| Usuario | Wallet EVM | Aprueba firma de vinculación y transacciones |
| QuillaCoin | Wallet EVM | Solicita una firma de mensaje, nunca una clave privada |
| Wallet EVM | RPC de Polygon | Envía firmas/transacciones que aprobó el usuario |
| QuillaCoin | RPC de Polygon | Consulta pública; la lectura no acredita saldo interno |
| Usuario | Marketplace P2P | Negocia y paga directamente bajo términos externos |

## 6. Decisiones y límites

- Desarrollo inicial: Polygon Amoy, chain ID `80002`.
- El USDC nativo de Polygon PoS mainnet es `0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359` en chain ID `137`; no es un contrato de Amoy.
- El usuario paga el gas de las transacciones; no se garantiza comisión cero ni disponibilidad continua de RPC o marketplace.
- QuillaCoin no procesa pagos PEN, no custodia, no acredita USDC en un libro interno y no puede revertir transacciones confirmadas.
- `TST` y sus transferencias internas son simulación local independiente.
- Las pruebas reportadas incluyen lectura de saldos en Amoy y Polygon mainnet. El envío se firma desde la wallet del usuario.
- Las pruebas en mainnet no equivalen a la habilitación de un piloto productivo; siguen pendientes controles operativos y revisión legal/regulatoria aplicable en Perú.

> El backend incluye autenticación, saldo/transferencias `TST`, vinculación de wallets y persistencia de metadatos on-chain. El frontend incluye consulta de saldo y envío firmado desde la wallet. Se reportan pruebas de lectura en Amoy y Polygon mainnet. QuillaCoin no verifica de forma independiente los recibos on-chain y el uso en un piloto productivo requiere controles y validaciones adicionales.
