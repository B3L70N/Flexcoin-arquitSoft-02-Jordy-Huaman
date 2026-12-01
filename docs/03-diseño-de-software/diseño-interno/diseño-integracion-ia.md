# Diseño de integración de IA

Este diseño define contratos y límites para un asistente conversacional y un análisis asíncrono de riesgo, manteniendo ambos flujos separados de las operaciones financieras y de los SDK de proveedores.

## 1. Propósito y límites

La integración contiene dos capacidades:

1. **Asistente conversacional:** responde preguntas generales sobre QuillaCoin, Polygon y P2P externo. La implementación no consulta información de cuenta ni recibe identidad del usuario en el adaptador.
2. **Análisis de riesgo asíncrono:** recibe eventos de transferencias ya confirmadas desde el outbox y genera una señal para revisión administrativa.

En ambos casos:

- El modelo no obtiene acceso directo a PostgreSQL, al outbox ni a credenciales.
- El modelo no inicia, modifica, revierte ni autoriza transferencias, compras o retiros.
- El modelo no suspende cuentas ni bloquea operaciones.
- La salida es contenido no confiable: se valida, limita y presenta como asistencial o como señal, nunca como hecho probado.
- Una falla o latencia del proveedor no debe alterar el resultado de una transferencia confirmada.

## 2. Componentes y dependencias

```mermaid
flowchart LR
    U[Usuario autenticado] --> API[API REST]
    API --> CHAT[Aplicación: caso de uso de chat]
    CHAT --> CTX[Puerto: contexto autorizado de solo lectura]
    CHAT --> CP[Puerto: generación conversacional]
    CP --> PROVIDER[Adaptador de proveedor elegido]

    DB[(PostgreSQL: outbox_events)] --> WORKER[Worker independiente]
    WORKER --> FEATURES[Constructor de señales minimizadas]
    FEATURES --> RP[Puerto: evaluación de riesgo]
    RP --> PROVIDER
    WORKER --> ALERTS[(Repositorio de evaluaciones y alertas)]

    PROVIDER -->|Respuesta no confiable| CHAT
    PROVIDER -->|Evaluación no vinculante| WORKER
```

Los puertos conversacional y de riesgo son contratos separados. La implementación usa `FakeAiAdapter` para desarrollo/pruebas y `GroqAiAdapter` opcional por API compatible con OpenAI. Los casos de uso no importan SDKs del proveedor. El worker se ejecuta fuera del proceso HTTP y usa credenciales de base de datos con privilegios mínimos.

## 3. Asistente conversacional

### 3.1 Contrato HTTP propuesto

**Ruta:** `POST /api/v1/asistente/mensajes`

**Autenticación:** `Authorization: Bearer <access_token>`.

**Solicitud:**

```json
{
  "mensaje": "¿Dónde puedo consultar mis saldos?"
}
```

El contrato no acepta `userId`, nombres de herramientas, SQL, instrucciones de sistema ni permisos enviados por el cliente. El mensaje se limita a 2.000 caracteres y el endpoint aplica 12 solicitudes por minuto. No se conserva historial de chat.

**Respuesta de éxito propuesta:**

```json
{
  "requestId": "<uuid>",
  "respuesta": "Puedes consultar tus saldos desde la sección de saldos."
}
```

`requestId` permite correlacionar métricas y errores sin registrar el texto de la conversación. La respuesta se limita a texto; el cliente debe representarla como texto escapado, no como HTML ejecutable.

**Errores HTTP propuestos:**

| Código | Uso |
|---|---|
| `400` | Solicitud ausente, vacía o fuera de los límites configurados. |
| `401` | Falta una sesión válida. |
| `429` | Se excede el límite por usuario/IP. |
| `502` / `503` | El proveedor falla, excede el tiempo límite o no está disponible. |

### 3.2 Flujo y autorización

1. La API autentica al usuario y valida el mensaje.
2. El servicio construye un contexto fijo de ayuda aprobado. No consulta datos de cuenta ni de otros usuarios.
3. Las preguntas generales usan información aprobada de ayuda del producto.
4. Si una pregunta necesita datos de cuenta, el alcance actual no los consulta; el asistente indica que puede ayudar con información general del producto.
5. El adaptador solicita una respuesta con límites de tiempo y tamaño.
6. La API valida la respuesta y la devuelve como texto no confiable.

QuillaCoin admite únicamente wallets Web3 inyectadas en navegador: MetaMask, Bybit Wallet extensión/Web3, Rabby, Trust Wallet, Coinbase Wallet y Brave Wallet cuando expongan proveedor EVM. No utiliza WalletConnect por QR externo. Las transacciones en Polygon PoS requieren POL para pagar gas.

El modelo no recibe herramientas para transferir, comprar, retirar, alterar permisos o bloquear cuentas. No se permite que el modelo elija libremente una consulta o endpoint. Si una capacidad de lectura no está implementada o autorizada, el asistente debe indicarlo en vez de inventar el dato.

### 3.3 Privacidad y disponibilidad

- **Recomendación inicial:** no persistir historial de chat hasta acordar finalidad, retención y acceso administrativo.
- No registrar prompts, respuestas ni datos personales en logs por defecto. Registrar `requestId`, proveedor/modelo lógico, duración, tokens agregados, estado y código de error sanitizado.
- No enviar contraseñas, JWT, refresh tokens, claves, datos de pago ni identificadores personales innecesarios.
- Aplicar límites de tamaño/frecuencia, timeout, concurrencia máxima y protección ante respuestas inválidas.
- Si el proveedor falla, devolver un error explícito y mantener disponibles las funciones financieras.
- Revisar tratamiento, retención, ubicación y condiciones del proveedor antes de enviar datos reales. El uso local con un adaptador falso no requiere transmitir datos a terceros.

## 4. Análisis de riesgo asíncrono

### 4.1 Fuente y flujo de eventos

El servicio actual inserta un evento `TRANSFER_COMPLETED` en `outbox_events` dentro de la transacción de la transferencia. La confirmación contable no debe esperar ni llamar al modelo.

Flujo propuesto:

1. Un worker separado reclama eventos pendientes en una transacción breve, con reclamación concurrente segura (por ejemplo, `FOR UPDATE SKIP LOCKED`).
2. Persiste una marca/lease de reclamación y confirma esa transacción antes de cualquier llamada HTTP. No mantiene un lock de fila mientras espera al proveedor.
3. Construye señales mínimas y, si aplica, pseudonimizadas. El payload actual contiene IDs de usuarios; esos IDs no se envían al proveedor.
4. Ejecuta reglas deterministas y, opcionalmente, solicita una evaluación estructurada al puerto de riesgo.
5. Valida la salida y persiste una evaluación vinculada al ID del evento y a la versión del analizador.
6. Marca el evento procesado. Un fallo transitorio deja el evento reintentable; los agotados quedan visibles para revisión operativa.

La migración `004_notifications_and_ai.sql` agrega `locked_until`, `next_retry_at`, `terminal_status` y `last_error`, con un índice parcial para eventos pendientes. Los eventos agotados quedan en `DEAD`; su recuperación requiere inspección operativa. Las notificaciones y evaluaciones se persisten idempotentemente en tablas separadas.

### 4.2 Datos y salida

El proveedor debe recibir solo señales necesarias para el análisis. La lista exacta de atributos se acuerda con el responsable del producto antes de usar datos reales. Como mínimo, excluir:

- correo, nombre, contraseña, tokens y cualquier secreto;
- IDs directos de usuario/cuenta y datos de otras operaciones no pertinentes;
- texto libre de usuarios, claves privadas/seed phrases de wallet y datos financieros que no sean necesarios.

La salida propuesta es estructurada y validada por el backend:

```json
{
  "nivel": "LOW",
  "codigosMotivo": [],
  "explicacionBreve": "No se identificaron señales que requieran revisión.",
  "versionAnalizador": "risk-v1"
}
```

`nivel` es una señal, no una probabilidad calibrada ni una conclusión de fraude. Los valores, campos y umbrales de revisión son provisionales y deben acordarse antes de activar la función. Una salida inválida se trata como fallo de análisis, no se transforma en un resultado de éxito.

Las evaluaciones se almacenan con referencia al evento, versión de reglas/modelo, fecha, estado de revisión y resultado validado. La persistencia debe ser idempotente (por ejemplo, restricción única por `event_id` y versión de análisis) para evitar alertas duplicadas en reintentos.

### 4.3 Reintentos y autoridad

- Usar timeout, concurrencia limitada y reintentos con backoff/jitter para errores transitorios.
- Definir un máximo de intentos y una forma visible de recuperar eventos agotados; valores operativos pendientes.
- No duplicar evaluaciones al procesar varias veces un mismo evento.
- El análisis puede demorarse o fallar sin cambiar el saldo, estado o respuesta de la transferencia.
- Las alertas son no vinculantes. La revisión y cualquier acción administrativa se realizan por un flujo autorizado, separado y auditado.
- En una primera activación se recomienda modo sombra: generar y revisar señales sin afectar decisiones financieras.

## 5. Contratos internos de aplicación

Los nombres son ilustrativos; los tipos finales deben implementarse en el backend:

```ts
interface ChatGenerationPort {
  answer(input: {
    question: string;
    approvedContext: Readonly<Record<string, string>>;
  }): Promise<{ text: string; modelVersion: string }>;
}

interface RiskAssessmentPort {
  assess(input: Readonly<Record<string, string | number | boolean>>): Promise<{
    level: "LOW" | "REVIEW";
    reasonCodes: string[];
    explanation: string;
    modelVersion: string;
  }>;
}
```

Los puertos no reciben un `Pool`, `PoolClient`, token de usuario ni función genérica de ejecución de herramientas. Los adaptadores convierten el contrato interno al API del proveedor y normalizan los errores. El dominio/aplicación valida los resultados independientemente de las garantías del proveedor.

## 6. Criterios de aceptación para la integración

### Chat

- Solo una sesión autenticada accede al endpoint.
- El servidor ignora/rechaza cualquier identidad o permiso financiero incluido por el cliente.
- Las consultas de cuenta se resuelven desde el `userId` autenticado y no permiten acceso cruzado entre usuarios.
- El proveedor recibe solo el contexto permitido; prompts y secretos no aparecen en logs.
- Un timeout, error o salida inválida produce error controlado; no afecta endpoints financieros.
- La salida se trata como texto no confiable y no ejecuta acciones.

### Worker de riesgo

- La transferencia se confirma aunque el proveedor de IA esté lento o no disponible.
- Cada evento confirmado puede procesarse tras reintento y produce como máximo una evaluación lógica por versión.
- El worker no envía IDs directos, secretos ni datos ajenos al proveedor.
- Una salida no válida o un error se registra como fallo procesable/visible, nunca como alerta aprobada.
- Ninguna señal del modelo bloquea operaciones o cuentas automáticamente.
- Las alertas conservan procedencia, versión del analizador y estado de revisión.

Las pruebas se ejecutan con un adaptador falso y datos sintéticos. No se requiere conectividad con un modelo real para probar autorización, idempotencia, recuperación y manejo de errores.

## 7. Decisiones pendientes antes de implementar

1. Región, términos, tratamiento y retención de los datos enviados al proveedor.
2. Si el primer chat responde solo sobre el producto o también consulta datos de cuenta; casos de uso de lectura permitidos.
3. Si se conserva historial, dónde, por cuánto tiempo y quién puede consultarlo.
4. Límites de mensajes, rate limit, timeout, tokens/costo y métricas objetivo.
5. Señales exactas para el análisis, niveles de salida, reglas deterministas y umbrales revisados por humanos.
6. Política del worker: lease, backoff, máximo de intentos, alertas operativas y recuperación de eventos agotados.
7. Esquema de persistencia y flujo de administración/revisión de alertas.
8. Requisitos de consentimiento, aviso de privacidad y aprobación para usar datos reales.

## 8. Secuencia de implementación recomendada

1. Aprobar alcance del chat, señales del análisis y política de datos.
2. Crear puertos, casos de uso y adaptador falso; validar contratos y criterios de aceptación con pruebas.
3. Implementar el endpoint del chat detrás de una bandera desactivada por defecto, inicialmente con información general no sensible.
4. Añadir migración y worker idempotente para el outbox, con pruebas de concurrencia, lease, reintentos y agotamiento.
5. Evaluar proveedores con datos sintéticos y revisión de términos; integrar mediante adaptadores sin mover los contratos de aplicación.
6. Activar análisis de riesgo en modo sombra; medir calidad con datos etiquetados y revisión humana antes de tomar decisiones sobre su uso.

Esta secuencia no habilita operaciones con fondos reales ni sustituye las validaciones de seguridad, privacidad, operación y cumplimiento del producto.

## 9. Estado implementado

- RF13 expone `GET /api/v1/notifications` y `PATCH /api/v1/notifications/:id/read`. La interfaz consulta el centro mientras la sesión está activa y muestra sugerencias de riesgo como no vinculantes.
- RF14 implementa `POST /api/v1/asistente/mensajes`. El contexto permitido es estático y de solo ayuda general; no se consultan datos de cuenta ni herramientas financieras.
- RF15 ejecuta un worker separado sobre el outbox y persiste evaluaciones en `ai_risk_assessments`. La evaluación actual considera eventos `TRANSFER_COMPLETED`; el proveedor recibe solo tipo de evento, activo y rango del monto.
- `FakeAiAdapter` se usa en desarrollo y pruebas. `GroqAiAdapter` usa la API compatible con OpenAI y se configura con `GROQ_API_KEY` y `GROQ_MODEL`. El valor inicial es `openai/gpt-oss-20b`; el identificador solicitado originalmente `llama-3.1-8b-instant` ya no está disponible.
- AC10 permanece pendiente hasta evaluar con datos etiquetados y aprobar umbrales. Las evaluaciones no demuestran fraude ni pueden autorizar, bloquear o modificar operaciones.
