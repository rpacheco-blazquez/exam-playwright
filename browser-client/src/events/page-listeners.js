import { sanitizeHeaders, sanitizeUrl, extractDomain } from "../utils/sanitize.js";

export function setupPageListeners(page, sendEvent) {
    page.on("request", (request) => {
        const url = sanitizeUrl(request.url());
        sendEvent("request", {
            url,
            domain: extractDomain(url),
            method: request.method(),
            resourceType: request.resourceType(),
            headers: sanitizeHeaders(request.headers()),
        });
    });

    page.on("response", (response) => {
        const url = sanitizeUrl(response.url());
        sendEvent("response", {
            url,
            domain: extractDomain(url),
            status: response.status(),
            statusText: response.statusText(),
            headers: sanitizeHeaders(response.headers()),
        });
    });

    page.on("framenavigated", (frame) => {
        if (frame === page.mainFrame()) {
            const url = sanitizeUrl(frame.url());
            sendEvent("navigation", { url, domain: extractDomain(url) });
            sendEvent("url-change", { url, domain: extractDomain(url) });
        }
    });

    page.on("popup", (popup) => {
        sendEvent("popup-attempt", { url: sanitizeUrl(popup.url()) });
    });

    page.on("download", (download) => {
        sendEvent("download-attempt", {
            suggestedFilename: download.suggestedFilename(),
            url: sanitizeUrl(download.url()),
        });
    });

    page.on("pageerror", (error) => {
        sendEvent("page-error", { message: error.message });
    });
}
