import { hashPassword } from "../utils/hash.js";

document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("login-form");
  const errorMsg = document.getElementById("error-msg");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const email = document.getElementById("email").value;
    const passwordRaw = document.getElementById("password").value;
    const passwordSha = await hashPassword(passwordRaw);

    const payload = {
      email,
      password: passwordSha,
    };

    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/auth.php?action=login", true);
    xhr.setRequestHeader("Content-Type", "application/json");
    xhr.withCredentials = true;

    xhr.onreadystatechange = function () {
      if (xhr.readyState === 4) {
        let data = {};
        try {
          data = JSON.parse(xhr.responseText);
        } catch {}
        if (xhr.status === 200 && data.success) {
          if (data.role === "SELLER") {
            location.href = "/pages/seller/dashboard.php";
          } else {
            location.href = "/pages/buyer/dashboard.php";
          }
        } else {
          errorMsg.textContent = data.error || "Login gagal.";
        }
      }
    };

    xhr.onerror = function () {
      errorMsg.textContent = "Terjadi kesalahan koneksi.";
    };

    xhr.send(JSON.stringify(payload));
  });
});
