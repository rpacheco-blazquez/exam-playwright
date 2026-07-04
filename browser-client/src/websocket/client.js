import WebSocket from "ws";
import { logger } from "../utils/logger.js";

export class WebSocketClient {
    constructor(url, studentId) {
        this.url = `${url}?studentId=${encodeURIComponent(studentId)}`;
        this.studentId = studentId;
        this.ws = null;
        this.reconnectDelay = 1000;
        this.maxReconnectDelay = 30000;
        this.heartbeatInterval = null;
        this.onMessage = null;
        this.onStatusChange = null;
    }

    connect() {
        return new Promise((resolve, reject) => {
            try {
                this.ws = new WebSocket(this.url);

                this.ws.on("open", () => {
                    logger.info("WebSocket conectado al servidor");
                    this.reconnectDelay = 1000;
                    this.#startHeartbeat();
                    this.onStatusChange?.(true);
                    resolve();
                });

                this.ws.on("message", (raw) => {
                    try {
                        const data = JSON.parse(raw.toString());
                        this.onMessage?.(data);
                    } catch {
                        // ignorar mensajes no JSON
                    }
                });

                this.ws.on("close", () => {
                    logger.warn("WebSocket cerrado, reconectando...");
                    this.#stopHeartbeat();
                    this.onStatusChange?.(false);
                    this.#scheduleReconnect();
                });

                this.ws.on("error", (err) => {
                    logger.error("Error WebSocket", { error: err.message });
                });
            } catch (err) {
                logger.error("Fallo al crear WebSocket", { error: err.message });
                this.#scheduleReconnect();
                reject(err);
            }
        });
    }

    send(type, data = {}) {
        if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;

        const payload = {
            studentId: this.studentId,
            timestamp: new Date().toISOString(),
            type,
            data,
        };

        try {
            this.ws.send(JSON.stringify(payload));
        } catch (err) {
            logger.error("Error enviando evento", { error: err.message, type });
        }

        if (type !== "heartbeat") {
            logger.debug(`Evento enviado: ${type}`, data);
        }
    }

    #startHeartbeat() {
        this.#stopHeartbeat();
        this.heartbeatInterval = setInterval(() => {
            this.send("heartbeat");
        }, 5000);
    }

    #stopHeartbeat() {
        if (this.heartbeatInterval) {
            clearInterval(this.heartbeatInterval);
            this.heartbeatInterval = null;
        }
    }

    #scheduleReconnect() {
        setTimeout(() => {
            logger.info(`Intentando reconexión...`);
            this.connect().catch(() => { });
        }, this.reconnectDelay);

        this.reconnectDelay = Math.min(
            this.reconnectDelay * 2,
            this.maxReconnectDelay
        );
    }

    close() {
        this.#stopHeartbeat();
        if (this.ws) {
            this.ws.close();
            this.ws = null;
        }
    }
}
