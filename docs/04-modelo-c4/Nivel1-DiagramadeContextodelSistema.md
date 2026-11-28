# Nivel 1 · Diagrama de contexto del sistema

> **Proyecto:** QuillaCoin<br>
> **Modelo:** C4 · Nivel 1 de 4 · **Versión:** 1.0

---

## 1. Objetivo

Mostrar **QuillaCoin como una sola caja**: quiénes lo usan y con qué sistemas externos se comunica. Es la vista de mayor nivel y la primera que se presenta a cualquier persona, técnica o no.

| Aspecto | Descripción |
|---|---|
| Pregunta que responde | ¿Qué es el sistema, quién lo usa y con quién se integra? |
| Audiencia | Todos: negocio, docentes, equipo de desarrollo, operaciones |
| Qué **no** muestra | Tecnologías, servidores, bases de datos ni módulos internos |
| Siguiente nivel | `Nivel2-DiagramadeContenedores.md` |

---

## 2. Diagrama

```mermaid
flowchart TB
    Usuario["👤 Usuario en Perú<br/>[Persona]<br/>Compra, transfiere y consulta criptomonedas"]
    Admin["👤 Administrador<br/>[Persona]<br/>Gestiona usuarios y supervisa operaciones"]
    IAAdmin["👤 Administrador autorizado<br/>[Rol de revisión de riesgo]<br/>Revisa alertas generadas por el análisis"]

    QuillaCoin["💰 QuillaCoin<br/>[Sistema de software]<br/>Producto objetivo: piloto en Perú con libro interno y fondos reales bajo custodia externa"]

    Pasarela["💳 Pasarela de pago<br/>[Sistema externo]<br/>Procesa los pagos para la compra de criptomonedas"]
    Proveedor["🪙 Proveedor custodial de criptomonedas<br/>[Sistema externo]<br/>Mantiene fondos agrupados y procesa retiros externos; integración por seleccionar"]
    Blockchain["⛓️ Red blockchain<br/>[Sistema externo del proveedor]<br/>Liquida retiros on-chain cuando corresponda"]
    Notif["🔔 Servicio de notificaciones<br/>[Sistema externo]<br/>Envía avisos al usuario sobre sus operaciones"]
    ProveedorIA["🤖 Proveedor de IA<br/>[Sistema externo opcional]<br/>Responde consultas acotadas y evalúa señales minimizadas"]

    Usuario -->|Consulta saldos, compra y transfiere criptomonedas| QuillaCoin
    Admin -->|Gestiona usuarios y supervisa operaciones| QuillaCoin
    IAAdmin -->|Revisa alertas; decide medidas por flujo administrativo auditado| QuillaCoin

    QuillaCoin -->|Solicita cobros HTTPS/REST| Pasarela
    QuillaCoin -->|Consulta o solicita retiros externos HTTPS/REST| Proveedor
    Proveedor -->|Liquida retiros on-chain cuando corresponda| Blockchain
    QuillaCoin -->|Envía notificaciones HTTPS/REST| Notif
    QuillaCoin -->|Envía contexto minimizado para asistencia/análisis| ProveedorIA

    style Usuario fill:#1f3a93,stroke:#0d1e4c,color:#ffffff
    style Admin fill:#1f3a93,stroke:#0d1e4c,color:#ffffff
    style QuillaCoin fill:#2e86de,stroke:#1b4f72,color:#ffffff
    style Pasarela fill:#bdc3c7,stroke:#2c3e50,color:#000000
    style Proveedor fill:#bdc3c7,stroke:#2c3e50,color:#000000
    style Blockchain fill:#bdc3c7,stroke:#2c3e50,color:#000000
    style Notif fill:#bdc3c7,stroke:#2c3e50,color:#000000
```

---

> **Estado del producto:** este contexto representa el objetivo de producción. El backend actual solo soporta autenticación, consulta de saldos y transferencias con el activo local simulado `TST`; no integra aún pagos ni custodia. Desarrollo y validación usan sandbox/datos aislados. No se conectarán fondos reales hasta superar las condiciones de salida indicadas abajo.

## 3. Personas (usuarios)

| Persona | Descripción | Qué hace en el sistema |
|---|---|---|
| **Usuario** | Persona ubicada en Perú que opera con criptomonedas | Consulta saldos, compra mediante medios de pago locales, transfiere internamente a otros usuarios, solicita retiros externos y consulta su historial |
| **Administrador / revisor autorizado** | Responsable de la operación de QuillaCoin | Gestiona cuentas, supervisa operaciones y alertas, revisa y registra resoluciones mediante funciones autorizadas |

---

## 4. Sistemas

| Sistema | Tipo | Responsabilidad | Quién lo construye |
|---|---|---|---|
| **QuillaCoin** | Sistema en alcance | Mantiene el libro interno de saldos y distingue movimientos internos de retiros externos | El equipo del proyecto |
| **Pasarela de pago** | Sistema externo | Procesa pagos en PEN mediante medios disponibles en Perú; proveedor por seleccionar | Proveedor de pagos |
| **Proveedor custodial de criptomonedas** | Sistema externo | Mantiene fondos agrupados y expone operaciones y estados mediante API; proveedor y condiciones por validar | Exchange o proveedor de servicios cripto |
| **Red blockchain** | Sistema externo del proveedor | Liquida retiros on-chain cuando corresponda; QuillaCoin no se integra directamente en la fase inicial | Infraestructura de la red elegida por el proveedor |
| **Servicio de notificaciones** | Sistema externo | Envía al usuario avisos sobre el estado de sus operaciones | Proveedor de correo, SMS o push |
| **Proveedor de IA** | Sistema externo opcional | Atiende consultas acotadas y analiza señales de riesgo minimizadas; no ejecuta operaciones ni bloquea cuentas | Proveedor por seleccionar |

---

## 5. Relaciones

| Origen | Destino | Descripción | Protocolo |
|---|---|---|---|
| Usuario | QuillaCoin | Consulta saldos, compra y transfiere criptomonedas | - |
| Administrador | QuillaCoin | Gestiona usuarios y supervisa operaciones | - |
| Usuario | QuillaCoin | Formula preguntas al asistente; solo consulta información propia autorizada | - |
| Revisor de riesgo | QuillaCoin | Revisa y resuelve alertas mediante funciones administrativas auditadas | - |
| QuillaCoin | Pasarela de pago | Solicita cobros | HTTPS/REST |
| QuillaCoin | Proveedor custodial | Consulta información o solicita retiros externos, separados de las transferencias internas | HTTPS/REST |
| Proveedor custodial | Red blockchain | Liquida en cadena los retiros externos cuando corresponda | Protocolo del proveedor |
| QuillaCoin | Servicio de notificaciones | Envía avisos de estado de las operaciones | HTTPS/REST |
| QuillaCoin | Proveedor de IA | Envía contexto minimizado para contestar el chat o evaluar eventos en segundo plano | HTTPS/API del proveedor |

> En el nivel 1 no se indica el protocolo entre personas y sistema: eso se detalla en el nivel 2.

---

## 6. Decisiones y supuestos

| # | Decisión o supuesto | Motivo |
|---|---|---|
| 1 | Los sistemas externos se integran mediante sus API REST | Es el mecanismo que ofrecen los proveedores y no requiere acceso a sus bases de datos |
| 2 | QuillaCoin **no almacena datos de tarjetas** | Los datos de pago los procesa la pasarela; se reduce el riesgo de seguridad |
| 3 | QuillaCoin mantiene un libro interno; el proveedor custodial agrupa los fondos externos reales del piloto | QuillaCoin no guarda claves privadas; proveedores y movimientos se simulan solo en desarrollo y validación |
| 4 | Los sistemas externos no se modifican | Son de terceros; QuillaCoin se adapta a ellos (patrón Adapter) |

### Pendientes por definir

| Tema | Detalle |
|---|---|
| Canal de notificaciones | El módulo Notificaciones avisa al usuario el estado de sus operaciones; falta definir si será correo, SMS o push. Cuando se defina, se agregará como sistema externo |
| Preparación del piloto productivo | Seleccionar y validar proveedores, custodia agrupada, pagos, depósitos, retiros, conciliación, seguridad, operación y requisitos legales/regulatorios aplicables en Perú |
| Proveedores y activos | Seleccionar una pasarela disponible en Perú para pagos en PEN y los activos digitales compatibles; verificar tarifas, mínimos y condiciones |
| Selección de activos | Elegir activos disponibles para el mercado peruano y el proveedor seleccionado, considerando liquidez, mínimos y comisiones de operación y retiro; el precio unitario no es el único criterio |
| Despliegue, base de datos y caché | PostgreSQL está elegido como motor; decidir hosting del backend y de la base, y tecnología de caché. Cloudflare como DNS/CDN/protección y el caché no serán fuente de verdad de saldos |
| Despliegue CI/CD | Definir entornos, verificaciones, aprobaciones y política de promoción; la automatización forma parte del alcance del piloto |
| IA y privacidad | Seleccionar proveedor, validar condiciones de tratamiento/retención, datos permitidos y metas del chat/análisis |
| Revisión de alertas | Definir señales, niveles, responsables, procedimiento de revisión y retención de auditoría; la IA no bloquea cuentas |