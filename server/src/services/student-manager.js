import { Student } from "../models/student.js";
import { logger } from "../utils/logger.js";

class StudentManager {
    #students = new Map();

    getOrCreate(id) {
        if (!this.#students.has(id)) {
            this.#students.set(id, new Student(id));
            logger.info(`Nuevo alumno registrado: ${id}`);
        }
        return this.#students.get(id);
    }

    get(id) {
        return this.#students.get(id) || null;
    }

    getAll() {
        return Array.from(this.#students.values()).map((s) => s.toJSON());
    }

    getEvents(id) {
        const student = this.#students.get(id);
        return student ? student.events : [];
    }

    getAllEvents() {
        const all = [];
        for (const [id, student] of this.#students) {
            for (const event of student.events) {
                all.push({ studentId: id, ...event });
            }
        }
        all.sort((a, b) => new Date(b.receivedAt) - new Date(a.receivedAt));
        return all.slice(0, 1000);
    }

    disconnect(id) {
        const student = this.#students.get(id);
        if (student) {
            student.disconnect();
            logger.info(`Alumno desconectado: ${id}`);
        }
    }

    connect(id, ws) {
        const student = this.getOrCreate(id);
        student.connect(ws);
        logger.info(`Alumno conectado: ${id}`);
        return student;
    }

    remove(id) {
        this.#students.delete(id);
        logger.info(`Alumno eliminado: ${id}`);
    }
}

export const studentManager = new StudentManager();
