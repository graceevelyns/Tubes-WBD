(() => {
  "use strict";

  const form = document.getElementById("ap-form");
  const file = document.getElementById("ap-file");
  const box = document.getElementById("ap-imgbox");
  const fileBtnTxt = document.getElementById("ap-file-text");
  const submitBtn = form?.querySelector('button[type="submit"]');
  const nameEl = form?.elements["product_name"];
  const catEl = form?.elements["category_id"];
  const priceEl = form?.elements["price"];
  const stockEl = form?.elements["stock"];
  const descHidden = document.getElementById("ap-desc-hidden");

  const toastSuccess = (msg) => {
    try {
      window.Toaster?.success?.(msg);
    } catch {}
  };

  const ERR = "ap-error",
    ERRB = "ap-error-border";

  function showError(el, msg) {
    if (!el) return;
    clearError(el);
    el.classList.add(ERRB);
    const div = document.createElement("div");
    div.className = ERR;
    div.textContent = msg;

    if (el.type === "file") {
      const hint = el.closest(".ap-grid-img")?.querySelector(".ap-file-hint");
      if (hint) {
        hint.insertAdjacentElement("afterend", div);
        return;
      }
    }

    const anchor = el.closest(".ap-select-wrap") || el;
    anchor.insertAdjacentElement("afterend", div);
  }

  function clearError(el) {
    if (!el) return;
    el.classList.remove(ERRB);
    const parent =
      el.closest(".ap-select-wrap") ||
      el.closest(".ap-grid-img") ||
      el.parentNode ||
      el;
    parent.querySelectorAll("." + ERR)?.forEach((n) => n.remove());
  }

  function clearAllErrors() {
    form?.querySelectorAll("." + ERR)?.forEach((n) => n.remove());
    form
      ?.querySelectorAll("." + ERRB)
      ?.forEach((n) => n.classList.remove(ERRB));
  }

  let quill;
  try {
    if (window.Quill && document.getElementById("ap-desc-editor")) {
      quill = new Quill("#ap-desc-editor", {
        theme: "snow",
        placeholder: "Deskripsi singkat",
        modules: {
          toolbar: [
            [{ header: [false, 1, 2, 3, 4, 5, 6] }],
            ["bold", "italic", "underline", "strike"],
            [{ list: "ordered" }, { list: "bullet" }],
            [{ align: [] }],
            ["link"],
            ["clean"],
          ],
        },
      });
    }
  } catch {}

  const validateName = () => {
    const v = (nameEl.value || "").trim();
    clearError(nameEl);
    if (!v) showError(nameEl, "Nama produk wajib diisi");
    else if (v.length > 200) showError(nameEl, "Nama maksimal 200 karakter");
    return v && v.length <= 200;
  };

  const validateCat = () => {
    const v = (catEl.value || "").trim();
    clearError(catEl);
    if (!v) showError(catEl, "Pilih kategori terlebih dahulu");
    return !!v;
  };

  const validatePrice = () => {
    const raw = (priceEl.value || "").replace(/[^\d]/g, "");
    priceEl.value = raw;
    const n = parseInt(raw || "0", 10);
    const MAX = 2147483647;
    clearError(priceEl);
    if (!raw) showError(priceEl, "Harga wajib diisi");
    else if (n < 1000) showError(priceEl, "Harga minimal Rp1000");
    else if (n > MAX) showError(priceEl, "Harga maksimal Rp2.147.483.647");
    return Number.isFinite(n) && n >= 1000 && n <= MAX;
  };

  const validateStock = () => {
    const v = (stockEl.value || "").trim();
    const MAX = 2147483647;
    clearError(stockEl);
    if (v === "") {
      showError(stockEl, "Stok wajib diisi");
      return false;
    }
    if (!/^\d+$/.test(v)) {
      showError(stockEl, "Stok harus bilangan bulat");
      return false;
    }
    const n = parseInt(v, 10);
    if (n < 0) showError(stockEl, "Stok tidak boleh negatif");
    else if (n > MAX) showError(stockEl, "Stok maksimal 2.147.483.647");
    return Number.isFinite(n) && n >= 0 && n <= MAX;
  };

  const validateImage = () => {
    clearError(file);
    const f = file.files?.[0];
    if (!f) return true;
    if (!/image\/(jpeg|png|webp)/.test(f.type)) {
      showError(file, "Format gambar harus jpg/jpeg/png/webp");
      return false;
    }
    if (f.size > 2 * 1024 * 1024) {
      showError(file, "Ukuran gambar maksimal 2MB");
      return false;
    }
    return true;
  };

  const validateDesc = () => {
    if (!quill) return true;
    clearError(descHidden);
    const plain = quill.getText().trim();
    if (!plain) {
      showError(descHidden, "Deskripsi wajib diisi");
      return false;
    }
    if (plain.length > 1000) {
      showError(descHidden, "Deskripsi maksimal 1000 karakter");
      return false;
    }
    descHidden.value = (quill.root.innerHTML || "").trim();
    return true;
  };

  nameEl?.addEventListener("input", validateName);
  catEl?.addEventListener("change", validateCat);
  priceEl?.addEventListener("input", validatePrice);
  stockEl?.addEventListener("input", validateStock);

  file?.addEventListener("change", () => {
    if (!validateImage()) {
      box.innerHTML = "Tidak ada foto";
      if (fileBtnTxt) fileBtnTxt.textContent = "Pilih foto";
      file.value = "";
      return;
    }
    const f = file.files?.[0];
    if (!f) {
      box.innerHTML = "Tidak ada foto";
      fileBtnTxt && (fileBtnTxt.textContent = "Pilih foto");
      return;
    }
    const url = URL.createObjectURL(f);
    box.innerHTML = "";
    const img = document.createElement("img");
    img.src = url;
    box.appendChild(img);
    fileBtnTxt && (fileBtnTxt.textContent = "Ganti Foto");
  });

  if (quill) quill.on("text-change", validateDesc);

  form?.addEventListener("submit", (e) => {
    e.preventDefault();
    clearAllErrors();

    const ok =
      validateName() &
      validateCat() &
      validatePrice() &
      validateStock() &
      validateImage() &
      validateDesc();

    if (!ok) {
      submitBtn &&
        ((submitBtn.disabled = true),
        setTimeout(() => (submitBtn.disabled = false), 500));
      return;
    }

    const fd = new FormData(form);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/create.php", true);
    xhr.withCredentials = true;

    const original = submitBtn?.textContent || "";
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Menyimpan...";
    }

    xhr.upload.onprogress = (ev) => {
      if (!submitBtn) return;
      if (ev.lengthComputable) {
        const pct = Math.round((ev.loaded / ev.total) * 100);
        submitBtn.textContent = `Mengunggah ${pct}%`;
      }
    };

    xhr.onload = function () {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = original;
      }
      let parsed = null;
      try {
        parsed = JSON.parse(this.responseText || "null");
      } catch {}
      if (this.status === 200 && parsed?.success) {
        toastSuccess("Produk berhasil ditambahkan");
        setTimeout(() => {
          window.location.href = "/pages/seller/product-management.php";
        }, 800);
      } else {
        const msg = parsed?.message || "Gagal menyimpan produk.";
        let target = nameEl;
        if (/harga/i.test(msg)) target = priceEl;
        else if (/stok/i.test(msg)) target = stockEl;
        else if (/kategori/i.test(msg)) target = catEl;
        else if (/deskripsi/i.test(msg)) target = descHidden;
        showError(target, msg);
      }
    };

    xhr.onerror = () => {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = original;
      }
      showError(nameEl, "Jaringan bermasalah, coba lagi.");
    };

    xhr.send(fd);
  });
})();
