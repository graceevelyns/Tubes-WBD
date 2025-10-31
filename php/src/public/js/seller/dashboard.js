document.addEventListener("DOMContentLoaded", () => {
  const xhr = new XMLHttpRequest();
  xhr.open("GET", "/api/store.php?action=getDashboardStats", true);
  xhr.onload = function() {
    if (xhr.status === 200) {
      const data = JSON.parse(xhr.responseText);
      if (data.success) {
        console.log("Statistik toko:", data.stats);
        document.getElementById("total-products").textContent = data.stats.total_products;
        document.getElementById("pending-orders").textContent = data.stats.pending_orders;
        document.getElementById("low-stock").textContent = data.stats.low_stock;
        document.getElementById("total-revenue").textContent = "Rp" + data.stats.total_revenue.toLocaleString("id-ID");
      } else {
        console.error("Gagal ambil statistik toko:", data.error);
      }
    }
  };
  xhr.onerror = function() {
    console.error("Error saat fetch statistik toko:", xhr.statusText);
  };
  xhr.send();



  const ubahBtn = document.getElementById("ubah-profil");
  const storeView = document.getElementById("store-info");
  const storeEdit = document.getElementById("store-edit");

  ubahBtn.addEventListener("click", () => {
    storeView.style.display = "none";
    storeEdit.style.display = "block";
    storeEdit.scrollIntoView({ behavior: "smooth" });
  });

  document.getElementById("batal-edit").addEventListener("click", () => {
    storeEdit.style.display = "none";
    storeView.style.display = "flex";
  });

  document.getElementById("store-logo-input").addEventListener("change", function(e) {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 100 * 1024 * 1024) {
      alert("Ukuran file terlalu besar (maksimal 100MB)");
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      document.getElementById("logo-preview").src = ev.target.result;
    };
    reader.readAsDataURL(file);
  });

  document.getElementById("edit-store-form").addEventListener("submit", function(e) {
    e.preventDefault();

    const btn = this.querySelector(".btn-save");
    const btnText = btn.querySelector(".btn-text");
    const btnLoading = btn.querySelector(".btn-loading");

    btn.disabled = true;
    btnText.style.display = "none";
    btnLoading.style.display = "flex";

    const formData = new FormData(this);
    formData.append("action", "updateStore");

    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/store.php", true);
    xhr.onload = function() {
      if (xhr.status === 200) {
        const data = JSON.parse(xhr.responseText);
        if (data.success) {
          document.getElementById("store-name").textContent = formData.get("store_name");
          document.getElementById("store-desc").textContent = formData.get("store_description");
          document.getElementById("store-email").textContent = formData.get("email");
          document.getElementById("store-address").textContent = formData.get("address");
          if (data.logo_path) {
            document.getElementById("store-logo").src = data.logo_path;
          }

          alert("Informasi toko berhasil diperbarui!");
          storeEdit.style.display = "none";
          storeView.style.display = "flex";
        } else {
          alert(data.error || "Gagal memperbarui toko.");
        }
      }
    };
    xhr.onerror = function() {
      console.error("Error:", xhr.statusText);
      alert("Terjadi kesalahan.");
    };
    xhr.onloadend = function() {
      btn.disabled = false;
      btnText.style.display = "inline";
      btnLoading.style.display = "none";
    };
    xhr.send(formData);
  });
});
