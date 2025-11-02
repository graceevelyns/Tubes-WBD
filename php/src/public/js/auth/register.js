let quillEditor = null;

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

            const reader = new FileReader();
            reader.onload = (e) => {
                logoPreview.innerHTML = `<img src="${e.target.result}" alt="Logo preview" style="max-width: 200px; max-height: 200px; border-radius: 8px;">`;
            };
            reader.readAsDataURL(file);
            errorMsg.textContent = "";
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

    form.addEventListener("submit", (e) => {
        errorMsg.textContent = "";

        const password = document.getElementById("password").value;
        const passwordConfirm = document.getElementById("password_confirm").value;

        if (password !== passwordConfirm) {
            e.preventDefault();
            errorMsg.textContent = "Password dan konfirmasi password tidak sesuai.";
            return;
        }

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(document.getElementById("email").value)) {
            e.preventDefault();
            errorMsg.textContent = "Format email tidak valid.";
            return;
        }

        const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*])[A-Za-z\d!@#$%^&*]{8,}$/;
        if (!passwordRegex.test(password)) {
            e.preventDefault();
            errorMsg.textContent = "Password harus minimal 8 karakter dan mengandung huruf besar, huruf kecil, angka, dan simbol.";
            return;
        }

        if (!document.getElementById("full_name").value ||
            !document.getElementById("email").value ||
            !password ||
            !document.getElementById("address").value) {
            e.preventDefault();
            errorMsg.textContent = "Semua field wajib diisi.";
            return;
        }

        const role = document.querySelector('input[name="role"]:checked').value;

        if (role.toUpperCase() === "SELLER") {
            const storeName = document.getElementById("store_name").value;
            if (!storeName) {
                e.preventDefault();
                errorMsg.textContent = "Nama toko wajib diisi.";
                return;
            }
            if (storeName.length > 100) {
                e.preventDefault();
                errorMsg.textContent = "Nama toko maksimal 100 karakter.";
                return;
            }

            const storeDescription = quillEditor.root.innerHTML;
            document.getElementById("store_description").value = storeDescription;

            form.action = "/api/auth.php?action=register&role=seller";
            form.enctype = "multipart/form-data";
        } else {
            form.action = "/api/auth.php?action=register&role=buyer";
        }

        const submitButton = form.querySelector('button[type="submit"]');
        submitButton.disabled = true;
        submitButton.textContent = "Memproses...";
    });
});
