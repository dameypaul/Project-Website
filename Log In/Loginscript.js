function togglePasswordVisibility() {
    var passwordInput = document.getElementById("password");
    var toggleBtn = document.querySelector(".toggle-btn");

    if (passwordInput.type === "password") {
        passwordInput.type = "text";
        toggleBtn.innerText = "Hide";
    } else {
        passwordInput.type = "password";
        toggleBtn.innerText = "Show";
    }
}

function handleFormSubmit(event) {
    event.preventDefault();

    var studentIdVal = document.getElementById("studentId").value.trim();
    var passwordVal = document.getElementById("password").value.trim();
    var msgBox = document.getElementById("messageBox");

    if (studentIdVal !== "" && passwordVal !== "") {
        msgBox.className = "message-box success";
        msgBox.innerText = "Logging in successfully as " + studentIdVal + "...";
        msgBox.style.display = "block";
    } else {
        msgBox.className = "message-box error";
        msgBox.innerText = "Please fill in all fields.";
        msgBox.style.display = "block";
    } 
}