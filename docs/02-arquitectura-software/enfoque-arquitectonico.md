# Enfoque arquitectónico

## Objetivo

Describir la arquitectura realmente implementada en QuillaCoin y distinguirla de las mejoras previstas. El producto mantiene un modelo no custodial: la wallet del usuario conserva las claves y firma las operaciones on-chain.

## Estado vigente del MVP

QuillaCoin está compuesto por un frontend web Vite/TypeScript, un backend API REST Node.js/Express, un worker asíncrono que consume eventos de Transactional Outbox y PostgreSQL 16. El navegador usa wallets Web3 inyectadas y RPC para operar en Polygon PoS con USDC; el backend almacena cuentas y metadatos, pero no custodia ni firma fondos. El backend integra Groq AI de forma configurable y dispone de un adaptador falso para pruebas/desarrollo.

El ledger `TST` permanece como demostración interna separada de USDC. El estado de balances y liquidaciones USDC procede de Polygon. La API no verifica de manera independiente recibos on-chain.

## Patrón arquitectónico implementado

El backend aplica una **Arquitectura Modular en Capas**: módulos separados por capacidad y una secuencia de responsabilidades HTTP, validación, servicios y dependencias de persistencia o externas.

```text
HTTP Routes -> Zod Schemas -> Domain Services -> PostgreSQL / External Adapters
```

- **HTTP Routes** reciben solicitudes REST, aplican middleware de autenticación/autorización y delegan el trabajo al módulo correspondiente.
- **Zod Schemas** validan y transforman entradas antes de llegar a los servicios.
- **Domain Services** coordinan reglas y casos de uso. En el estado actual también contienen consultas y transacciones SQL en varios módulos.
- **PostgreSQL / External Adapters** proveen persistencia, RPC/wallet en el navegador y servicios externos como Groq.

La modularización y las capas están implementadas, pero no constituyen Clean Architecture estricta: todavía no existe una separación completa de dominio/aplicación/infraestructura ni una capa de repositorios que aísle PostgreSQL.

## SOLID y patrones aplicados

- **SRP:** los módulos separan responsabilidades por capacidad (auth, wallets, transferencias, historial on-chain, notificaciones y asistencia); rutas, validación y servicios tienen funciones identificables. Hay servicios que aún combinan reglas y SQL.
- **DIP:** los servicios de chat y riesgo consumen contratos de IA en vez de depender directamente del proveedor. En el código los contratos se llaman `ChatGenerationPort` y `RiskAssessmentPort`; `GroqAiAdapter` y `FakeAiAdapter` los implementan. Son los puertos de chat y evaluación de riesgo equivalentes a los nombres `AiChatPort` y `RiskEvaluatorPort` usados en el diseño.
- **Transactional Outbox:** el cambio de negocio y su evento se persisten en una transacción PostgreSQL. Un worker separado reclama eventos con lease y `FOR UPDATE SKIP LOCKED`, aplica reintentos y emite notificaciones/evaluaciones.
- **Idempotent Consumer:** restricciones únicas por evento y tipo/versión protegen contra efectos duplicados cuando el worker reintenta.
- **RPC Fallback:** el cliente configura proveedores RPC alternativos para lecturas de Polygon; la red sigue siendo la autoridad y la firma ocurre en la wallet externa.
- **Service/Repository:** los servicios coordinan los casos de uso, pero la abstracción Repository permanece incompleta. Extraer repositorios SQL para desacoplar servicios de PostgreSQL es una evolución futura.

## Módulos y límites de confianza

| Módulo | Responsabilidad |
|---|---|
| Auth | Registro, inicio de sesión, refresh y perfil de la cuenta QuillaCoin. |
| Wallets | Nonce, verificación de firma de vinculación y asociación al usuario; nunca recibe claves privadas. |
| Direcciones guardadas | CRUD de destinos propios por usuario y red. |
| On-chain | Metadatos e historial observado; Polygon es autoridad sobre el estado real. |
| Notificaciones | Centro de notificaciones privado de la cuenta, alimentado por eventos. |
| Asistente / análisis | Chat de ayuda y evaluaciones informativas no vinculantes. |
| `TST` | Ledger de demostración interno, independiente de USDC. |

El navegador solicita a la wallet externa la aprobación y firma de cada transacción. El backend no firma, no conoce claves privadas ni delega en la IA decisiones sobre operaciones.

## Evolución futura

La siguiente mejora arquitectónica es extraer repositorios e interfaces de persistencia para que los servicios de dominio no importen `pg` ni contengan SQL. Esa extracción permitiría acercar el diseño a Clean Architecture; no se considera completada en el MVP actual.
