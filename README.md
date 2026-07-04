# Exam Playwright — Plataforma de Navegador Seguro para Exámenes

Plataforma de monitorización de exámenes en tiempo real. Cada alumno ejecuta un navegador Chromium controlado por Playwright dentro de un contenedor Docker. Un servidor central recibe eventos en tiempo real y el profesor puede monitorizar todas las sesiones desde un dashboard web.

## Arquitectura

```
exam-playwright/
├── browser-client/     # Navegador Chromium + Playwright + WebSocket client
│   ├── src/
│   │   ├── config/     # Configuración desde .env
│   │   ├── events/     # DOM scripts y page listeners de Playwright
│   │   ├── playwright/ # Lanzamiento y configuración del navegador
│   │   ├── websocket/  # Cliente WebSocket con reconexión
│   │   └── utils/      # Logger y sanitización
│   ├── Dockerfile
│   └── .env
├── server/             # Express + WebSocket server
│   ├── src/
│   │   ├── config/     # Configuración desde .env
│   │   ├── controllers/# Controladores REST
│   │   ├── models/     # Modelo de estudiante
│   │   ├── services/   # Gestor de estudiantes
│   │   ├── websocket/  # Servidor WebSocket
│   │   └── utils/      # Logger
│   ├── Dockerfile
│   └── .env
├── dashboard/          # Panel de monitorización HTML/CSS/JS puro
│   ├── index.html
│   ├── app.js
│   ├── styles.css
│   └── Dockerfile
├── docker-compose.yml
└── README.md
```

## Requisitos

- Node.js 22+
- Docker + Docker Compose
- (Opcional) X11 para ver el navegador desde el contenedor

## Configuración

### Server (`server/.env`)

| Variable | Descripción | Default |
|---|---|---|
| `PORT` | Puerto HTTP | `3000` |
| `WS_PORT` | Puerto WebSocket | `3001` |
| `CORS_ORIGIN` | Origen CORS | `*` |
| `LOG_LEVEL` | Nivel de logs | `info` |

### Browser Client (`browser-client/.env`)

| Variable | Descripción | Default |
|---|---|---|
| `STUDENT_ID` | ID del alumno | `alumno-01` |
| `TARGET_URL` | URL del examen | `https://example.com` |
| `SERVER_WS_URL` | URL del WebSocket | `ws://localhost:3000/ws` |
| `HEADLESS` | Modo headless | `false` |
| `BLOCK_COPY` | Bloquear copy | `true` |
| `BLOCK_PASTE` | Bloquear paste | `true` |
| `BLOCK_CUT` | Bloquear cut | `true` |
| `BLOCK_RIGHT_CLICK` | Bloquear clic derecho | `true` |
| `BLOCK_DRAG_DROP` | Bloquear drag & drop | `true` |
| `BLOCK_DOWNLOADS` | Bloquear descargas | `true` |
| `BLOCK_POPUPS` | Bloquear popups | `true` |
| `BLOCK_CTRL_C` | Bloquear Ctrl+C | `true` |
| `BLOCK_CTRL_V` | Bloquear Ctrl+V | `true` |
| `BLOCK_CTRL_X` | Bloquear Ctrl+X | `true` |

## Ejecución con Docker

```bash
# Solo servidor + dashboard (sin navegador)
docker compose up server dashboard

# Con navegador (requiere X11)
docker compose --profile with-browser up

# Todo junto
docker compose --profile with-browser up --build
```

## Ejecución local (desarrollo)

```bash
# Terminal 1 — Servidor
cd server
npm install
npm run dev

# Terminal 2 — Dashboard (abrir index.html o servir con nginx)
# El dashboard se conecta a ws://localhost:3000/ws

# Terminal 3 — Browser Client
cd browser-client
npm install
npm run dev
```

## API REST

| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/students` | Lista de alumnos conectados |
| `GET` | `/students/:id` | Detalle de un alumno + últimos 200 eventos |
| `GET` | `/events` | Todos los eventos (últimos 1000) |
| `GET` | `/events?studentId=X` | Eventos de un alumno específico |

## Eventos monitorizados

- Navegación y cambios de URL
- Peticiones HTTP (método, URL, resourceType)
- Respuestas HTTP (status, URL)
- Clics (tag del elemento)
- Teclas pulsadas (solo la tecla, nunca el contenido)
- Cambio de pestaña (visibilidad)
- Focus / Blur de la ventana
- Intento de popup
- Intento de descarga
- Copy / Paste / Cut
- Salida de pantalla completa

**Nunca se registran:** contraseñas, contenido de inputs, cookies, localStorage, sessionStorage, tokens ni headers de autorización.

## Seguridad

- Los headers sensibles (Authorization, Cookie, etc.) se redactan antes de enviarse
- Las URLs se sanitizan eliminando query strings y credenciales
- Solo se registra el nombre de la tecla, nunca el contenido de inputs
- Los bloqueos (copy/paste/cut/right-click/drag-drop) se inyectan como `addInitScript` antes de cargar la página

## Dashboard

Accede en `http://localhost:8080` tras levantar los contenedores. Muestra:

- Lista de alumnos con estado online/offline
- URL y dominio actual de cada alumno
- Última actividad y contador de eventos
- Timeline en tiempo real con filtros por alumno y tipo de evento
- **Modo profesor**: panel de comandos para enviar órdenes en tiempo real

## Modo Profesor — Comandos en tiempo real

Desde el dashboard, el profesor puede seleccionar un alumno y enviarle comandos:

| Comando | Descripción |
|---|---|
| 🚫 Bloquear URL | Bloquea un dominio en el navegador del alumno |
| 🔗 Abrir URL | Navega a una URL específica |
| ❌ Cerrar pestaña | Cierra una pestaña por índice |
| 📢 Mostrar aviso | Muestra un overlay con un mensaje |
| 🖥 Forzar pantalla completa | Activa el modo fullscreen |
| 📸 Captura de pantalla | Toma un screenshot del navegador del alumno |
| 📑 Pestañas abiertas | Consulta las pestañas activas |
| ⏹ Finalizar examen | Cierra el navegador y muestra pantalla de finalización |

Los comandos también pueden enviarse mediante la API REST:

```http
POST /command
Content-Type: application/json

{
  "targetStudentId": "alumno-01",
  "action": "screenshot",
  "data": {}
}
```

## Licencia

MIT
