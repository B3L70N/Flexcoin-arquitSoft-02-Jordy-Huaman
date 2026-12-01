# Enfoque Arquitectónico

## Objetivo

Definir la organización interna del código y los límites de confianza del sistema no custodial.

## Enfoque seleccionado

**Clean Architecture** es el objetivo de organización interna. El backend actual está parcialmente modularizado; las capas explícitas de Dominio, Aplicación e Infraestructura y sus puertos/repositorios siguen pendientes.

## Descripción aplicada a QuillaCoin

| Elemento | Descripción |
|---|---|
| Objetivo | Separar reglas de aplicación y dominio de Express, PostgreSQL, Viem y los proveedores RPC. |
| Problema que resuelve | Evita mezclar la autenticación QuillaCoin, la vinculación de una dirección, las lecturas Polygon y el ledger demo `TST`. |
| Capas | Dominio, Aplicación, Infraestructura y Presentación. |
| Beneficio | Facilita pruebas y sustitución de adaptadores, manteniendo las reglas de custodia no delegada al backend. |

## Regla de dependencias

- Presentación depende de Aplicación.
- Aplicación depende de contratos del Dominio.
- Infraestructura implementa dichos contratos.
- El Dominio no depende de Express, PostgreSQL, Wagmi/Viem ni servicios de terceros.

La wallet externa retiene las claves. La API puede verificar una firma de mensaje, pero no solicita ni almacena el material privado.

## Capas y módulos

| Capa | Responsabilidad |
|---|---|
| Presentación | Frontend Vite; futura conexión wallet, consulta de USDC, recepción y envío con aprobación de wallet. |
| Aplicación | Casos de uso de autenticación, vinculación/listado de wallet, lectura de datos y metadatos. |
| Dominio | Reglas de identidad, desafío, red permitida, consumo único y límites de datos. |
| Infraestructura | Express, PostgreSQL, verificación de firma con Viem, RPC en frontend y futuros proveedores de IA/notificación. |

| Módulo | Responsabilidad |
|---|---|
| Auth | Registro, autenticación, refresh y perfil QuillaCoin |
| Wallets | Nonce/desafío y vinculación de wallet asociada al JWT |
| Direcciones guardadas | Destinos por usuario y red; pendiente |
| On-chain | Metadatos de transacciones; pendiente y no autoritativo |
| `TST` legacy | Balance y transferencia simulados; no representa USDC |
| Asistencia/worker | Chat de ayuda general y análisis de outbox con datos minimizados |

## Diagrama de dependencias

```mermaid
flowchart TD
    subgraph Presentacion ["Presentación"]
        P1[Frontend Vite]
        P2[Wallet externa: solicita firma al usuario]
    end
    subgraph Aplicacion ["Aplicación"]
        A1[Autenticar cuenta]
        A2[Crear desafío de wallet]
        A3[Verificar y vincular wallet]
        A4[Consultar datos de aplicación]
        A5[Leer/enviar on-chain desde cliente]
    end
    subgraph Dominio ["Dominio"]
        D1[Usuario y reglas de vínculo]
        D2[Contrato de desafío único]
        D3[Red/dirección autorizadas]
    end
    subgraph Infraestructura ["Infraestructura"]
        I1[PostgreSQL]
        I2[Express y JWT]
        I3[viem.verifyMessage]
        I4[RPC Polygon / fallback]
        I5[Ledger TST legacy]
    end
    P1 --> A1
    P1 --> A2
    P2 --> A3
    P1 --> A3
    P1 --> A5
    A1 --> D1
    A2 --> D2
    A3 --> D1
    A3 --> D2
    A3 --> D3
    I1 -. implementa .-> D2
    I2 -. entrega identidad .-> A1
    I3 -. verifica .-> A3
    I4 -. transporte .-> A5
    I5 -. solo demo .-> I1
```

## Estado actual

El backend implementa login, consulta/transferencia `TST` y endpoints iniciales de wallet. Estos servicios todavía acceden directamente a PostgreSQL y no constituyen una Clean Architecture completa. El frontend incorpora Vite y configuración Wagmi/Viem en Amoy, pero aún no conecta la wallet ni implementa operaciones USDC. La migración `002` es aditiva respecto al esquema `001`.

## Alcance no custodial y límites

- Polygon Amoy (`80002`) es la red inicial de desarrollo. USDC mainnet (`137`) y su contrato oficial están separados.
- El navegador puede consultar Polygon y solicitar a la wallet que firme; la API nunca firma ni transfiere fondos.
- El P2P en PEN, sus tarifas, pagos y disputas ocurren en un tercero.
- El saldo `TST` y su ledger son solo simulación.
- La IA no ejecuta ni autoriza movimientos; el análisis asíncrono no cambia balances.
