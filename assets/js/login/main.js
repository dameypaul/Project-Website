/*
 * main.js
 * Entry point. Imports the other modules and attaches all event listeners.
 */

import {
    checkPasswordRules,
    getPasswordStrength,
    validateLogin,
    validateRegistration,
    validateEmail,
    validateStudentId,
} from "./validation.js";
import {
    initModals,
    closeModal,
    showMessage,
    hideMessage,
    setFieldInvalid,
    clearInvalidFields,
} from "./modals.js";
import { fetchSession, login, register, forgotPassword } from "./auth.js";

const $ = (id) => document.getElementById(id);

// Page that opens after a successful login (same folder as index.html)
const PORTAL_URL = "portal.html";

/* ---------- Small helpers ---------- */

// Disables a button and swaps its label while a request is running.
async function withLoading(button, loadingText, task) {
    const originalText = button.textContent;
    button.disabled = true;
    button.textContent = loadingText;
    try {
        return await task();
    } finally {
        button.disabled = false;
        button.textContent = originalText;
    }
}

// Marks the fields named in an errors object (keys are field names, not element ids).
function markInvalid(fieldMap, errors) {
    Object.entries(fieldMap).forEach(([key, inputId]) => {
        setFieldInvalid(inputId, Boolean(errors[key]));
    });
}

// Picks the most useful message from a failed backend response.
function backendMessage(result, fallback) {
    if (result.errors && typeof result.errors === "object") {
        const first = Object.values(result.errors)[0];
        if (first) return first;
    }
    return result.message || fallback;
}

/* ---------- Login ---------- */

const loginFields = { studentId: "studentId", password: "password" };

async function handleLogin(event) {
    event.preventDefault();

    const studentId = $("studentId").value.trim();
    const password = $("password").value;

    const { valid, errors } = validateLogin({ studentId, password });
    markInvalid(loginFields, errors);

    if (!valid) {
        showMessage("messageBox", "error", Object.values(errors)[0]);
        return;
    }

    hideMessage("messageBox");
    const result = await withLoading($("loginBtn"), "Logging in...", () => login(studentId, password));

    if (!result.success) {
        showMessage("messageBox", "error", backendMessage(result, "Could not log in. Please try again."));
        return;
    }

    $("password").value = "";
    showMessage("messageBox", "success", `Welcome, ${result.user.fullName}! Opening your portal...`);
    window.location.href = PORTAL_URL;
}

// Guest login is not active yet: pressing the button does nothing for now.
// Later, call guestLogin() from auth.js here and show the guest dashboard.
function handleGuest() {
    // intentionally empty
}

/* ---------- Create account ---------- */

const signupFields = {
    fullName: "signupName",
    studentId: "signupId",
    email: "signupEmail",
    password: "signupPassword",
    confirmPassword: "signupConfirm",
};

function updatePasswordFeedback() {
    const password = $("signupPassword").value;
    const confirm = $("signupConfirm").value;

    const rules = checkPasswordRules(password);
    $("ruleLength").className = rules.length ? "met" : "";
    $("ruleSpecial").className = rules.special ? "met" : "";

    const strength = getPasswordStrength(password);
    const labels = { weak: "Strength: Weak", medium: "Strength: Medium", strong: "Strength: Strong" };
    $("strengthBar").className = "strength-bar" + (strength ? ` ${strength}` : "");
    $("strengthLabel").textContent = labels[strength] || "";

    const matchLabel = $("matchLabel");
    if (confirm === "") {
        matchLabel.className = "match-label";
        matchLabel.textContent = "";
    } else if (password === confirm) {
        matchLabel.className = "match-label ok";
        matchLabel.textContent = "Passwords match.";
    } else {
        matchLabel.className = "match-label bad";
        matchLabel.textContent = "Passwords do not match.";
    }
}

async function handleSignup(event) {
    event.preventDefault();

    const fields = {
        fullName: $("signupName").value.trim(),
        studentId: $("signupId").value.trim(),
        email: $("signupEmail").value.trim(),
        password: $("signupPassword").value,
        confirmPassword: $("signupConfirm").value,
    };

    const { valid, errors, summary } = validateRegistration(fields);
    markInvalid(signupFields, errors);

    if (!valid) {
        showMessage("signupMessage", "error", summary);
        return;
    }

    hideMessage("signupMessage");
    const result = await withLoading($("signupBtn"), "Creating account...", () => register(fields));

    if (!result.success) {
        if (result.errors) markInvalid(signupFields, result.errors);
        showMessage("signupMessage", "error", backendMessage(result, "Could not create your account."));
        return;
    }

    showMessage("signupMessage", "success", "Account created! You can now log in.");

    // Close the modal shortly after and pre-fill the Student ID on the login form
    setTimeout(() => {
        closeModal("signupModal");
        $("studentId").value = fields.studentId;
        $("password").focus();
        showMessage("messageBox", "success", "Account created. Log in with your new password.");
    }, 1200);
}

/* ---------- Forgot password ---------- */

async function handleForgot(event) {
    event.preventDefault();

    const identifier = $("forgotIdentifier").value.trim();
    setFieldInvalid("forgotIdentifier", false);

    // It can be either a Student ID or an email, so accept whichever format it matches
    const looksLikeEmail = identifier.includes("@");
    const formatError = looksLikeEmail ? validateEmail(identifier) : validateStudentId(identifier);

    if (identifier === "") {
        setFieldInvalid("forgotIdentifier", true);
        showMessage("forgotMessage", "error", "Please enter your Student ID or email.");
        return;
    }
    if (formatError) {
        setFieldInvalid("forgotIdentifier", true);
        showMessage("forgotMessage", "error", looksLikeEmail
            ? "Please enter a valid email address."
            : "Please enter a valid Student ID or email.");
        return;
    }

    hideMessage("forgotMessage");
    const result = await withLoading($("forgotBtn"), "Sending...", () => forgotPassword(identifier));

    if (result.success) {
        showMessage("forgotMessage", "success", result.message);
    } else {
        showMessage("forgotMessage", "error", backendMessage(result, "Could not send the reset link."));
    }
}

/* ---------- Start up ---------- */

function init() {
    initModals();

    $("loginForm").addEventListener("submit", handleLogin);
    $("guestBtn").addEventListener("click", handleGuest);
    $("signupForm").addEventListener("submit", handleSignup);
    $("forgotForm").addEventListener("submit", handleForgot);

    $("signupPassword").addEventListener("input", updatePasswordFeedback);
    $("signupConfirm").addEventListener("input", updatePasswordFeedback);
    $("signupModal").addEventListener("modal:closed", updatePasswordFeedback);

    // Get the CSRF token the backend needs for every POST request.
    // If the student is already logged in, skip the login screen.
    fetchSession().then((result) => {
        if (result.success && result.authenticated) window.location.replace(PORTAL_URL);
    });
}

init();
