import express from "express";
import cors from "cors";
import http from "node:http";
import { config } from "./config/index.js";
import { createWebSocketServer } from "./websocket/index.js";
import { getStudents, getStudent, getEvents, sendCommand } from "./controllers/student-controller.js";
import { logger } from "./utils/logger.js";

const app = express();

app.use(cors({ origin: config.corsOrigin }));
app.use(express.json());

app.get("/students", getStudents);
app.get("/students/:id", getStudent);
app.get("/events", getEvents);
app.post("/command", sendCommand);

const server = http.createServer(app);

createWebSocketServer(server);

server.listen(config.port, () => {
    logger.info(`Servidor HTTP escuchando en puerto ${config.port}`);
    logger.info(`WebSocket disponible en ws://localhost:${config.port}/ws`);
});
