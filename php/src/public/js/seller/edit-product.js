(() => {
  "use strict";

  const form = document.getElementById("ep-form");
  const file = document.getElementById("ep-file");
  const box = document.getElementById("ep-imgbox");
  const fileBtnText = document.getElementById("ep-file-text");
  const submitBtn = form?.querySelector('button[type="submit"]');
  const price = form?.elements["price"];
  const descHidden = document.getElementById("ep-desc-hidden");

  function notify(type, message, opts = {}) {
    try {
      const T = window.Toaster;
      if (T && typeof T[type] === "function") {
        T[type](message, opts);
      } else if (T && typeof T.show === "function") {
        T.show({ type: type === "warn" ? "warn" : type, message, ...opts });
      } else {
        alert(message);
      }
    } catch (e) {
      console.warn("Toaster failed, using alert fallback", e);
      try {
        alert(message);
      } catch (_) {}
    }
  }

  let quill;
  try {
    if (window.Quill && document.getElementById("ep-desc-editor")) {
      quill = new Quill("#ep-desc-editor", {
        theme: "snow",
        placeholder: "Deskripsi singkat",
        modules: {
          toolbar: [
            ["bold", "italic", "underline"],
            [{ list: "ordered" }, { list: "bullet" }],
            ["link"],
          ],
        },
      });

      const existingDesc = descHidden?.value || "";
      if (existingDesc) {
        quill.root.innerHTML = existingDesc;
      }
    }
  } catch (_) {}

  file?.addEventListener("change", () => {
    const f = file.files?.[0];
    if (!f) {
      if (fileBtnText) fileBtnText.textContent = "Ganti foto";
      return;
    }
    if (!/image\/(jpeg|png|webp)/.test(f.type)) {
      notify("warn", "Hanya JPG/PNG/WebP.");
      file.value = "";
      if (fileBtnText) fileBtnText.textContent = "Ganti foto";
      return;
    }
    if (f.size > 2 * 1024 * 1024) {
      notify("warn", "Ukuran maksimal 2MB.");
      file.value = "";
      if (fileBtnText) fileBtnText.textContent = "Ganti foto";
      return;
    }
    const url = URL.createObjectURL(f);
    box.innerHTML = "";
    const img = document.createElement("img");
    img.src = url;
    box.appendChild(img);
    if (fileBtnText) fileBtnText.textContent = "Ganti Foto";
  });

  price?.addEventListener("input", () => {
    price.value = (price.value || "").replace(/[^\d]/g, "");
  });

  form?.addEventListener("submit", (e) => {
    e.preventDefault();

    const descHtml = quill
      ? (quill.root.innerHTML || "").trim()
      : descHidden?.value || "";
    if (descHidden) descHidden.value = descHtml;

    const fd = new FormData(form);
    const name = (fd.get("product_name") || "").toString().trim();
    const cat = (fd.get("category_id") || "").toString();
    const prc = parseInt((fd.get("price") || "0").toString(), 10);
    const stk = parseInt((fd.get("stock") || "0").toString(), 10);

    if (!name) return notify("warn", "Nama produk wajib diisi.");
    if (!cat) return notify("warn", "Kategori wajib dipilih.");
    if (!Number.isFinite(prc) || prc < 1000)
      return notify("warn", "Harga minimal 1000.");
    if (!Number.isFinite(stk) || stk < 0)
      return notify("warn", "Stok tidak valid.");

    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/products.php?action=updateProduct", true);
    const originalBtnText = submitBtn?.textContent || "";
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Menyimpan...";
    }
    xhr.upload.onprogress = (ev) => {
      if (!submitBtn) return;
      if (ev.lengthComputable) {
        const pct = Math.max(
          0,
          Math.min(99, Math.round((ev.loaded / ev.total) * 100))
        );
        submitBtn.textContent = `Mengunggah ${pct}%`;
      }
    };
    xhr.onload = function () {
      let parsed;
      try {
        parsed = JSON.parse(this.responseText || "null");
      } catch (e) {
        notify("error", "Respon server tidak valid.");
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = originalBtnText;
        }
        return;
      }
      if (this.status === 200 && parsed && parsed.success) {
        notify("success", "Produk berhasil diperbarui");
        setTimeout(() => {
          window.location.href = "/pages/seller/product-management.php";
        }, 900);
      } else {
        notify(
          "error",
          (parsed && parsed.message) || "Gagal memperbarui produk."
        );
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = originalBtnText;
        }
      }
    };
    xhr.onerror = () => {
      notify("error", "Jaringan bermasalah.");
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = originalBtnText;
      }
    };
    xhr.send(fd);
  });
})();
