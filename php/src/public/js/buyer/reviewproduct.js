let selectedFiles = [];

function showToast(message, type = 'success') {
    if (window.Toaster) {
        window.Toaster[type](message);
    }
}

document.addEventListener('DOMContentLoaded', function() {
    const form = document.getElementById('reviewForm');
    const reviewText = document.getElementById('review_text');
    const charCount = document.getElementById('charCount');
    const imageInput = document.getElementById('images');
    const imagePreview = document.getElementById('imagePreview');
    const submitBtn = document.getElementById('submitBtn');

    reviewText.addEventListener('input', function() {
        charCount.textContent = this.value.length;
    });

    imageInput.addEventListener('change', function(e) {
        handleFileSelect(e.target.files);
    });

    form.addEventListener('submit', async function(e) {
        e.preventDefault();

        const rating = document.querySelector('input[name="rating"]:checked');
        if (!rating) {
            showToast('Silakan pilih rating terlebih dahulu', 'error');
            return;
        }

        if (selectedFiles.length > 3) {
            showToast('Maksimal 3 foto', 'error');
            return;
        }

        submitBtn.disabled = true;
        submitBtn.textContent = 'Mengirim...';

        try {
            const formData = new FormData();
            formData.append('order_id', document.querySelector('input[name="order_id"]').value);
            formData.append('rating', rating.value);
            formData.append('review_text', reviewText.value.trim());

            selectedFiles.forEach((file, index) => {
                formData.append('images[]', file);
            });

            const response = await fetch('/api/reviews.php?action=create', {
                method: 'POST',
                body: formData
            });

            let data;
            try {
                data = await response.json();
            } catch (parseError) {
                console.error('JSON parse error:', parseError);
                throw new Error('Respons server tidak valid');
            }

            if (response.ok && data.success) {
                showToast('Review berhasil dibuat!', 'success');
                setTimeout(() => {
                    window.location.href = '/pages/buyer/orderhistory.php';
                }, 1500);
            } else {
                const errorMsg = data.error || data.message || 'Gagal membuat review';
                showToast(errorMsg, 'error');
                submitBtn.disabled = false;
                submitBtn.textContent = 'Kirim Review';
            }
        } catch (error) {
            console.error('Error:', error);
            showToast(error.message || 'Terjadi kesalahan saat mengirim review', 'error');
            submitBtn.disabled = false;
            submitBtn.textContent = 'Kirim Review';
        }
    });

    function handleFileSelect(files) {
        const newFiles = Array.from(files);

        if (selectedFiles.length + newFiles.length > 3) {
            showToast('Maksimal 3 foto', 'error');
            return;
        }

        for (const file of newFiles) {
            if (file.size > 2 * 1024 * 1024) {
                showToast(`File ${file.name} terlalu besar (max 2MB)`, 'error');
                continue;
            }

            if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
                showToast(`File ${file.name} format tidak didukung`, 'error');
                continue;
            }

            selectedFiles.push(file);
        }

        renderImagePreview();
        imageInput.value = '';
    }

    function renderImagePreview() {
        imagePreview.innerHTML = '';

        selectedFiles.forEach((file, index) => {
            const reader = new FileReader();

            reader.onload = function(e) {
                const div = document.createElement('div');
                div.className = 'preview-item';

                const img = document.createElement('img');
                img.src = e.target.result;
                img.alt = file.name;

                const removeBtn = document.createElement('button');
                removeBtn.type = 'button';
                removeBtn.textContent = '×';
                removeBtn.onclick = () => removeFile(index);

                div.appendChild(img);
                div.appendChild(removeBtn);
                imagePreview.appendChild(div);
            };

            reader.readAsDataURL(file);
        });
    }

    function removeFile(index) {
        selectedFiles.splice(index, 1);
        renderImagePreview();
    }
});
