# Principios de diseño (SOLID)

## Objetivo

Documentar cómo se aplican los principios SOLID en el backend de QuillaCoin. La arquitectura actual es modular por capacidades, con separación parcial de presentación, servicio y persistencia; no es una Clean Architecture estricta.

## Contexto

- **Estilo:** monolito modular (Node.js + Express).
- **Enfoque interno:** Clean Architecture (presentación, aplicación, dominio, infraestructura).
- **Módulo de referencia:** Wallets y el flujo legado `TST`; la integridad del ledger simulado no implica custodia o saldo interno de USDC.

## SOLID en el módulo Transferencias

```mermaid
flowchart TB
    subgraph Pres ["PRESENTACIÓN"]
        TC["TransferenciaController<br/>[S]"]
    end

    subgraph App ["APLICACIÓN"]
        UC["TransferirCriptomonedasUseCase<br/>[S][D]"]
    end

    subgraph Dom ["DOMINIO"]
        Ent["«entity»<br/>Transferencia<br/>[S]"]
        IRep["«interface»<br/>TransferenciaRepository<br/>[I]"]
    end

    subgraph Inf ["INFRAESTRUCTURA"]
        RepTx["RepositorioTransaccionalLibro<br/>[S]"]
    end

    Comp["transferencias.module.ts<br/>Inyecta el repositorio transaccional<br/>[D]"]

    TC -->|"crea"| UC
    UC -->|"crea"| Ent
    UC --> IRep

    RepTx -.->|"implementa"| IRep

    Comp -.->|"inyecta"| UC

    style Pres fill:#e6f2ff,stroke:#0066cc
    style App fill:#e6ffe6,stroke:#00aa00
    style Dom fill:#ffffd9,stroke:#bbbb00
    style Inf fill:#f2e6ff,stroke:#6600cc
    style Comp fill:#ffffff,stroke:#333
```

### Leyenda de principios SOLID

- **[S]** Responsabilidad única: una sola tarea por clase
- **[O]** Abierto/cerrado: nuevo proveedor = nueva clase
- **[L]** Liskov: implementaciones del repositorio respetan el mismo contrato
- **[I]** Segregación: interfaces pequeñas por necesidad
- **[D]** Inversión: el caso de uso depende de interfaces

## SOLID aplicado al módulo Transferencias

| Principio | Dónde se aplica | Cómo se cumple en QuillaCoin | Archivos |
|---|---|---|---|
| **S** · Responsabilidad única | Rutas, servicios y adaptadores | Las rutas validan/atienden HTTP; servicios orquestan; adaptadores Groq y Fake implementan proveedor de IA. Algunos servicios aún ejecutan SQL | Parcial: `tegnologias/backend/src/modules/` |
| **O** · Abierto/cerrado | Adaptadores de IA | Puede seleccionarse `FakeAiAdapter` o `GroqAiAdapter` mediante configuración sin cambiar el servicio de chat/worker | Implementado para puertos de IA |
| **L** · Sustitución de Liskov | Adaptadores de IA | Ambos proveedores cumplen el mismo contrato `AiAdapter`; deben conservar formas y límites del resultado | Implementado y cubierto por pruebas de adaptadores |
| **I** · Segregación de interfaces | Chat y análisis | Puertos separados `ChatAiPort` y `RiskAiPort` evitan dar al chat operaciones exclusivas del análisis | Implementado en `ai.ports.ts` |
| **D** · Inversión de dependencias | Aplicación | Chat/worker reciben contratos de IA; `ai.adapter.ts` compone implementación concreta. Persistencia no está abstraída igual | Parcial: DIP aplicado a IA, no a acceso PostgreSQL |

## Qué pasaría sin SOLID en QuillaCoin

| Situación real | Sin SOLID | Con SOLID |
|---|---|---|
| Se cambia de wallet o RPC | Se almacenan claves o se firma en el backend | Se sustituye el conector/RPC; el usuario conserva claves y aprobación |
| Se cambia la base de datos | Se dispersa SQL por las reglas del negocio | Se reemplaza la implementación del repositorio transaccional |
| Se quiere validar una firma de vinculación | Se confía en la dirección enviada por el cliente | Se valida un desafío ligado al JWT y se consume una vez; integración PostgreSQL con base `_test` |
| Cambia una regla de consistencia | Hay que buscarla en controladores y servicios | Se mantiene en las reglas del dominio y el contrato transaccional |

## Relación con Clean Architecture y los patrones

| Principio | Lo cumple en el proyecto |
|---|---|
| Responsabilidad única | Parcial: rutas y servicios tienen roles identificables, aunque servicios de dominio acceden a SQL |
| Abierto/cerrado y Liskov | Aplicado en adaptadores de IA; no generalizado a persistencia |
| Segregación de interfaces | Aplicada en puertos independientes de chat/análisis; otras capas siguen en evolución |
| Inversión de dependencias | Servicio de chat y worker dependen del puerto de IA; repositorios aún dependen directamente de `pg` |
