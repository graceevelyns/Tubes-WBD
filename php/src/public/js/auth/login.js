import { hashPassword } from "../utils/hash.js";
import { getUserFromCookie } from "../utils/userData.js";

document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("login-form");
  const errorMsg = document.getElementById("error-msg");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const payload = {
      email: document.getElementById("email").value,
      password: await hashPassword(document.getElementById("password").value),
    };

    const xhrlogin = new XMLHttpRequest();
    xhrlogin.open("POST", "/api/auth.php?action=login", true);
    xhrlogin.setRequestHeader("Content-Type", "application/json");

    xhrlogin.withCredentials = true;
    xhrlogin.onreadystatechange = function () {
      if (xhrlogin.readyState === 4) {
        try {
          const data = JSON.parse(xhrlogin.responseText);
          if (xhrlogin.status === 200 && data.success) {
            const user = getUserFromCookie();
            if (user) {
              if (user.role === "SELLER") {
                location.href = "/pages/seller/dashboard.html";
              } else if (user.role === "BUYER") {
                location.href = "/pages/buyer/dashboard.html";
              }
            } else {
              location.href = "/pages/buyer/dashboard.html";
            }
          } else {
            errorMsg.textContent = data.error || "Login gagal.";
          }
        } catch (err) {
          errorMsg.textContent = "Respon server tidak valid.";
        }
      }
    };

    xhrlogin.onerror = function () {
      errorMsg.textContent = "Terjadi kesalahan koneksi.";
    };

    xhrlogin.send(JSON.stringify(payload));
  });
});
