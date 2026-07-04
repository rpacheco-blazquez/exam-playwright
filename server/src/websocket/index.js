import { WebSocketServer } from "ws";
import { studentManager } from "../services/student-manager.js";
import { lookupByEquipo } from "../services/student-db.js";
import { logger } from "../utils/logger.js";
import { config } from "../config/index.js";

let wss = null;
const dashboardClients = new Set();

export function createWebSocketServer(server) {
    wss = new WebSocketServer({ server, path: "/ws" });

    wss.on("connection", (ws, req) => {
        const params = new URL(req.url, `http://${req.headers.host}`).searchParams;
        const studentId = params.get("studentId") || "unknown";
        const role = params.get("role") || "student";

        if (role === "dashboard") {
            dashboardClients.add(ws);
            logger.info(`Dashboard conectado`);
        } else {
            studentManager.connect(studentId, ws);
            broadcastStatus();
        }

        ws.on("message", (raw) => {
            try {
                const msg = JSON.parse(raw.toString());

                if (role === "dashboard") {
                    handleDashboardMessage(msg);
                    return;
                }

                const student = studentManager.get(studentId);
                if (!student) return;

                if (msg.type === "heartbeat") {
                    student.updateActivity();
                    return;
                }

                if (msg.type === "register-identity") {
                    const name = msg.data?.name || msg.data?.displayName || "";
                    if (name) {
                        student.setDisplayName(name);
                        broadcastStatus();
                        logger.info(`Alumno ${studentId} identificado como "${name}"`);
                    }
                    return;
                }

                if (msg.type === "lookup-identity") {
                    handleLookupIdentity(ws, studentId, msg.data?.equipo || "");
                    return;
                }

                if (msg.type === "url-change") {
                    student.setUrl(msg.data?.url || "");
                }

                student.addEvent({
                    timestamp: msg.timestamp || new Date().toISOString(),
                    type: msg.type,
                    data: msg.data || {},
                });

                broadcastEvent(studentId, msg);

                if (msg.type === "command-result" || msg.type === "screenshot-result" || msg.type === "active-tab-result") {
                    sendToDashboards({
                        type: msg.type,
                        studentId,
                        ...msg,
                    });
                }
            } catch (err) {
                logger.error("Error procesando mensaje WebSocket", {
                    error: err.message,
                });
            }
        });

        ws.on("close", () => {
            if (role === "dashboard") {
                dashboardClients.delete(ws);
                logger.info("Dashboard desconectado");
            } else {
                studentManager.disconnect(studentId);
                broadcastStatus();
            }
        });

        ws.on("error", (err) => {
            logger.error(`Error WS en ${studentId}`, { error: err.message });
        });
    });

    logger.info(`WebSocket server iniciado en puerto ${config.wsPort}`);
    return wss;
}

function handleDashboardMessage(msg) {
    if (msg.type === "command") {
        const targetId = msg.targetStudentId;
        if (!targetId) {
            logger.warn("Comando sin targetStudentId");
            return;
        }

        const student = studentManager.get(targetId);
        if (!student || !student.ws || student.ws.readyState !== 1) {
            logger.warn(`Alumno ${targetId} no conectado para recibir comando`);
            sendToDashboards({
                type: "command-response",
                targetStudentId: targetId,
                action: msg.data?.action || msg.command?.action,
                success: false,
                error: "Alumno no conectado",
                timestamp: new Date().toISOString(),
            });
            return;
        }

        const commandPayload = {
            type: "command",
            data: msg.data || msg.command || msg,
            timestamp: new Date().toISOString(),
        };

        try {
            student.ws.send(JSON.stringify(commandPayload));
            logger.info(`Comando enviado a ${targetId}: ${commandPayload.data?.action || "desconocido"}`);
        } catch (err) {
            logger.error(`Error enviando comando a ${targetId}`, { error: err.message });
        }
    }
}

function broadcast(data) {
    if (!wss) return;
    const payload = JSON.stringify(data);
    for (const client of wss.clients) {
        if (client.readyState === 1 && !dashboardClients.has(client)) {
            client.send(payload);
        }
    }
}

function sendToDashboards(data) {
    if (!wss) return;
    const payload = JSON.stringify(data);
    for (const client of dashboardClients) {
        if (client.readyState === 1) {
            client.send(payload);
        }
    }
}

function handleLookupIdentity(ws, studentId, equipo) {
    if (!equipo) {
        sendDirect(ws, { type: "lookup-result", success: false, error: "Equipo no especificado" });
        return;
    }

    const alumno = lookupByEquipo(equipo);
    if (!alumno) {
        sendDirect(ws, { type: "lookup-result", success: false, error: `Equipo ${equipo} no encontrado` });
        return;
    }

    const displayName = `${alumno.nombre} ${alumno.apellidos}`;
    const student = studentManager.get(studentId);
    if (student) {
        student.setDisplayName(displayName);
        broadcastStatus();
    }

    sendDirect(ws, {
        type: "lookup-result",
        success: true,
        equipo: alumno.equipo,
        dni: alumno.dni,
        nombre: alumno.nombre,
        apellidos: alumno.apellidos,
        displayName,
    });

    logger.info(`Alumno ${studentId} identificado: ${displayName} (${alumno.equipo})`);
}

function sendDirect(ws, data) {
    if (ws.readyState === 1) {
        ws.send(JSON.stringify(data));
    }
}

function broadcastStatus() {
    const status = {
        type: "status-update",
        students: studentManager.getAll(),
    };
    const payload = JSON.stringify(status);
    for (const client of wss.clients) {
        if (client.readyState === 1) {
            client.send(payload);
        }
    }
}

function broadcastEvent(studentId, event) {
    broadcast({
        type: "new-event",
        studentId,
        event,
    });
}

export { broadcastStatus, broadcastEvent };
