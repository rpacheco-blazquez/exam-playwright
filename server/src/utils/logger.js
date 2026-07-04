import { config } from "../config/index.js";

const LEVELS = { debug: 0, info: 1, warn: 2, error: 3 };
const currentLevel = LEVELS[config.logLevel] ?? LEVELS.info;

function timestamp() {
    return new Date().toISOString();
}

export const logger = {
    debug: (msg, meta = {}) => {
        if (currentLevel <= LEVELS.debug) {
            console.debug(`[${timestamp()}] [DEBUG] ${msg}`, meta);
        }
    },
    info: (msg, meta = {}) => {
        if (currentLevel <= LEVELS.info) {
            console.info(`[${timestamp()}] [INFO] ${msg}`, meta);
        }
    },
    warn: (msg, meta = {}) => {
        if (currentLevel <= LEVELS.warn) {
            console.warn(`[${timestamp()}] [WARN] ${msg}`, meta);
        }
    },
    error: (msg, meta = {}) => {
        if (currentLevel <= LEVELS.error) {
            console.error(`[${timestamp()}] [ERROR] ${msg}`, meta);
        }
    },
};
