// Connects the portal to the PHP login system (backend/session.php, backend/logout.php).
// Not logged in -> back to index.html. Log out -> ends the PHP session, then back to index.html.
(function () {
  var P = window.Portal;
  var API = "backend/";
  var LOGIN_PAGE = "index.html";
  var csrfToken = "";

  function goToLogin() { window.location.replace(LOGIN_PAGE); }

  function showPortal(user) {
    // Use the real account details from the login system
    var changes = {};
    if (user.fullName) changes.name = user.fullName;
    if (user.studentId) changes.id = user.studentId;
    P.profile.set(changes);
    P.$("app").hidden = false;
    P.router.show();
  }

  fetch(API + "session.php", { credentials: "same-origin", headers: { Accept: "application/json" } })
    .then(function (r) { return r.json(); })
    .then(function (data) {
      csrfToken = data.csrfToken || "";
      if (!data.authenticated) return goToLogin();
      showPortal(data.user);
    })
    .catch(goToLogin);

  P.$("logout").addEventListener("click", function () {
    var btn = P.$("logout");
    btn.disabled = true;
    fetch(API + "logout.php", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken, Accept: "application/json" },
      body: "{}"
    }).then(goToLogin, goToLogin);
  });
})();
