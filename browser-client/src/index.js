import { config } from "./config/index.js";
import { logger } from "./utils/logger.js";
import { WebSocketClient } from "./websocket/client.js";
import { createBrowser } from "./playwright/browser.js";
import { handleCommand } from "./commands/handler.js";

let shuttingDown = false;

async function main() {
    logger.info(`Iniciando cliente de examen para alumno: ${config.studentId}`);
    logger.info(`URL objetivo: ${config.targetUrl}`);
    logger.info(`Servidor WebSocket: ${config.serverWsUrl}`);

    let browser = null;
    let context = null;
    let page = null;
    let healthCheck = null;
    let wsClient = null;

    async function cleanup() {
        clearInterval(healthCheck);
        healthCheck = null;
        if (wsClient) {
            wsClient.close();
            wsClient = null;
        }
        if (browser) {
            await browser.close().catch(() => { });
            browser = null;
            context = null;
            page = null;
        }
    }

    async function runBrowserCycle() {
        wsClient = new WebSocketClient(config.serverWsUrl, config.studentId);

        wsClient.onStatusChange = (connected) => {
            logger.info(connected ? "Conectado al servidor" : "Desconectado del servidor");
        };

        try {
            await wsClient.connect();
        } catch {
            logger.warn("No se pudo conectar al WebSocket, continuando...");
        }

        try {
            const result = await createBrowser((type, data) => {
                wsClient?.send(type, data);
            });
            browser = result.browser;
            context = result.context;
            page = result.page;
            logger.info("Navegador iniciado correctamente");

            return new Promise((resolve) => {
                browser.on("disconnected", () => {
                    logger.info("Navegador desconectado. Reiniciando...");
                    resolve();
                });

                page.on("close", () => {
                    logger.info("Página cerrada. Reiniciando...");
                    resolve();
                });

                healthCheck = setInterval(() => {
                    try {
                        const contexts = browser?.contexts();
                        const allClosed = !contexts || contexts.length === 0 ||
                            contexts.every((ctx) => ctx.pages().length === 0);
                        if (allClosed) {
                            logger.info("Navegador sin páginas. Reiniciando...");
                            resolve();
                        }
                    } catch {
                        logger.info("Navegador inaccesible. Reiniciando...");
                        resolve();
                    }
                }, 1500);

                wsClient.onMessage = (msg) => {
                    if (msg.type === "command" && browser && context && page) {
                        handleCommand(
                            { browser, context, page, sendEvent: (t, d) => wsClient?.send(t, d), config },
                            msg.data || msg
                        );
                    }
                    if (msg.type === "lookup-result" && page) {
                        logger.info("Lookup result recibido del servidor", msg);
                        page.evaluate((result) => {
                            if (window.__examOnLookupResult) {
                                window.__examOnLookupResult(result);
                            }
                        }, msg).catch(() => { });
                    }
                };
            });
        } catch (err) {
            logger.error("Error al iniciar el navegador, reintentando en 3s...", { error: err.message });
            await new Promise((r) => setTimeout(r, 3000));
        }
    }

    while (!shuttingDown) {
        await runBrowserCycle();
        await cleanup();
        if (!shuttingDown) {
            logger.info("Reiniciando ciclo del navegador...");
            await new Promise((r) => setTimeout(r, 1500));
        }
    }

    logger.info("Cliente finalizado.");
    process.exit(0);
}

const shutdown = async () => {
    shuttingDown = true;
    logger.info("Cerrando cliente...");
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
process.on("uncaughtException", (err) => {
    logger.error("Excepción no capturada", { error: err.message });
});
process.on("unhandledRejection", (reason) => {
    logger.error("Promesa rechazada no manejada", { reason });
});

main();
