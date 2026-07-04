import dotenv from "dotenv";

dotenv.config({ path: new URL("../../../.env", import.meta.url) });

export const config = {
    port: parseInt(process.env.PORT, 10) || 3000,
    wsPort: parseInt(process.env.WS_PORT, 10) || 3001,
    corsOrigin: process.env.CORS_ORIGIN || "*",
    logLevel: process.env.LOG_LEVEL || "info",
};
