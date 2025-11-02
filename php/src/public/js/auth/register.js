import { hashPassword } from "../utils/hash.js";

document.addEventListener("DOMContentLoaded", () => {
    const form = document.getElementById("register-form");
    const errorMsg = document.getElementById("error-msg");
    const roleInputs = document.querySelectorAll('input[name="role"]');
    const sellerFields = document.getElementById("seller-fields");

    roleInputs.forEach((input) => {
        input.addEventListener("change", function () {
            if (this.value.toUpperCase() === "SELLER") {
                sellerFields.style.display = "grid";
            } else {
                sellerFields.style.display = "none";
            }
        });
    });

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (document.getElementById("password").value !== document.getElementById("password_confirm").value) {
            errorMsg.textContent = "Password dan konfirmasi password tidak sesuai.";
            return;
        }

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*])[A-Za-z\d!@#$%^&*]{8,}$/;

        if (!emailRegex.test(document.getElementById("email").value)) {
            errorMsg.textContent = "Format email tidak valid.";
            return;
        }

        if (!passwordRegex.test(document.getElementById("password").value)) {
            errorMsg.textContent = "Password harus minimal 8 karakter dan mengandung huruf besar, huruf kecil, angka, dan simbol.";
            return;
        }

        if (!document.getElementById("full_name").value || !document.getElementById("email").value || !document.getElementById("password").value || !document.getElementById("address").value) {
            errorMsg.textContent = "Semua field wajib diisi.";
            return;
        }

        const passwordRaw = document.getElementById("password").value;
        const passwordSha = await hashPassword(passwordRaw);
        const role = document.querySelector('input[name="role"]:checked').value;

        if (role.toUpperCase() === "SELLER") {
            const payload = {
                role,
                fullname: document.getElementById("full_name").value,
                email: document.getElementById("email").value,
                password: passwordSha,
                address: document.getElementById("address").value,
                store_name: document.getElementById("store_name").value,
                store_description: document.getElementById("store_description").value,
            };


            try {
                const res = await fetch("/api/auth.php?action=register&role=seller", {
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
        } else {
            const payload = {
                role,
                fullname: document.getElementById("full_name").value,
                email: document.getElementById("email").value,
                password: passwordSha,
                address: document.getElementById("address").value,
            };


            try {
                const res = await fetch("/api/auth.php?action=register&role=buyer", {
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
        }


    });
});
