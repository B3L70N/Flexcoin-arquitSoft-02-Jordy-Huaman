<div align="center">

# QuillaCoin

### Autocustodia de USDC en Polygon PoS

Una aplicación web donde cada persona conserva su wallet y aprueba sus propias operaciones.

<a href="https://vercel.app">
  <img src="https://img.shields.io/badge/Abrir%20Piloto%20Web%20(QuillaCoin)-6957E8?style=for-the-badge" alt="Abrir Piloto Web (QuillaCoin)" />
</a>

</div>

QuillaCoin permite consultar y operar USDC desde una wallet Web3 del usuario. Las claves privadas permanecen en la wallet. La aplicación no custodia fondos ni firma transacciones. Polygon PoS es la red principal; Polygon Amoy está disponible para pruebas. En Polygon PoS se necesita POL para pagar el gas.

## Funcionalidades

- Conectar una wallet Web3 inyectada y consultar saldos USDC y POL.
- Recibir y enviar USDC con aprobación desde la wallet.
- Guardar direcciones y consultar el historial de transacciones.
- Recibir notificaciones y consultar el asistente informativo de QuillaCoin.
- Acceder a plataformas P2P externas. La negociación y el pago ocurren fuera de QuillaCoin.

## Documentación

- [Necesidad del negocio](docs/01-analisis-del-sistema/00-necesidad-del-negocio.md)
- [Requisitos funcionales](docs/01-analisis-del-sistema/03-requisitos-funcionales.md) y [atributos de calidad](docs/01-analisis-del-sistema/04-atributos-de-calidad.md)
- [Arquitectura del sistema](docs/02-arquitectura-software/estilo-arquitectonico.md), [componentes](docs/02-arquitectura-software/componentes-arquitectonicos.md) y [modelo C4](docs/04-modelo-c4/Nivel1-DiagramadeContextodelSistema.md)
- [Especificaciones SDD RF01–RF15 y AC01–AC10](docs/03-dise%C3%B1o-de-software/dise%C3%B1o-interno/especificaciones-sdd.md)
- [Integración de IA](docs/03-dise%C3%B1o-de-software/dise%C3%B1o-interno/dise%C3%B1o-integracion-ia.md) y [patrones de diseño](docs/03-dise%C3%B1o-de-software/dise%C3%B1o-interno/patrones-de-dise%C3%B1o.md)
- [Persistencia y caché](docs/02-arquitectura-software/base-de-datos-y-cache.md)

## Galería

### Inicio de sesión y creación de cuenta

![Inicio de sesión y creación de cuenta](graphics/13-login-web.png)

### Panel de cuenta y saldos USDC y POL en Polygon

![Panel de cuenta y saldos USDC y POL en Polygon](graphics/14-cuenta.png)

### Operaciones, envío, recepción, libreta e historial

![Módulo de operaciones de QuillaCoin](graphics/15-seccion-operations.png)

### Asistente IA y centro de notificaciones

![Asistente IA y centro de notificaciones](graphics/16-chatbot.png)

## Créditos

Proyecto de Arquitectura de Software de Jordy Julian Huamán Lozano.
