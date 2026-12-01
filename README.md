<div align="center">

![Estado](https://img.shields.io/badge/STATUS-EN%20DESARROLLO-yellow?style=for-the-badge)

![Course](https://img.shields.io/badge/CURSO-ARQUITECTURA%20DE%20SOFTWARE-purple?style=for-the-badge)

# 💰 QuillaCoin

### 🎓 QuillaCoin - Arquitectura y MVP no custodial

</div>

---

## 👤 Autor
**Jordy Julian Huamán Lozano**

## 📖 Descripción
Proyecto de análisis, diseño e implementación de **QuillaCoin**, desarrollado en el contexto del curso de Arquitectura de Software.

QuillaCoin se orienta a una experiencia no custodial para usuarios en Perú. El usuario conserva su wallet y firma las operaciones; las compraventas P2P ocurren fuera de la aplicación. El frontend permite operar con wallets en Polygon Amoy (`80002`) y Polygon PoS mainnet (`137`). El backend conserva `TST` como demo y registra metadatos on-chain, pero no verifica independientemente los recibos. La dirección del USDC nativo de Polygon PoS (`137`) nunca debe usarse en Amoy. El chatbot y el análisis asíncrono ofrecen ayuda y señales informativas, sin autoridad sobre firmas ni movimientos.

### Resultados de pruebas reportados

- En Polygon Amoy se configuró MetaMask, se obtuvieron 1 POL y 20 USDC de prueba desde faucets oficiales y se verificaron la conexión y lectura de saldos desde QuillaCoin.
- En Polygon PoS mainnet se transfirieron 2.859047 USDC desde Bybit hacia la wallet vinculada. QuillaCoin se conectó mediante Alchemy, leyó el contrato oficial de USDC (`0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359`) y mostró 2.859047 USDC y 0 POL.

Estos resultados describen pruebas ejecutadas. No constituyen autorización para operar como servicio financiero ni significan que QuillaCoin custodie fondos.

## 📋 Gestión del proyecto

El avance del proyecto se organiza en un tablero de Trello con las etapas de backlog, sprint actual, en proceso, en revisión y terminado.

[![Trello](https://img.shields.io/badge/Trello-Ver%20tablero-0079BF?style=for-the-badge&logo=trello&logoColor=white)](https://trello.com/invite/b/6acc57370acf9d302f84e425/ATTI6f387c1f485a182c4797ad052ce73fb54B7848D5/%F0%9F%93%98-flexcoin-arquitectura-y-documentacion-tecnica)

## 🚀 Presentación Interactiva

Explora la arquitectura y el flujo de QuillaCoin a través de nuestra presentación web dinámica.

<div align="center">
  <a href="https://harmonious-torte-e80cde.netlify.app" target="_blank">
    <img src="https://img.shields.io/badge/Ver%20Presentaci%C3%B3n%20Online-Netlify-00C7B7?style=for-the-badge&logo=netlify&logoColor=white" alt="Netlify Presentation" />
  </a>
</div>

### Validación de Sprint 2

Consulta la presentación local con el veredicto de alineación arquitectónica, el recorrido de pruebas Postman en diapositivas de dos capturas y los resultados animados de k6. Abre el archivo en un navegador desde el repositorio para que carguen las imágenes locales de `graphics/`.

[Abrir presentación HTML de Validación Sprint 2](tegnologias/Presentacion-Validacion-Sprint2.html)

### Aplicación web actual

La SPA Vite permite gestionar sesión, conectar una wallet Web3 inyectada, leer USDC/POL, recibir y preparar envíos firmados por la wallet, mantener direcciones e historial, consultar notificaciones y usar el asistente. Para transacciones en Polygon PoS se necesita POL para el gas. No se usa WalletConnect mediante QR externo. La lista y condiciones de compatibilidad se describen en el [frontend](tegnologias/frontend/README.md).

[Ver instrucciones para ejecutar el frontend](tegnologias/frontend/README.md)

### Notificaciones y asistente

La API incluye autenticación, wallets vinculadas por firma, metadatos on-chain, notificaciones, chat y TST simulado. El proceso worker separado consume el outbox para avisos y análisis no vinculantes. La documentación REST/Swagger está en `/api/docs`; ver [guía del backend](tegnologias/backend/README.md).

## Arquitectura y requisitos

- Backend modular Express y PostgreSQL; frontend Vite separado; worker asíncrono independiente.
- Wallet del usuario y Polygon son autoridad de claves, saldos y liquidación. La aplicación no custodia, no firma y no verifica independientemente recibos on-chain. `TST` es un demo aislado.
- Groq es opcional y se invoca solo desde el backend. El entorno local usa `FakeAiAdapter`. La IA no decide ni bloquea operaciones.
- El outbox transaccional guarda eventos junto con cambios en PostgreSQL y permite leases, reintentos e idempotencia.
- SDD RF01–RF15 y AC01–AC10: [especificaciones](docs/03-dise%C3%B1o-de-software/dise%C3%B1o-interno/especificaciones-sdd.md). Arquitectura: [estilo](docs/02-arquitectura-software/estilo-arquitectonico.md), [base de datos y caché](docs/02-arquitectura-software/base-de-datos-y-cache.md).

## Despliegue del piloto: Vercel, Render y Neon

El frontend se sirve con HTTPS de Vercel, la API y el worker son servicios distintos de Render y PostgreSQL se aloja en Neon. Ejecuta los pasos en este orden.

### 1. Crear y preparar Neon

1. Crea un proyecto y una base PostgreSQL en Neon, en una región cercana a Render.
2. En Connect, copia la cadena **pooled** de Node.js. Guárdala como secreto `DATABASE_URL` de Render; no la pongas en Vercel ni en el frontend.
3. Usa esa URL para que Render ejecute las migraciones antes de servir tráfico. `DATABASE_SSL=true` hace que el backend use TLS y valide el certificado. node-postgres documenta que los parámetros SSL de la URL sustituyen el objeto `ssl`; el backend quita esos parámetros de transporte (`sslmode`, certificados) al construir la conexión y aplica su configuración TLS explícita, conservando `channel_binding`.

### 2. Desplegar API en Render

1. Crea un **Web Service** vinculado al repositorio y rama `main`.
2. Configura Root Directory `tegnologias/backend`, Runtime Node, Build Command `npm ci && npm run build`, Start Command `npm start`, Health Check Path `/ready`.
3. Render exige que el proceso escuche en `0.0.0.0` y el puerto indicado por `PORT`; el backend ya lo hace. Configura las variables:

   | Variable | Valor |
   |---|---|
   | `NODE_ENV` | `production` |
   | `DATABASE_URL` | URL pooled de Neon, secreta |
   | `DATABASE_SSL` | `true` |
   | `JWT_ACCESS_SECRET` | Secreto aleatorio de al menos 32 caracteres |
   | `APP_ORIGIN` | Origen de Vercel, por ejemplo `https://quilla-coin.vercel.app` |
   | `COOKIE_SECURE` | `true` |
   | `TRUST_PROXY_HOPS` | `1` detrás del proxy HTTPS de Render |
   | `AI_PROVIDER` | `groq` |
   | `GROQ_API_KEY` | Clave secreta de Groq |
   | `GROQ_MODEL` | `openai/gpt-oss-20b` o un modelo disponible en la cuenta |
   | `POLYGON_CHAIN_ID` | `137` para el piloto mainnet o `80002` para Amoy |
   | `POLYGON_AMOY_USDC_ADDRESS` | Contrato de token de prueba solo si habilitas Amoy |

   Render proporciona `PORT`; no lo fijes a un valor. La cookie de refresh es Secure/HttpOnly y el backend confía en un salto proxy para calcular HTTPS/IP. `APP_ORIGIN` debe coincidir exactamente con el dominio Vercel, sin ruta final.

4. Ejecuta `npm run migrate:production` una vez con las variables y conectividad Neon antes del primer arranque. Si el plan de Render permite Pre-Deploy Command, configúralo allí. Si no, ejecuta el mismo comando desde Shell/una tarea temporal antes del despliegue. No conectes a Neon durante el build.
5. Copia la URL HTTPS `https://<servicio>.onrender.com`. Comprueba `/health`, `/ready` y `/api/docs`.

### 3. Desplegar el worker en Render

1. Crea un servicio **Background Worker** desde el mismo repo y rama `main`, con Root Directory `tegnologias/backend`, Build Command `npm ci && npm run build` y Start Command `npm run start:worker`.
2. Configura las mismas variables requeridas que la API, incluidas `APP_ORIGIN`, `COOKIE_SECURE=true`, `TRUST_PROXY_HOPS=1`, DB/TLS, JWT y Groq. El proceso carga el esquema de configuración común aunque no expone HTTP.
3. Mantén worker activo para procesar notificaciones y análisis del outbox. Verifica logs de inicio y que eventos pendientes se procesen. Render Background Workers son procesos continuos separados de servicios web; selecciona un plan que los mantenga ejecutándose.

### 4. Desplegar frontend en Vercel

1. Importa el repositorio y establece Root Directory `tegnologias/frontend`.
2. Configura Framework Vite, Install `npm ci`, Build `npm run build` y Output Directory `dist`.
3. En variables de entorno de Production agrega `VITE_API_BASE_URL=https://<servicio>.onrender.com/api/v1`. Añade los RPC `VITE_POLYGON_*` y `VITE_POLYGON_AMOY_USDC_ADDRESS` únicamente si aplican. Las variables `VITE_*` quedan públicas en el bundle; nunca pongas aquí `DATABASE_URL`, `JWT_ACCESS_SECRET` ni `GROQ_API_KEY`.
4. Despliega, copia el origen HTTPS final y actualiza `APP_ORIGIN` en ambos servicios Render a ese origen exacto. Redepliega API/worker si cambiaste variables y vuelve a desplegar frontend.

### 5. Comprobación posterior

Abre la web bajo HTTPS, registra e inicia sesión, conecta una wallet inyectada y confirma que el refresh conserva sesión. Comprueba `/ready`, Swagger, notificación de prueba mediante un evento real admitido y logs del worker. En mainnet, usa el contrato nativo USDC de Polygon PoS y conserva POL para gas. Los estados de historial continúan siendo observaciones recibidas por la aplicación, no verificación independiente del backend.

La configuración está documentada para el piloto actual. La arquitectura puede portarse en otra fase a AWS (RDS + EC2) con Cloudflare en el borde; esa infraestructura futura no forma parte de este despliegue.

## CI

`.github/workflows/ci.yml` ejecuta en push y pull request dirigidos a `main`: PostgreSQL 16, migraciones, build/typecheck y pruebas del backend, y build del frontend. La CI no publica ni despliega.

## 📚 Curso
Arquitectura de Software
