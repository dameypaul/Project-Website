// Profile fields and profile photo. Saved in this browser only.
(function () {
  var P = window.Portal;
  var FIELDS = ["name", "id", "program", "section", "email"];
  var DEFAULTS = {
    name: "Ily",
    id: "2023-00000",
    program: "BSIT",
    section: "3rd Year, Section 3E",
    email: "name@school.edu.ph"
  };
  var profile = Object.assign({}, DEFAULTS, P.store.get("profile", {}));

  function initials() {
    var parts = (profile.name || "").trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return "?";
    var first = parts[0].charAt(0);
    var last = parts.length > 1 ? parts[parts.length - 1].charAt(0) : "";
    return (first + last).toUpperCase();
  }

  function renderAvatars() {
    var photo = P.store.get("photo", null);
    document.querySelectorAll(".avatar").forEach(function (a) {
      a.textContent = "";
      if (photo) {
        var img = document.createElement("img");
        img.src = photo;
        img.alt = "";
        a.appendChild(img);
      } else {
        a.textContent = initials();
      }
    });
    P.$("photo-remove").hidden = !photo;
    P.$("photo-change").textContent = photo ? "Change photo" : "Add photo";
  }

  function renderWho() {
    P.$("who").textContent = profile.name || "Student";
  }

  function save() {
    P.store.set("profile", profile);
    renderAvatars();
    renderWho();
  }

  // Bind the editable fields.
  FIELDS.forEach(function (f) {
    var input = P.$("f-" + f);
    input.value = profile[f];
    input.addEventListener("input", function () {
      profile[f] = input.value;
      save();
    });
  });

  // Photo: crop to a centered square, shrink to 256px, store as a JPEG data URL.
  var msg = P.$("photo-msg");
  P.$("photo-change").addEventListener("click", function () { P.$("photo-input").click(); });
  P.$("photo-remove").addEventListener("click", function () {
    P.store.remove("photo");
    msg.textContent = "";
    renderAvatars();
  });
  P.$("photo-input").addEventListener("change", function (e) {
    var file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    if (file.type.indexOf("image/") !== 0) { msg.textContent = "Choose an image file."; return; }
    var reader = new FileReader();
    reader.onerror = function () { msg.textContent = "Could not read that file."; };
    reader.onload = function () {
      var img = new Image();
      img.onerror = function () { msg.textContent = "Could not open that image."; };
      img.onload = function () {
        var size = 256;
        var side = Math.min(img.width, img.height);
        var sx = (img.width - side) / 2;
        var sy = (img.height - side) / 2;
        var canvas = document.createElement("canvas");
        canvas.width = size; canvas.height = size;
        canvas.getContext("2d").drawImage(img, sx, sy, side, side, 0, 0, size, size);
        var ok = P.store.set("photo", canvas.toDataURL("image/jpeg", 0.85));
        msg.textContent = ok ? "Photo updated." : "Could not save the photo in this browser.";
        renderAvatars();
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });

  // Used by the sign-in screen.
  P.profile = {
    get: function () { return profile; },
    set: function (changes) {
      Object.assign(profile, changes);
      FIELDS.forEach(function (f) { P.$("f-" + f).value = profile[f]; });
      save();
    }
  };

  renderAvatars();
  renderWho();
})();
