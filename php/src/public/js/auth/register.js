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
                const xhr = new XMLHttpRequest();
                xhr.open("POST", "/api/auth.php?action=register&role=seller", true);
                xhr.setRequestHeader("Content-Type", "application/json");
                xhr.withCredentials = true;

                xhr.onreadystatechange = function () {
                    if (xhr.readyState === 4) {
                        const data = JSON.parse(xhr.responseText);
                        console.log("Data:", data);
                        if (xhr.status === 200 && data.success) {
                            location.href = "/auth/login";
                        } else {
                            errorMsg.textContent = data.error || "Register gagal.";
                        }
                    }
                };

                xhr.onerror = function () {
                    errorMsg.textContent = "Server error!";
                };

                xhr.send(JSON.stringify(payload));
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
                const xhr = new XMLHttpRequest();
                xhr.open("POST", "/api/auth.php?action=register&role=buyer", true);
                xhr.setRequestHeader("Content-Type", "application/json");
                xhr.withCredentials = true;

                xhr.onreadystatechange = function () {
                    if (xhr.readyState === 4) {
                        const data = JSON.parse(xhr.responseText);
                        console.log("Data:", data);
                        if (xhr.status === 200 && data.success) {
                            if (data.role === "SELLER") {
                                location.href = "/pages/seller/dashboard.php";
                            } else {
                                location.href = "/pages/buyer/dashboard.php";
                            }
                        } else {
                            errorMsg.textContent = data.error || "Register gagal.";
                        }
                    }
                };

                xhr.onerror = function () {
                    errorMsg.textContent = "Server error!";
                };

                xhr.send(JSON.stringify(payload));
            } catch (_) {
                errorMsg.textContent = "Server error!";
            }
        }


    });
});
