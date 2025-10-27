import { hashPassword } from "../utils/hash.js";

document.addEventListener("DOMContentLoaded", () => {
    const form = document.getElementById("register-form");
    const errorMsg = document.getElementById("error-msg");

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (document.getElementById("password").value !== document.getElementById("password_confirm").value) {
            errorMsg.textContent = "Password dan konfirmasi password tidak sesuai.";
            return;
        }

        if (!document.getElementById("full_name").value || !document.getElementById("email").value || !document.getElementById("password").value || !document.getElementById("address").value) {
            errorMsg.textContent = "Semua field wajib diisi.";
            return;
        }
        const payload = {
            role: document.querySelector('input[name="role"]:checked').value,
            fullname: document.getElementById("full_name").value,
            email: document.getElementById("email").value,
            password: await hashPassword(document.getElementById("password").value),
            address: document.getElementById("address").value,
        };


        try {
            const res = await fetch("/api/auth.php?action=register", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "same-origin",
                body: JSON.stringify(payload),
            });
            const data = await res.json();
            console.log("Data:", data)
            if (res.ok && data.success) {
                location.href = "/auth/login";
            } else {
                errorMsg.textContent = data.error || "Register gagal.";
            }
        } catch (_) {
            errorMsg.textContent = "Server error!";
        }
    });
});
