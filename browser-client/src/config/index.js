import dotenv from "dotenv";

dotenv.config({ path: new URL("../../.env", import.meta.url) });

export const config = {
    studentId: process.env.STUDENT_ID || "unknown",
    targetUrl: process.env.TARGET_URL || "https://example.com",
    serverWsUrl: process.env.SERVER_WS_URL || "ws://localhost:3000/ws",
    headless: process.env.HEADLESS === "true",
    kioskMode: process.env.KIOSK_MODE !== "false",

    blockCopy: process.env.BLOCK_COPY !== "false",
    blockPaste: process.env.BLOCK_PASTE !== "false",
    blockCut: process.env.BLOCK_CUT !== "false",
    blockRightClick: process.env.BLOCK_RIGHT_CLICK !== "false",
    blockDragDrop: process.env.BLOCK_DRAG_DROP !== "false",
    blockDownloads: process.env.BLOCK_DOWNLOADS !== "false",
    blockPopups: process.env.BLOCK_POPUPS !== "false",
    blockCtrlC: process.env.BLOCK_CTRL_C !== "false",
    blockCtrlV: process.env.BLOCK_CTRL_V !== "false",
    blockCtrlX: process.env.BLOCK_CTRL_X !== "false",

    logLevel: process.env.LOG_LEVEL || "info",
};
