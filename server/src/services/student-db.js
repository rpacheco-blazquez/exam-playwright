import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { logger } from "../utils/logger.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CSV_PATH = path.join(__dirname, "..", "..", "data", "students.csv");

let db = null;

function loadCsv() {
    const raw = fs.readFileSync(CSV_PATH, "utf-8");
    const lines = raw.trim().split("\n");
    const headers = lines[0].split(",").map((h) => h.trim());

    const rows = [];
    for (let i = 1; i < lines.length; i++) {
        const values = lines[i].split(",").map((v) => v.trim());
        const row = {};
        headers.forEach((h, idx) => {
            row[h] = values[idx] || "";
        });
        rows.push(row);
    }

    logger.info(`CSV cargado: ${rows.length} alumnos`);
    return rows;
}

function getDb() {
    if (!db) {
        db = loadCsv();
    }
    return db;
}

export function lookupByEquipo(equipo) {
    const normalized = String(equipo).trim().toUpperCase();
    const students = getDb();
    return students.find((s) => s.equipo.toUpperCase() === normalized) || null;
}

export function reloadDb() {
    db = null;
    return getDb();
}
