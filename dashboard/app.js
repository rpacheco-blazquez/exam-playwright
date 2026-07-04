(function () {
    const WS_URL = "ws://localhost:3000/ws?studentId=dashboard&role=dashboard";

    const $connectionStatus = document.getElementById("connectionStatus");
    const $studentCount = document.getElementById("studentCount");
    const $studentList = document.getElementById("studentList");
    const $timeline = document.getElementById("timeline");
    const $filterStudent = document.getElementById("filterStudent");
    const $filterType = document.getElementById("filterType");
    const $clearFilter = document.getElementById("clearFilter");

    const $cmdTargetStudent = document.getElementById("cmdTargetStudent");
    const $cmdAction = document.getElementById("cmdAction");
    const $cmdExtraFields = document.getElementById("cmdExtraFields");
    const $cmdSend = document.getElementById("cmdSend");
    const $cmdLog = document.getElementById("cmdLog");

    let ws = null;
    let students = [];
    let events = [];
    let commandLog = [];
    let reconnectTimer = null;
    let reconnectDelay = 1000;

    function connect() {
        ws = new WebSocket(WS_URL);

        ws.onopen = () => {
            $connectionStatus.textContent = "Conectado";
            $connectionStatus.className = "status-badge connected";
            reconnectDelay = 1000;
        };

        ws.onclose = () => {
            $connectionStatus.textContent = "Desconectado";
            $connectionStatus.className = "status-badge disconnected";
            scheduleReconnect();
        };

        ws.onerror = () => {
            ws.close();
        };

        ws.onmessage = (raw) => {
            try {
                const msg = JSON.parse(raw.data);
                handleMessage(msg);
            } catch { /* ignorar */ }
        };
    }

    function scheduleReconnect() {
        clearTimeout(reconnectTimer);
        reconnectTimer = setTimeout(() => {
            reconnectDelay = Math.min(reconnectDelay * 2, 15000);
            connect();
        }, reconnectDelay);
    }

    function handleMessage(msg) {
        if (msg.type === "status-update") {
            students = msg.students || [];
            renderStudents();
            updateCommandTargets();
        }

        if (msg.type === "new-event") {
            events.unshift({
                studentId: msg.studentId,
                ...msg.event,
            });
            if (events.length > 500) {
                events = events.slice(0, 500);
            }
            renderTimeline();
        }

        if (msg.type === "command-result" || msg.type === "command-response") {
            commandLog.unshift({
                studentId: msg.studentId || msg.targetStudentId,
                action: msg.action || msg.data?.action,
                success: msg.success,
                error: msg.error,
                timestamp: msg.timestamp || new Date().toISOString(),
            });
            if (commandLog.length > 50) commandLog = commandLog.slice(0, 50);
            renderCommandLog();
        }

        if (msg.type === "screenshot-result") {
            commandLog.unshift({
                studentId: msg.studentId,
                action: "screenshot",
                success: true,
                screenshot: msg.base64 || msg.data?.base64,
                timestamp: msg.timestamp || new Date().toISOString(),
            });
            if (commandLog.length > 50) commandLog = commandLog.slice(0, 50);
            renderCommandLog();
        }

        if (msg.type === "active-tab-result") {
            const data = msg.data || msg;
            const tabs = data.tabs || [];
            const tabList = tabs.map((t) => `${t.index}: ${t.title || t.url}`).join(" | ");
            commandLog.unshift({
                studentId: msg.studentId,
                action: "get-active-tab",
                success: true,
                tabInfo: tabList || data.currentUrl,
                timestamp: msg.timestamp || new Date().toISOString(),
            });
            if (commandLog.length > 50) commandLog = commandLog.slice(0, 50);
            renderCommandLog();
        }
    }

    function renderStudents() {
        $studentCount.textContent = `${students.length} alumno${students.length !== 1 ? "s" : ""}`;

        if (students.length === 0) {
            $studentList.innerHTML = '<p class="empty-state">Esperando conexiones...</p>';
            return;
        }

        $studentList.innerHTML = students
            .map(
                (s) => `
        <div class="student-card">
          <div class="student-card-header">
            <span class="student-card-id">🎓 ${escapeHtml(s.displayName || s.studentId)}</span>
            <span class="student-card-status ${s.connected ? "online" : "offline"}"></span>
          </div>
          <div class="student-card-detail">URL: <span>${escapeHtml(s.currentUrl || "-")}</span></div>
          <div class="student-card-detail">Dominio: <span>${escapeHtml(s.currentDomain || "-")}</span></div>
          <div class="student-card-detail">Actividad: <span>${formatTime(s.lastActivity)}</span></div>
          <div class="student-card-detail">Eventos: <span>${s.eventCount}</span></div>
          ${s.displayName && s.displayName !== s.studentId ? `<div class="student-card-detail">ID interno: <span>${escapeHtml(s.studentId)}</span></div>` : ""}
        </div>
      `
            )
            .join("");
    }

    function getDisplayName(id) {
        const s = students.find((st) => st.studentId === id);
        return s?.displayName || id;
    }

    function renderTimeline() {
        const filterStudent = $filterStudent.value.toLowerCase();
        const filterType = $filterType.value;

        let filtered = events;
        if (filterStudent) {
            filtered = filtered.filter((e) => {
                const name = getDisplayName(e.studentId).toLowerCase();
                return name.includes(filterStudent) || e.studentId.toLowerCase().includes(filterStudent);
            });
        }
        if (filterType) {
            filtered = filtered.filter((e) => e.type === filterType);
        }

        if (filtered.length === 0) {
            $timeline.innerHTML = '<p class="empty-state">Sin eventos</p>';
            return;
        }

        $timeline.innerHTML = filtered
            .slice(0, 200)
            .map(
                (e) => `
        <div class="timeline-event">
          <span class="event-time">${formatTime(e.timestamp)}</span>
          <span class="event-student" title="${escapeHtml(e.studentId)}">${escapeHtml(getDisplayName(e.studentId))}</span>
          <span class="event-type ${e.type}">${e.type}</span>
          <span class="event-data">${formatEventData(e.type, e.data)}</span>
        </div>
      `
            )
            .join("");
    }

    function formatEventData(type, data) {
        if (!data) return "";
        switch (type) {
            case "url-change":
            case "navigation":
                return `URL: ${escapeHtml(data.url || "")} | Dominio: ${escapeHtml(data.domain || "")}`;
            case "click":
                return `Elemento: ${escapeHtml(data.tag || "desconocido")}`;
            case "keydown":
                return `Tecla: ${escapeHtml(data.key || "")} (Ctrl: ${data.ctrl ? "Sí" : "No"})`;
            case "request":
                return `${data.method || ""} ${escapeHtml(data.url || "")}`;
            case "response":
                return `${data.status || ""} ${escapeHtml(data.url || "")}`;
            case "copy":
            case "paste":
            case "cut":
                return "Intento detectado";
            case "popup-attempt":
                return `Popup: ${escapeHtml(data.url || "")}`;
            case "download-attempt":
                return `Archivo: ${escapeHtml(data.suggestedFilename || data.url || "")}`;
            case "tab-visibility":
                return data.hidden ? "Pestaña oculta" : "Pestaña visible";
            case "fullscreen-exit":
                return "Salida de pantalla completa";
            case "fullscreen-exit-attempt":
                return "⚠ Intento de salir de pantalla completa (bloqueado)";
            case "blocked-key-combination":
                return `Tecla bloqueada: ${escapeHtml(data.key || "")}${data.ctrl ? " + Ctrl" : ""}${data.alt ? " + Alt" : ""}`;
            case "focus":
                return "Ventana enfocada";
            case "blur":
                return "Ventana desenfocada";
            case "page-error":
                return escapeHtml(data.message || "");
            default:
                return escapeHtml(JSON.stringify(data));
        }
    }

    function formatTime(ts) {
        if (!ts) return "-";
        const d = new Date(ts);
        return d.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    }

    function escapeHtml(str) {
        if (!str) return "";
        const div = document.createElement("div");
        div.textContent = str;
        return div.innerHTML;
    }

    function updateCommandTargets() {
        const currentVal = $cmdTargetStudent.value;
        $cmdTargetStudent.innerHTML = '<option value="">Seleccionar alumno...</option>';
        for (const s of students) {
            if (s.studentId === "dashboard") continue;
            const sel = s.studentId === currentVal ? " selected" : "";
            $cmdTargetStudent.innerHTML += `<option value="${escapeHtml(s.studentId)}"${sel}>${escapeHtml(s.displayName || s.studentId)} ${s.connected ? "🟢" : "🔴"}</option>`;
        }
    }

    $cmdAction.addEventListener("change", () => {
        const action = $cmdAction.value;
        $cmdExtraFields.innerHTML = "";

        if (action === "block-url" || action === "open-url") {
            $cmdExtraFields.innerHTML = `
        <label class="cmd-label">URL / Dominio</label>
        <input type="text" id="cmdUrlInput" class="cmd-input" placeholder="${action === "block-url" ? "ej: youtube.com" : "https://..."}" />
      `;
        } else if (action === "show-notice") {
            $cmdExtraFields.innerHTML = `
        <label class="cmd-label">Mensaje</label>
        <input type="text" id="cmdNoticeMsg" class="cmd-input" placeholder="Texto del aviso..." value="Por favor, mantén la atención en el examen." />
        <label class="cmd-label">Duración (ms)</label>
        <input type="number" id="cmdNoticeDuration" class="cmd-input" value="5000" min="1000" max="30000" />
      `;
        } else if (action === "close-tab") {
            $cmdExtraFields.innerHTML = `
        <label class="cmd-label">Índice de pestaña (0 = primera)</label>
        <input type="number" id="cmdTabIndex" class="cmd-input" value="1" min="1" />
      `;
        }
    });

    $cmdSend.addEventListener("click", () => {
        const targetStudentId = $cmdTargetStudent.value;
        const action = $cmdAction.value;

        if (!targetStudentId) {
            alert("Selecciona un alumno destino.");
            return;
        }
        if (!action) {
            alert("Selecciona una acción.");
            return;
        }

        if (!ws || ws.readyState !== WebSocket.OPEN) {
            alert("No hay conexión con el servidor.");
            return;
        }

        const data = {};

        if (action === "block-url" || action === "open-url") {
            const urlInput = document.getElementById("cmdUrlInput");
            data.url = urlInput?.value?.trim() || "";
            if (!data.url) {
                alert("Introduce una URL o dominio.");
                return;
            }
        }

        if (action === "show-notice") {
            data.message = document.getElementById("cmdNoticeMsg")?.value?.trim() || "Aviso del profesor";
            data.duration = parseInt(document.getElementById("cmdNoticeDuration")?.value, 10) || 5000;
        }

        if (action === "close-tab") {
            data.tabIndex = parseInt(document.getElementById("cmdTabIndex")?.value, 10) || 1;
        }

        ws.send(JSON.stringify({
            type: "command",
            targetStudentId,
            data: { action, ...data },
        }));

        commandLog.unshift({
            studentId: targetStudentId,
            action,
            success: null,
            timestamp: new Date().toISOString(),
        });
        if (commandLog.length > 50) commandLog = commandLog.slice(0, 50);
        renderCommandLog();
    });

    function renderCommandLog() {
        if (commandLog.length === 0) {
            $cmdLog.innerHTML = '<p class="empty-state">Sin comandos enviados</p>';
            return;
        }

        $cmdLog.innerHTML = commandLog
            .map((c) => {
                let icon = "⏳";
                if (c.success === true) icon = "✅";
                else if (c.success === false) icon = "❌";

                let detail = "";
                if (c.error) detail = ` — ${escapeHtml(c.error)}`;
                else if (c.screenshot) detail = ` <br><img src="data:image/png;base64,${c.screenshot}" class="cmd-screenshot" title="Captura" />`;
                else if (c.tabInfo) detail = ` — ${escapeHtml(c.tabInfo)}`;

                return `
          <div class="cmd-log-entry ${c.success === true ? "success" : c.success === false ? "error" : ""}">
            <span class="cmd-log-icon">${icon}</span>
            <span class="cmd-log-student">${escapeHtml(c.studentId)}</span>
            <span class="cmd-log-action">${escapeHtml(c.action)}</span>
            <span class="cmd-log-time">${formatTime(c.timestamp)}</span>
            ${detail}
          </div>
        `;
            })
            .join("");
    }

    $filterStudent.addEventListener("input", renderTimeline);
    $filterType.addEventListener("change", renderTimeline);
    $clearFilter.addEventListener("click", () => {
        $filterStudent.value = "";
        $filterType.value = "";
        renderTimeline();
    });

    connect();
})();
