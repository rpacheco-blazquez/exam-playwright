import { chromium } from "playwright";
import { config } from "../config/index.js";
import { logger } from "../utils/logger.js";
import { createBlockScript } from "../events/dom-script.js";
import { setupPageListeners } from "../events/page-listeners.js";

function buildArgs() {
    const args = [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-dev-shm-usage",
        "--disable-blink-features=AutomationControlled",
    ];

    if (config.kioskMode) {
        args.push(
            "--start-fullscreen",
            "--start-maximized",
            "--disable-infobars",
            "--no-first-run",
            "--disable-session-crashed-bubble",
            "--disable-prompt-on-repost",
            "--disable-features=TranslateUI",
        );
    }

    return args;
}

function buildViewport() {
    if (config.kioskMode) {
        return { width: 1920, height: 1080 };
    }
    return { width: 1280, height: 720 };
}

async function applyFullscreen(page) {
    try {
        const cdp = await page.context().newCDPSession(page);
        const { windowId } = await Promise.race([
            cdp.send("Browser.getWindowForTarget"),
            new Promise((_, reject) => setTimeout(() => reject(new Error("CDP timeout")), 5000)),
        ]);
        await cdp.send("Browser.setWindowBounds", { windowId, bounds: { windowState: "fullscreen" } });
        await new Promise((r) => setTimeout(r, 400));
        const { bounds } = await cdp.send("Browser.getWindowBounds", { windowId });
        await page.setViewportSize({ width: bounds.width, height: bounds.height });
        logger.info("Fullscreen aplicado: " + bounds.width + "x" + bounds.height);
    } catch (err) {
        logger.warn("Fullscreen falló: " + err.message);
    }
}

export async function createBrowser(sendEvent) {
    const args = buildArgs();

    logger.info(
        config.kioskMode
            ? "Iniciando Chromium en modo examen (fullscreen + pestañas)"
            : "Iniciando Chromium en modo normal"
    );

    const browser = await chromium.launch({
        headless: false,
        args,
    });

    const viewport = buildViewport();
    const context = await browser.newContext({ viewport });

    const blockScript = createBlockScript(config);
    await context.addInitScript(blockScript);

    if (config.blockPopups) {
        await context.route("**/*", (route) => {
            route.continue();
        });
    }

    const page = await context.newPage();

    await page.exposeFunction("notifyEvent", (type, dataStr) => {
        try {
            const data = typeof dataStr === "string" ? JSON.parse(dataStr) : dataStr;
            sendEvent(type, data);
        } catch {
            sendEvent(type, {});
        }
    });

    // Expone cierre de ventana para que el botón ✕ del kiosco funcione
    await page.exposeFunction("closeExamWindow", () => {
        page.close().catch(() => { });
    });

    // Captura console.log del navegador y los imprime en el terminal
    page.on("console", (msg) => {
        logger.info("[BROWSER] " + msg.text());
    });
    page.on("pageerror", (err) => {
        logger.error("[BROWSER ERROR] " + err.message);
    });

    setupPageListeners(page, sendEvent);

    logger.info(`Navegando a ${config.targetUrl}`);
    try {
        await page.goto(config.targetUrl, { waitUntil: "load", timeout: 15000 });

        if (config.kioskMode) {
            await applyFullscreen(page);

            // Reaplicar fullscreen e inyectar identidad al abrir pestañas nuevas
            context.on("page", (newPage) => {
                setTimeout(async () => {
                    try {
                        // Leer datos de identidad de la pestaña principal
                        const savedData = await page.evaluate(() => window.__examStudentData);
                        logger.info("[SHARE] datos leidos de pestaña principal: " + JSON.stringify(savedData));
                        if (savedData) {
                            logger.info("[SHARE] inyectando datos en nueva pestaña...");
                            await newPage.evaluate((data) => {
                                console.log("[EXAM SHARE] recibiendo datos en nueva pestaña:", JSON.stringify(data));
                                window.__examStudentData = data;
                            }, savedData);
                            logger.info("[SHARE] datos inyectados correctamente");
                        } else {
                            logger.info("[SHARE] no hay datos que compartir (aún no se identificó)");
                        }
                        await newPage.waitForLoadState("domcontentloaded", { timeout: 5000 });
                        await applyFullscreen(newPage);
                    } catch (err) {
                        logger.warn("[SHARE] error en nueva pestaña: " + err.message);
                    }
                }, 300);
            });
        }
    } catch (err) {
        logger.error(`Fallo al cargar ${config.targetUrl}: ${err.message}`);
        logger.info("Mostrando página de error en su lugar");
        await page.setContent(`
      <html><body style="background:#0f1117;color:#e1e4ed;display:flex;align-items:center;justify-content:center;height:100vh;font-family:sans-serif;">
        <div style="text-align:center">
          <h1 style="color:#ef4444">⚠ Error de conexión</h1>
          <p>No se pudo cargar: <code>${config.targetUrl}</code></p>
          <p style="color:#6b7084;font-size:0.85rem;margin-top:16px">Revisa tu conexión a internet o cambia TARGET_URL en browser-client/.env</p>
          <p style="color:#6b7084;font-size:0.75rem">${err.message}</p>
        </div>
      </body></html>
    `);
    }

    return { browser, context, page };
}