import { logger } from "../utils/logger.js";

/**
 * @param {object} params
 * @param {import("playwright").Browser} params.browser
 * @param {import("playwright").BrowserContext} params.context
 * @param {import("playwright").Page} params.page
 * @param {function} params.sendEvent
 * @param {object} params.config
 */
export async function handleCommand({ browser, context, page, sendEvent, _config }, command) {
    const { action, data = {} } = command;

    logger.info(`Ejecutando comando: ${action}`, data);

    try {
        switch (action) {
            case "block-url": {
                const blockedDomain = data.domain || data.url;
                if (!blockedDomain) {
                    sendEvent("command-result", { action, success: false, error: "Falta domain o url" });
                    return;
                }
                await context.route(`**/*${blockedDomain}/**`, (route) => route.abort("blockedbyclient"));
                await context.route(`**://${blockedDomain}/**`, (route) => route.abort("blockedbyclient"));
                sendEvent("command-result", { action, success: true, blockedDomain });
                break;
            }

            case "open-url": {
                const url = data.url;
                if (!url) {
                    sendEvent("command-result", { action, success: false, error: "Falta url" });
                    return;
                }
                await page.goto(url, { waitUntil: "domcontentloaded" });
                sendEvent("command-result", { action, success: true, url });
                break;
            }

            case "close-tab": {
                const pages = context.pages();
                if (pages.length <= 1) {
                    sendEvent("command-result", { action, success: false, error: "Solo hay una pestaña" });
                    return;
                }
                const targetIndex = data.tabIndex ?? pages.length - 1;
                const targetPage = pages[targetIndex];
                if (!targetPage || targetPage === page) {
                    sendEvent("command-result", { action, success: false, error: "No se puede cerrar la pestaña principal" });
                    return;
                }
                await targetPage.close();
                sendEvent("command-result", { action, success: true, closedTab: targetIndex });
                break;
            }

            case "show-notice": {
                const message = data.message || "Aviso del profesor";
                const duration = data.duration || 5000;
                await page.evaluate(({ msg, dur }) => {
                    const existing = document.getElementById("__exam_notice_overlay");
                    if (existing) existing.remove();

                    const overlay = document.createElement("div");
                    overlay.id = "__exam_notice_overlay";
                    overlay.style.cssText =
                        "position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.85);z-index:999999;display:flex;align-items:center;justify-content:center;font-family:sans-serif;";
                    overlay.innerHTML = `<div style="background:#1a1d27;color:#fff;padding:32px 48px;border-radius:12px;text-align:center;max-width:500px;border:2px solid #4f8ff7;"><p style="font-size:1.3rem;margin:0 0 8px;">📢 Aviso del profesor</p><p style="font-size:1rem;opacity:0.85;">${msg}</p></div>`;
                    document.body.appendChild(overlay);

                    setTimeout(() => overlay.remove(), dur);
                }, { msg: message, dur: duration });
                sendEvent("command-result", { action, success: true, message });
                break;
            }

            case "force-fullscreen": {
                await page.evaluate(() => {
                    if (!document.fullscreenElement) {
                        document.documentElement.requestFullscreen().catch(() => { });
                    }
                });
                sendEvent("command-result", { action, success: true });
                break;
            }

            case "end-exam": {
                sendEvent("command-result", { action, success: true, message: "Examen finalizado" });
                logger.info("Examen finalizado por el profesor. Cerrando navegador...");
                await page.evaluate(() => {
                    document.body.innerHTML =
                        '<div style="display:flex;align-items:center;justify-content:center;height:100vh;font-family:sans-serif;background:#0f1117;color:#e1e4ed;"><div style="text-align:center;"><h1 style="font-size:2rem;color:#ef4444;">⏹ Examen finalizado</h1><p style="margin-top:12px;color:#6b7084;">El profesor ha dado por finalizado el examen.</p></div></div>';
                });
                setTimeout(async () => {
                    await browser.close();
                    process.exit(0);
                }, 2000);
                break;
            }

            case "screenshot": {
                const screenshot = await page.screenshot({ type: "png", fullPage: false });
                const base64 = screenshot.toString("base64");
                sendEvent("screenshot-result", { base64, timestamp: new Date().toISOString() });
                break;
            }

            case "get-active-tab": {
                const pages = context.pages();
                const currentUrl = page.url();
                const tabs = pages.map((p, i) => ({
                    index: i,
                    url: p.url(),
                    title: p.title ? "..." : "",
                    isActive: p === page,
                }));
                // Resolve titles
                for (const tab of tabs) {
                    try {
                        tab.title = await pages[tab.index].title();
                    } catch {
                        tab.title = "(sin título)";
                    }
                }
                sendEvent("active-tab-result", {
                    currentUrl,
                    tabs,
                    activeIndex: pages.indexOf(page),
                });
                break;
            }

            default:
                sendEvent("command-result", { action, success: false, error: `Acción desconocida: ${action}` });
        }
    } catch (err) {
        logger.error(`Error ejecutando comando ${action}`, { error: err.message });
        sendEvent("command-result", { action, success: false, error: err.message });
    }
}
