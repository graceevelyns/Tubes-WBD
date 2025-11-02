import { hashPassword } from "../utils/hash.js";

let quillEditor = null;
let selectedLogo = null;

document.addEventListener("DOMContentLoaded", () => {
    const form = document.getElementById("register-form");
    const errorMsg = document.getElementById("error-msg");
    const roleInputs = document.querySelectorAll('input[name="role"]');
    const sellerFields = document.getElementById("seller-fields");

    quillEditor = new Quill('#store_description_editor', {
        theme: 'snow',
        modules: {
            toolbar: [
                [{ 'header': [1, 2, 3, false] }],
                ['bold', 'italic', 'underline'],
                [{ 'list': 'ordered'}, { 'list': 'bullet' }],
                ['link'],
                ['clean']
            ]
        },
        placeholder: 'Deskripsikan toko Anda...'
    });

    const logoInput = document.getElementById('store_logo');
    const logoUploadArea = document.getElementById('logo-upload-area');
    const logoPreview = document.getElementById('logo-preview');

    logoUploadArea.addEventListener('click', () => {
        logoInput.click();
    });

    logoInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
            if (file.size > 2 * 1024 * 1024) {
                errorMsg.textContent = "Ukuran logo maksimal 2MB";
                logoInput.value = '';
                return;
            }

            if (!file.type.startsWith('image/')) {
                errorMsg.textContent = "File harus berupa gambar";
                logoInput.value = '';
                return;
            }

            selectedLogo = file;
            const reader = new FileReader();
            reader.onload = (e) => {
                logoPreview.innerHTML = `<img src="${e.target.result}" alt="Logo preview" style="max-width: 200px; max-height: 200px; border-radius: 8px;">`;
            };
            reader.readAsDataURL(file);
        }
    });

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

        const submitButton = form.querySelector('button[type="submit"]');
        const originalText = submitButton.textContent;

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

        submitButton.disabled = true;
        submitButton.textContent = "Memproses...";
        errorMsg.textContent = "";

        try {
            const passwordRaw = document.getElementById("password").value;
            const passwordSha = await hashPassword(passwordRaw);
            const role = document.querySelector('input[name="role"]:checked').value;

        if (role.toUpperCase() === "SELLER") {
            const storeName = document.getElementById("store_name").value;
            if (!storeName) {
                errorMsg.textContent = "Nama toko wajib diisi.";
                submitButton.disabled = false;
                submitButton.textContent = originalText;
                return;
            }
            if (storeName.length > 100) {
                errorMsg.textContent = "Nama toko maksimal 100 karakter.";
                submitButton.disabled = false;
                submitButton.textContent = originalText;
                return;
            }

            const storeDescription = quillEditor.root.innerHTML;

            const formData = new FormData();
            formData.append('role', role);
            formData.append('fullname', document.getElementById("full_name").value);
            formData.append('email', document.getElementById("email").value);
            formData.append('password', passwordSha);
            formData.append('address', document.getElementById("address").value);
            formData.append('store_name', storeName);
            formData.append('store_description', storeDescription);

            if (selectedLogo) {
                formData.append('store_logo', selectedLogo);
            }

            try {
                const xhr = new XMLHttpRequest();
                xhr.open("POST", "/api/auth.php?action=register&role=seller", true);
                xhr.withCredentials = true;

                xhr.onreadystatechange = function () {
                    if (xhr.readyState === 4) {
                        const data = JSON.parse(xhr.responseText);
                        console.log("Data:", data);
                        if (xhr.status === 200 && data.success) {
                            submitButton.textContent = "Loading..";
                            setTimeout(() => {
                                if (data.role === "SELLER") {
                                    location.href = "/pages/seller/dashboard.php";
                                } else {
                                    location.href = "/pages/buyer/dashboard.php";
                                }
                            }, 500);
                        } else {
                            errorMsg.textContent = data.error || "Register gagal.";
                            submitButton.disabled = false;
                            submitButton.textContent = originalText;
                        }
                    }
                };

                xhr.onerror = function () {
                    errorMsg.textContent = "Server error!";
                    submitButton.disabled = false;
                    submitButton.textContent = originalText;
                };

                xhr.send(formData);
            } catch (_) {
                errorMsg.textContent = "Server error!";
                submitButton.disabled = false;
                submitButton.textContent = originalText;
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
                            submitButton.textContent = "Loading..";
                            setTimeout(() => {
                                if (data.role === "SELLER") {
                                    location.href = "/pages/seller/dashboard.php";
                                } else {
                                    location.href = "/pages/buyer/dashboard.php";
                                }
                            }, 500);
                        } else {
                            errorMsg.textContent = data.error || "Register gagal.";
                            submitButton.disabled = false;
                            submitButton.textContent = originalText;
                        }
                    }
                };

                xhr.onerror = function () {
                    errorMsg.textContent = "Server error!";
                    submitButton.disabled = false;
                    submitButton.textContent = originalText;
                };

                xhr.send(JSON.stringify(payload));
            } catch (_) {
                errorMsg.textContent = "Server error!";
                submitButton.disabled = false;
                submitButton.textContent = originalText;
            }
        }
        } catch (error) {
            errorMsg.textContent = "Terjadi kesalahan. Silakan coba lagi.";
            submitButton.disabled = false;
            submitButton.textContent = originalText;
        }
    });
});
