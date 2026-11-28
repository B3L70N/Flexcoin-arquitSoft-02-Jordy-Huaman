# Necesidad del Negocio

## Objetivo

Describir el problema o necesidad que da origen al sistema QuillaCoin, antes de entrar al análisis funcional y arquitectónico.

---

## Contexto

QuillaCoin es una plataforma orientada inicialmente a usuarios ubicados en Perú. El objetivo del producto es llegar a un piloto de producción de aproximadamente dos meses que opere con pagos y criptoactivos reales. Los pagos se expresarán en soles peruanos (PEN); los proveedores y activos digitales compatibles aún están por seleccionar.

El modelo objetivo usa un libro de saldos propio de QuillaCoin y fondos agrupados bajo un proveedor custodial. QuillaCoin no almacenará claves privadas de usuarios. Los entornos locales y de validación usarán datos y servicios simulados o sandbox; producción deberá integrar proveedores reales y controles acordes con la custodia de fondos. El caso toma como referencia el incidente de Flexcoin en 2014, que motiva priorizar la consistencia y el control de concurrencia.

---

## Problema a resolver

La plataforma debe permitir a los usuarios:

- Gestionar sus cuentas y consultar sus saldos de criptomonedas.
- Comprar criptomonedas mediante una pasarela de pagos.
- Transferir saldos entre usuarios de QuillaCoin mediante movimientos internos del libro de saldos, sin enviar una transacción a la blockchain.
- Solicitar retiros externos a direcciones compatibles mediante el proveedor, registrando y consultando el estado de cada solicitud.
- Consultar el historial de sus operaciones.
- Recibir asistencia conversacional para usar la plataforma y consultar únicamente su propia información autorizada.
- Identificar señales de actividad inusual después de registrar las operaciones, mediante un análisis asíncrono que genere alertas para revisión administrativa.

Y debe hacerlo garantizando que **las operaciones concurrentes no generen inconsistencias en los saldos**, que fue justamente lo que provocó el colapso de la plataforma original.

---

## Necesidad arquitectónica

El piloto productivo con fondos reales es el objetivo del producto, no una capacidad del backend actual. Antes de habilitarlo se deben seleccionar y validar proveedores, sus condiciones de custodia y operación, las medidas de seguridad, los procedimientos de soporte y continuidad, y los requisitos legales y regulatorios aplicables en Perú. Los entornos de desarrollo y validación permanecen aislados y usan sandbox o datos simulados.

El sistema requiere una arquitectura que:

- Separe las reglas de negocio de los detalles tecnológicos.
- Mantenga un libro de saldos auditable y aplique de forma atómica los débitos y créditos de las transferencias internas.
- Trate el libro de saldos como fuente de verdad; el caché solo será una vista temporal de lectura.
- Procese los retiros externos con estados, solicitudes idempotentes y reconciliación con el proveedor ante fallos o respuestas tardías.
- Mantenga el análisis de riesgo fuera de la ruta crítica: una IA lenta o indisponible no debe impedir ni revertir una transferencia confirmada.
- Proteja la privacidad y mantenga supervisión humana: el chat no ejecuta movimientos y las alertas de IA no bloquean cuentas automáticamente.
- Se integre de forma desacoplada con la pasarela peruana y el proveedor custodial, sin asumir una integración directa de QuillaCoin con la blockchain.
- Sea mantenible y evolutiva y permita operar de forma controlada un piloto productivo de alcance limitado.

---

## Justificación del proyecto

QuillaCoin busca ofrecer una plataforma cuyo libro y flujos externos protejan la integridad de los saldos y puedan evolucionar hacia un piloto productivo. El incidente de Flexcoin de 2014 motiva priorizar la consistencia, la seguridad y la operación responsable, además de documentar las decisiones arquitectónicas.