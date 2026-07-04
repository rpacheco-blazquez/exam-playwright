const SENSITIVE_HEADERS = [
    "authorization",
    "cookie",
    "set-cookie",
    "x-api-key",
    "x-auth-token",
    "proxy-authorization",
];

export function sanitizeHeaders(headers) {
    if (!headers) return {};

    if (typeof headers === "function") {
        try {
            headers = headers();
        } catch {
            return {};
        }
    }

    const sanitized = {};
    for (const [key, value] of Object.entries(headers)) {
        if (SENSITIVE_HEADERS.includes(key.toLowerCase())) {
            sanitized[key] = "[REDACTED]";
        } else {
            sanitized[key] = value;
        }
    }
    return sanitized;
}

export function sanitizeUrl(url) {
    if (!url) return "";
    try {
        const parsed = new URL(url);
        parsed.search = "";
        parsed.hash = "";
        parsed.username = "";
        parsed.password = "";
        return parsed.toString();
    } catch {
        return url;
    }
}

export function extractDomain(url) {
    if (!url) return "";
    try {
        return new URL(url).hostname;
    } catch {
        return "";
    }
}
