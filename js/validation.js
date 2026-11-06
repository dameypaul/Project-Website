/*
 * validation.js
 * Frontend validation rules. These give instant feedback only.
 * The same rules are enforced again in backend/helpers.php, which is
 * the version that actually protects the system.
 */

export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_BYTES = 72; // bcrypt (PHP's default) ignores anything past 72 bytes

// A special character is anything that is not a letter, digit, or whitespace.
const SPECIAL_CHAR_REGEX = /[^\p{L}\p{N}\s]/u;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const STUDENT_ID_REGEX = /^[A-Za-z0-9-]{3,30}$/;

/* ---------- Password ---------- */

function byteLength(text) {
    return new TextEncoder().encode(text).length;
}

// Which rules the password currently meets (used by the live checklist).
export function checkPasswordRules(password) {
    return {
        length: [...password].length >= MIN_PASSWORD_LENGTH,
        special: SPECIAL_CHAR_REGEX.test(password),
        maxBytes: byteLength(password) <= MAX_PASSWORD_BYTES,
    };
}

// Returns a list of problems. An empty list means the password is valid.
export function validatePassword(password) {
    const rules = checkPasswordRules(password);
    const errors = [];

    if (!rules.length) {
        errors.push(`Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`);
    }
    if (!rules.special) {
        errors.push("Password must contain at least one special character (e.g. !@#$%^&*).");
    }
    if (!rules.maxBytes) {
        errors.push(`Password must be no longer than ${MAX_PASSWORD_BYTES} bytes.`);
    }
    return errors;
}

// Returns "weak", "medium", "strong", or "" (empty input) for the strength meter.
export function getPasswordStrength(password) {
    if (password === "") return "";
    if (validatePassword(password).length > 0) return "weak";

    let score = 0;
    if ([...password].length >= 12) score++;
    if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
    if (/\d/.test(password)) score++;
    if ([...password].length >= 16) score++;

    if (score >= 3) return "strong";
    if (score >= 2) return "medium";
    return "weak";
}

/* ---------- Other fields (each returns an error message or "") ---------- */

export function validateFullName(value) {
    const name = value.trim();
    if (name.length < 2 || name.length > 100) {
        return "Full name must be between 2 and 100 characters.";
    }
    return "";
}

export function validateStudentId(value) {
    if (!STUDENT_ID_REGEX.test(value.trim())) {
        return "Student ID must be 3 to 30 characters: letters, numbers, or hyphens.";
    }
    return "";
}

export function validateEmail(value) {
    const email = value.trim();
    if (email.length > 150 || !EMAIL_REGEX.test(email)) {
        return "Please enter a valid email address.";
    }
    return "";
}

/* ---------- Whole-form validators ----------
 * Each returns { valid, errors } where errors maps a field key to a message. */

export function validateLogin({ studentId, password }) {
    const errors = {};

    if (studentId.trim() === "" || password === "") {
        if (studentId.trim() === "") errors.studentId = "Please fill in all fields.";
        if (password === "") errors.password = "Please fill in all fields.";
        return { valid: false, errors };
    }

    const idError = validateStudentId(studentId);
    if (idError) errors.studentId = idError;

    const passwordErrors = validatePassword(password);
    if (passwordErrors.length > 0) errors.password = passwordErrors.join(" ");

    return { valid: Object.keys(errors).length === 0, errors };
}

export function validateRegistration({ fullName, studentId, email, password, confirmPassword }) {
    const errors = {};

    if (
        fullName.trim() === "" || studentId.trim() === "" || email.trim() === "" ||
        password === "" || confirmPassword === ""
    ) {
        if (fullName.trim() === "") errors.fullName = "Required.";
        if (studentId.trim() === "") errors.studentId = "Required.";
        if (email.trim() === "") errors.email = "Required.";
        if (password === "") errors.password = "Required.";
        if (confirmPassword === "") errors.confirmPassword = "Required.";
        return { valid: false, errors, summary: "Please fill in all fields." };
    }

    const nameError = validateFullName(fullName);
    if (nameError) errors.fullName = nameError;

    const idError = validateStudentId(studentId);
    if (idError) errors.studentId = idError;

    const emailError = validateEmail(email);
    if (emailError) errors.email = emailError;

    const passwordErrors = validatePassword(password);
    if (passwordErrors.length > 0) errors.password = passwordErrors.join(" ");

    if (password !== confirmPassword) errors.confirmPassword = "Passwords do not match.";

    const messages = Object.values(errors);
    return {
        valid: messages.length === 0,
        errors,
        summary: messages[0] || "",
    };
}
