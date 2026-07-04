export function createBlockScript(config) {
    const rules = [];

    if (config.blockRightClick) {
        rules.push(`document.addEventListener("contextmenu", (e) => e.preventDefault());`);
    }

    if (config.blockDragDrop) {
        rules.push(`document.addEventListener("dragstart", (e) => e.preventDefault());`);
        rules.push(`document.addEventListener("drop", (e) => e.preventDefault());`);
    }

    if (config.blockCopy) {
        rules.push(`document.addEventListener("copy", (e) => { e.preventDefault(); notifyEvent("copy", {}); });`);
    }

    if (config.blockPaste) {
        rules.push(`document.addEventListener("paste", (e) => { e.preventDefault(); notifyEvent("paste", {}); });`);
    }

    if (config.blockCut) {
        rules.push(`document.addEventListener("cut", (e) => { e.preventDefault(); notifyEvent("cut", {}); });`);
    }

    const keyBlocks = [];
    if (config.blockCtrlC) keyBlocks.push(`(e.key === "c" || e.key === "C")`);
    if (config.blockCtrlV) keyBlocks.push(`(e.key === "v" || e.key === "V")`);
    if (config.blockCtrlX) keyBlocks.push(`(e.key === "x" || e.key === "X")`);

    if (keyBlocks.length > 0) {
        rules.push(`
      document.addEventListener("keydown", (e) => {
        if (e.ctrlKey && (${keyBlocks.join(" || ")})) {
          e.preventDefault();
          e.stopPropagation();
          notifyEvent("blocked-key-combination", { key: e.key, ctrl: e.ctrlKey });
        }
      });
    `);
    }

    const hasBlocks = config.blockCopy || config.blockPaste || config.blockCut;
    if (hasBlocks) {
        rules.push(`
      document.addEventListener("copy", (e) => { notifyEvent("copy", {}); });
      document.addEventListener("paste", (e) => { notifyEvent("paste", {}); });
      document.addEventListener("cut", (e) => { notifyEvent("cut", {}); });
    `);
    }

    // Kiosk locks — bloquean salida de fullscreen
    if (config.kioskMode) {
        rules.push(`
      document.addEventListener("keydown", (e) => {
        if (e.key === "F11") {
          e.preventDefault();
          e.stopPropagation();
          notifyEvent("blocked-key-combination", { key: "F11" });
          return false;
        }
        if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          notifyEvent("blocked-key-combination", { key: "Escape" });
          return false;
        }
        if (e.ctrlKey && e.key === "n") {
          e.preventDefault();
          e.stopPropagation();
          notifyEvent("blocked-key-combination", { key: "n", ctrl: true });
          return false;
        }
        if (e.altKey && e.key === "F4") {
          e.preventDefault();
          e.stopPropagation();
          notifyEvent("blocked-key-combination", { key: "F4", alt: true });
          return false;
        }
      });

      // Botón de cierre para el alumno al terminar el examen
      function __injectCloseButton() {
        if (document.getElementById("__exam_close_btn")) return;
        const btn = document.createElement("div");
        btn.id = "__exam_close_btn";
        btn.textContent = "✕";
        btn.title = "Cerrar examen";
        btn.style.cssText = "position:fixed;top:8px;right:8px;z-index:9999999;width:32px;height:32px;border-radius:50%;background:rgba(239,68,68,0.7);color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;font-size:16px;font-weight:bold;font-family:sans-serif;opacity:0.5;transition:opacity 0.2s;border:none;line-height:1;";
        btn.addEventListener("mouseenter", () => { btn.style.opacity = "1"; });
        btn.addEventListener("mouseleave", () => { btn.style.opacity = "0.5"; });
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          e.preventDefault();
          notifyEvent("kiosk-exit", {});
          if (typeof closeExamWindow === "function") {
            closeExamWindow();
          } else {
            window.close();
          }
        });
        (document.body || document.documentElement).appendChild(btn);
      }
      if (document.readyState === "complete" || document.readyState === "interactive") {
        __injectCloseButton();
      } else {
        window.addEventListener("DOMContentLoaded", __injectCloseButton);
        window.addEventListener("load", __injectCloseButton);
      }

      // ── Overlay de identificación ──
      if (!window.__examStudentData) window.__examStudentData = null;

      console.log("[EXAM] kiosk block loaded, __examStudentData=" + JSON.stringify(window.__examStudentData));

      function __injectIdentityOverlay() {
        if (window.__examStudentData) {
          console.log("[EXAM] already identified, skipping overlay");
          __injectInfoButton();
          return;
        }

        console.log("[EXAM] creating overlay...");
        const overlay = document.createElement("div");
        overlay.id = "__exam_identity_overlay";
        overlay.style.cssText = "position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(15,17,23,0.96);z-index:9999998;display:flex;align-items:center;justify-content:center;font-family:sans-serif;";

        const card = document.createElement("div");
        card.id = "__exam_identity_card";
        card.style.cssText = "background:#1a1d27;padding:36px 44px;border-radius:12px;text-align:center;border:1px solid #2a2d3a;max-width:420px;width:90%;";
        overlay.appendChild(card);
        document.body.appendChild(overlay);
        console.log("[EXAM] overlay appended, calling showStep1...");

        function showStep1() {
          card.innerHTML = '<h2 style="color:#e1e4ed;margin:0 0 8px;font-size:1.3rem;">Identificacion del equipo</h2><p style="color:#6b7084;margin:0 0 20px;font-size:0.9rem;">Introduce el codigo del equipo (etiqueta PEZ###)</p><input id="__ei" type="text" placeholder="PEZ001" autofocus style="width:100%;padding:10px 14px;border:1px solid #2a2d3a;border-radius:8px;background:#0f1117;color:#e1e4ed;font-size:1rem;outline:none;box-sizing:border-box;text-transform:uppercase;" maxlength="10" /><p id="__ee" style="color:#ef4444;font-size:0.8rem;margin:8px 0 0;display:none;"></p><button id="__eb" style="margin-top:16px;width:100%;padding:10px;background:#4f8ff7;color:#fff;border:none;border-radius:8px;font-size:1rem;font-weight:600;cursor:pointer;">Verificar equipo</button>';
          document.getElementById("__eb").addEventListener("click", submitEquipo);
          document.getElementById("__ei").addEventListener("keydown", function(e) { if (e.key === "Enter") { e.preventDefault(); submitEquipo(); } });
        }

        function submitEquipo() {
          const input = document.getElementById("__ei");
          const btn = document.getElementById("__eb");
          const errEl = document.getElementById("__ee");
          const equipo = input.value.trim().toUpperCase();
          if (!equipo) { input.focus(); return; }
          btn.disabled = true;
          btn.textContent = "Verificando...";
          errEl.style.display = "none";
          window.notifyEvent("lookup-identity", JSON.stringify({ equipo: equipo }));
        }

        function showStep2(data) {
          window.__examStudentData = data;
          card.innerHTML = '<h2 style="color:#22c55e;margin:0 0 8px;font-size:1.3rem;">Equipo verificado</h2><div style="background:#0f1117;border-radius:8px;padding:16px;margin:16px 0;text-align:left;"><p style="color:#6b7084;font-size:0.75rem;margin:0 0 4px;">EQUIPO</p><p style="color:#e1e4ed;font-size:1.1rem;font-weight:600;margin:0 0 12px;">' + data.equipo + '</p><p style="color:#6b7084;font-size:0.75rem;margin:0 0 4px;">ALUMNO</p><p style="color:#e1e4ed;font-size:1.1rem;font-weight:600;margin:0 0 12px;">' + data.nombre + ' ' + data.apellidos + '</p><p style="color:#6b7084;font-size:0.75rem;margin:0 0 4px;">DNI</p><p style="color:#e1e4ed;font-size:1.1rem;font-weight:600;margin:0;">' + data.dni + '</p></div><p style="color:#f59e0b;font-size:0.75rem;margin:0 0 16px;">Si los datos no son correctos, cierra el navegador y vuelve a abrirlo.</p><button id="__ec" style="width:100%;padding:10px;background:#22c55e;color:#fff;border:none;border-radius:8px;font-size:1rem;font-weight:600;cursor:pointer;">Confirmar y comenzar examen</button>';
          document.getElementById("__ec").addEventListener("click", function() {
            overlay.remove();
            document.documentElement.requestFullscreen().catch(function() {});
            __injectInfoButton();
          });
        }

        function showError(msg) {
          const errEl = document.getElementById("__ee");
          const btn = document.getElementById("__eb");
          if (errEl) { errEl.textContent = msg; errEl.style.display = "block"; }
          if (btn) { btn.disabled = false; btn.textContent = "Verificar equipo"; }
        }

        window.__examOnLookupResult = function(result) {
          if (result.success) { showStep2(result); }
          else { showError(result.error || "Equipo no encontrado"); }
        };

        function __injectInfoButton() {
          if (document.getElementById("__exam_info_btn")) return;
          const d = window.__examStudentData;
          if (!d) return;

          const btn = document.createElement("div");
          btn.id = "__exam_info_btn";
          btn.textContent = "i";
          btn.title = "Ver mis datos";
          btn.style.cssText = "position:fixed;top:8px;right:48px;z-index:9999999;width:32px;height:32px;border-radius:50%;background:rgba(79,143,247,0.7);color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;font-size:16px;font-weight:bold;font-family:sans-serif;opacity:0.5;transition:opacity 0.2s;border:none;line-height:1;";
          btn.addEventListener("mouseenter", function() { btn.style.opacity = "1"; });
          btn.addEventListener("mouseleave", function() { btn.style.opacity = "0.5"; });
          btn.addEventListener("click", function(e) {
            e.stopPropagation();
            const existing = document.getElementById("__exam_info_modal");
            if (existing) { existing.remove(); return; }
            const modal = document.createElement("div");
            modal.id = "__exam_info_modal";
            modal.style.cssText = "position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(15,17,23,0.9);z-index:99999999;display:flex;align-items:center;justify-content:center;font-family:sans-serif;";
            modal.innerHTML = '<div style="background:#1a1d27;padding:32px 40px;border-radius:12px;text-align:left;border:1px solid #2a2d3a;max-width:380px;width:90%;"><h3 style="color:#4f8ff7;margin:0 0 16px;font-size:1.1rem;">Datos del alumno</h3><p style="color:#6b7084;font-size:0.7rem;margin:0 0 2px;">EQUIPO</p><p style="color:#e1e4ed;font-size:1rem;font-weight:600;margin:0 0 12px;">' + d.equipo + '</p><p style="color:#6b7084;font-size:0.7rem;margin:0 0 2px;">NOMBRE</p><p style="color:#e1e4ed;font-size:1rem;font-weight:600;margin:0 0 12px;">' + d.nombre + ' ' + d.apellidos + '</p><p style="color:#6b7084;font-size:0.7rem;margin:0 0 2px;">DNI</p><p style="color:#e1e4ed;font-size:1rem;font-weight:600;margin:0 0 16px;">' + d.dni + '</p><button id="__exam_info_close_btn" style="width:100%;padding:8px;background:#4f8ff7;color:#fff;border:none;border-radius:8px;font-size:0.9rem;cursor:pointer;">Cerrar</button></div>';
            document.body.appendChild(modal);
            document.getElementById("__exam_info_close_btn").addEventListener("click", function() { modal.remove(); });
            modal.addEventListener("click", function(ev) { if (ev.target === modal) modal.remove(); });
          });
          document.body.appendChild(btn);
        }

        showStep1();
        console.log("[EXAM] overlay ready, visible=" + (overlay.offsetParent !== null));
      }

      console.log("[EXAM] about to inject overlay, readyState=" + document.readyState);

      if (document.readyState === "complete" || document.readyState === "interactive") {
        console.log("[EXAM] DOM ready, injecting now");
        __injectIdentityOverlay();
      } else {
        console.log("[EXAM] DOM not ready, waiting for DOMContentLoaded");
        window.addEventListener("DOMContentLoaded", function() { console.log("[EXAM] DOMContentLoaded fired"); __injectIdentityOverlay(); });
      }
    `);
    }

    return `
    window.__examNotifyEvent = (type, data) => {
      try { notifyEvent(type, JSON.stringify(data)); } catch(e) {}
    };

    const notifyEvent = (type, dataStr) => {
      try {
        let data = dataStr || "{}";
        if (typeof data === "string") data = JSON.parse(data);
        window.__examNotifyEvent(type, data);
      } catch(e) {}
    };

    document.addEventListener("click", (e) => {
      const tag = e.target.tagName;
      const id = e.target.id ? "#" + e.target.id : "";
      const cls = e.target.className && typeof e.target.className === "string" ? "." + e.target.className.split(" ")[0] : "";
      notifyEvent("click", { tag: tag + id + cls });
    });

    document.addEventListener("keydown", (e) => {
      const target = e.target;
      const isInput = target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable;
      notifyEvent("keydown", { key: e.key, ctrl: e.ctrlKey, alt: e.altKey, shift: e.shiftKey });
    });

    document.addEventListener("visibilitychange", () => {
      notifyEvent("tab-visibility", { hidden: document.hidden });
    });

    window.addEventListener("focus", () => {
      notifyEvent("focus", {});
    });

    window.addEventListener("blur", () => {
      notifyEvent("blur", {});
    });

    document.addEventListener("fullscreenchange", () => {
      if (!document.fullscreenElement) {
        notifyEvent("fullscreen-exit", {});
      }
    });

    ${rules.join("\n")}
  `;
}
