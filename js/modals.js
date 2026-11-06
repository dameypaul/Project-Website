/*
 * modals.js
 * Opening/closing modals (with focus handling), password show/hide
 * toggles, and small helpers for showing messages and invalid fields.
 */

let lastFocusedElement = null;

/* ---------- Messages and field state ---------- */

export function showMessage(boxId, type, text) {
    const box = document.getElementById(boxId);
    box.className = `message-box ${type}`;
    box.textContent = text; // textContent, never innerHTML, so server text can't inject markup
    box.style.display = "block";
}

export function hideMessage(boxId) {
    const box = document.getElementById(boxId);
    box.style.display = "none";
    box.textContent = "";
}

export function setFieldInvalid(inputId, invalid) {
    const input = document.getElementById(inputId);
    if (input) input.classList.toggle("invalid", invalid);
}

export function clearInvalidFields(form) {
    form.querySelectorAll("input.invalid").forEach((input) => input.classList.remove("invalid"));
}

/* ---------- Password show/hide ---------- */

export function togglePasswordVisibility(inputId, button) {
    const input = document.getElementById(inputId);
    const showing = input.type === "text";

    input.type = showing ? "password" : "text";
    button.textContent = showing ? "Show" : "Hide";
}

function resetPasswordToggles(container) {
    container.querySelectorAll("[data-toggle-password]").forEach((button) => {
        const input = document.getElementById(button.dataset.togglePassword);
        if (input) input.type = "password";
        button.textContent = "Show";
    });
}

/* ---------- Modals ---------- */

export function openModal(id) {
    const overlay = document.getElementById(id);
    lastFocusedElement = document.activeElement;
    overlay.hidden = false;

    const firstInput = overlay.querySelector("input");
    if (firstInput) firstInput.focus();
}

export function closeModal(id) {
    const overlay = document.getElementById(id);
    if (overlay.hidden) return;

    overlay.hidden = true;

    // Reset so the modal opens clean next time
    const form = overlay.querySelector("form");
    if (form) {
        form.reset();
        clearInvalidFields(form);
    }
    resetPasswordToggles(overlay);
    overlay.querySelectorAll(".message-box").forEach((box) => {
        box.style.display = "none";
        box.textContent = "";
    });

    // Lets other modules (e.g. the strength meter) reset themselves too
    overlay.dispatchEvent(new CustomEvent("modal:closed", { bubbles: true }));

    if (lastFocusedElement && document.contains(lastFocusedElement)) {
        lastFocusedElement.focus();
    }
}

function openModals() {
    return [...document.querySelectorAll(".modal-overlay")].filter((overlay) => !overlay.hidden);
}

// Keep Tab focus inside the open modal
function trapFocus(event, overlay) {
    const focusable = overlay.querySelectorAll(
        'a[href], button:not([disabled]), input:not([disabled])'
    );
    if (focusable.length === 0) return;

    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
    }
}

/* ---------- Wire everything up from data-attributes ---------- */

export function initModals() {
    document.addEventListener("click", (event) => {
        const openTrigger = event.target.closest("[data-open-modal]");
        if (openTrigger) {
            event.preventDefault();
            openModal(openTrigger.dataset.openModal);
            return;
        }

        const closeTrigger = event.target.closest("[data-close-modal]");
        if (closeTrigger) {
            event.preventDefault();
            closeModal(closeTrigger.dataset.closeModal);
            return;
        }

        const toggleTrigger = event.target.closest("[data-toggle-password]");
        if (toggleTrigger) {
            togglePasswordVisibility(toggleTrigger.dataset.togglePassword, toggleTrigger);
            return;
        }

        // Click on the dark backdrop (not on the modal itself)
        if (event.target.classList.contains("modal-overlay")) {
            closeModal(event.target.id);
        }
    });

    document.addEventListener("keydown", (event) => {
        const open = openModals();
        if (open.length === 0) return;

        if (event.key === "Escape") {
            open.forEach((overlay) => closeModal(overlay.id));
        } else if (event.key === "Tab") {
            trapFocus(event, open[open.length - 1]);
        }
    });
}
