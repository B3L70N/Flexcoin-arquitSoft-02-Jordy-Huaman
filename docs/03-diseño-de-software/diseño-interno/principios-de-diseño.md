# Principios de diseño (SOLID)

## Objetivo

Documentar cómo se aplican y cómo se completarán los principios SOLID en el backend de QuillaCoin. Clean Architecture es el enfoque objetivo, pero la implementación actual todavía no separa completamente sus capas.

## Contexto

- **Estilo:** monolito modular (Node.js + Express).
- **Enfoque interno:** Clean Architecture (presentación, aplicación, dominio, infraestructura).
- **Módulo de referencia:** Transferencias internas, porque debe mantener consistente el libro sin depender de servicios externos.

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
| **S** · Responsabilidad única | Rutas y servicios | Las rutas traducen HTTP; `transfers.service.ts` realiza la orquestación y el SQL en una misma unidad. Debe separarse en presentación, caso de uso y persistencia | Parcial: `tegnologias/backend/src/modules/{auth,balances,transfers}/` |
| **O** · Abierto/cerrado | Infraestructura | El diseño busca sustituir persistencia/proveedores mediante contratos, sin trasladar reglas | Pendiente: no hay puertos ni adaptadores intercambiables |
| **L** · Sustitución de Liskov | Infraestructura | Implementaciones intercambiables deben respetar contratos comunes | Pendiente: no existen implementaciones alternativas bajo contratos |
| **I** · Segregación de interfaces | Dominio/Aplicación | Transferencias, pagos y retiros deben depender de puertos específicos | Pendiente: no hay interfaces de repositorio/proveedor |
| **D** · Inversión de dependencias | Aplicación | Los casos de uso deben depender de contratos, no directamente de Express o `pg` | Parcial: los servicios actuales importan el pool PostgreSQL directamente |

## Qué pasaría sin SOLID en QuillaCoin

| Situación real | Sin SOLID | Con SOLID |
|---|---|---|
| Se cambia el proveedor custodial | Se modifica el caso de uso de transferencia | Solo se reemplaza el adaptador usado por compras o retiros |
| Se cambia la base de datos | Se dispersa SQL por las reglas del negocio | Se reemplaza la implementación del repositorio transaccional |
| Se quiere validar una transferencia interna | Se necesita un proveedor y una blockchain reales para las pruebas unitarias | La transferencia no requiere una llamada externa; para pruebas de integración se usa PostgreSQL aislado. El piloto productivo sí necesita integración custodial validada para depósitos y retiros |
| Cambia una regla de consistencia | Hay que buscarla en controladores y servicios | Se mantiene en las reglas del dominio y el contrato transaccional |

## Relación con Clean Architecture y los patrones

| Principio | Lo cumple en el proyecto |
|---|---|
| Responsabilidad única | Objetivo: separar rutas, casos de uso, dominio y adaptadores; hoy la transferencia combina orquestación y SQL |
| Abierto/cerrado y Liskov | Objetivo: Adapter para proveedores externos; aún no implementado |
| Segregación de interfaces | Objetivo: puertos separados para libro, pagos y custodia; aún no implementados |
| Inversión de dependencias | Objetivo: casos de uso dependientes de interfaces; hoy los servicios acceden directamente al pool PostgreSQL |