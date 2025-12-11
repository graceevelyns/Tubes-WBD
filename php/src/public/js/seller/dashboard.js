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

  let quillEditor = null;

  const ubahBtn = document.getElementById("ubah-profil");
  const storeView = document.getElementById("store-info");
  const storeEdit = document.getElementById("store-edit");

  ubahBtn.addEventListener("click", () => {
    storeView.style.display = "none";
    storeEdit.style.display = "block";
    storeEdit.scrollIntoView({ behavior: "smooth" });

    if (!quillEditor) {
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

      const storeDescription = window.STORE_DESCRIPTION || '';
      quillEditor.root.innerHTML = storeDescription;
    }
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

    if (quillEditor) {
      document.getElementById("store_description").value = quillEditor.root.innerHTML;
    }

    const formData = new FormData(this);
    formData.append("action", "updateStore");
    
    const chatEnabled = this.querySelector('input[name="chat_enabled"]');
    const auctionEnabled = this.querySelector('input[name="auction_enabled"]');
    const orderEnabled = this.querySelector('input[name="order_enabled"]');
    
    if (chatEnabled) formData.set("chat_enabled", chatEnabled.checked ? "1" : "0");
    if (auctionEnabled) formData.set("auction_enabled", auctionEnabled.checked ? "1" : "0");
    if (orderEnabled) formData.set("order_enabled", orderEnabled.checked ? "1" : "0");

    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/store.php", true);
    xhr.onload = function() {
      if (xhr.status === 200) {
        const data = JSON.parse(xhr.responseText);
        if (data.success) {
          document.getElementById("store-name").textContent = formData.get("store_name");
          document.getElementById("store-desc").innerHTML = formData.get("store_description");
          document.getElementById("store-email").textContent = formData.get("email");
          document.getElementById("store-address").textContent = formData.get("address");
          if (data.logo_path) {
            document.getElementById("store-logo").src = data.logo_path;
          }

          window.STORE_DESCRIPTION = formData.get("store_description");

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

  const exportBtn = document.getElementById("export-csv-btn");
  if (exportBtn) {
    exportBtn.addEventListener("click", function() {
      const originalText = this.innerHTML;

      this.disabled = true;
      this.innerHTML = `
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="12" cy="12" r="10" opacity="0.25"></circle>
          <path d="M12 2 A10 10 0 0 1 22 12" stroke-linecap="round">
            <animateTransform attributeName="transform" type="rotate" from="0 12 12" to="360 12 12" dur="1s" repeatCount="indefinite"/>
          </path>
        </svg>
        Generating CSV...
      `;

      const xhr = new XMLHttpRequest();
      xhr.open("GET", "/api/export.php?action=exportPerformanceCSV", true);

      xhr.onload = function() {
        if (xhr.status === 200) {
          try {
            const data = JSON.parse(xhr.responseText);
            if (data.success) {
              const csvContent = atob(data.data.csv_data);
              const filename = data.data.filename;

              const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
              const link = document.createElement("a");

              if (navigator.msSaveBlob) {
                navigator.msSaveBlob(blob, filename);
              } else {
                link.href = URL.createObjectURL(blob);
                link.download = filename;
                link.style.display = "none";
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
              }

              alert("CSV berhasil didownload!");
            } else {
              alert(data.error || "Gagal mengekspor data.");
            }
          } catch (e) {
            console.error("Parse error:", e);
            alert("Terjadi kesalahan saat memproses data.");
          }
        } else {
          alert("Gagal mengambil data. Status: " + xhr.status);
        }
      };

      xhr.onerror = function() {
        console.error("Network error:", xhr.statusText);
        alert("Terjadi kesalahan jaringan.");
      };

      xhr.onloadend = function() {
        exportBtn.disabled = false;
        exportBtn.innerHTML = originalText;
      };

      xhr.send();
    });
  }
});
