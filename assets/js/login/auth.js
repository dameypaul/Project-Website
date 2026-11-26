/*
 * auth.js
 * All communication with the PHP backend. Every function resolves to an
 * object like { success, message, ...data, status } and never throws, so
 * callers only need to check result.success.
 */

const API_BASE = "backend/";

// Token that proves a POST came from this page (checked in backend/helpers.php)
let csrfToken = "";

async function request(endpoint, { method = "POST", body = {} } = {}, retried = false) {
    const headers = { Accept: "application/json" };
    const options = { method, headers, credentials: "same-origin" };

    if (method === "POST") {
        headers["Content-Type"] = "application/json";
        headers["X-CSRF-Token"] = csrfToken;
        options.body = JSON.stringify(body);
    }

    let response;
    try {
        response = await fetch(API_BASE + endpoint, options);
    } catch (error) {
        return {
            success: false,
            status: 0,
            message: "Could not reach the server. Check your connection and try again.",
        };
    }

    let data;
    try {
        data = await response.json();
    } catch (error) {
        return { success: false, status: response.status, message: "The server sent an unexpected response." };
    }

    if (data.csrfToken) csrfToken = data.csrfToken;

    // The session may have expired, so the token is stale. Get a new one and retry once.
    if (response.status === 403 && method === "POST" && !retried) {
        await fetchSession();
        return request(endpoint, { method, body }, true);
    }

    return { ...data, status: response.status, success: response.ok && data.success !== false };
}

// Checks whether a session already exists and fetches the CSRF token.
export function fetchSession() {
    return request("session.php", { method: "GET" });
}

export function login(studentId, password) {
    return request("login.php", { body: { studentId, password } });
}

export function register(fields) {
    return request("register.php", { body: fields });
}

export function forgotPassword(identifier) {
    return request("forgot.php", { body: { identifier } });
}

export function guestLogin() {
    return request("guest.php");
}

export async function logout() {
    const result = await request("logout.php");
    await fetchSession(); // the old session is gone, so get a fresh token
    return result;
}
