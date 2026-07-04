import { studentManager } from "../services/student-manager.js";

export function getStudents(req, res) {
    res.json(studentManager.getAll());
}

export function getStudent(req, res) {
    const student = studentManager.get(req.params.id);
    if (!student) {
        return res.status(404).json({ error: "Alumno no encontrado" });
    }
    res.json({
        ...student.toJSON(),
        events: student.events.slice(-200),
    });
}

export function getEvents(req, res) {
    const { studentId } = req.query;
    if (studentId) {
        return res.json(studentManager.getEvents(studentId));
    }
    res.json(studentManager.getAllEvents());
}

export function sendCommand(req, res) {
    const { targetStudentId, action, data = {} } = req.body;

    if (!targetStudentId || !action) {
        return res.status(400).json({ error: "Faltan targetStudentId o action" });
    }

    const student = studentManager.get(targetStudentId);
    if (!student || !student.ws || student.ws.readyState !== 1) {
        return res.status(404).json({ error: "Alumno no conectado" });
    }

    const commandPayload = {
        type: "command",
        data: { action, ...data },
        timestamp: new Date().toISOString(),
    };

    try {
        student.ws.send(JSON.stringify(commandPayload));
    } catch (err) {
        return res.status(500).json({ error: "Error enviando comando", detail: err.message });
    }

    res.json({ ok: true, targetStudentId, action });
}
