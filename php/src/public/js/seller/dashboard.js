document.addEventListener("DOMContentLoaded", () => {
  fetch("/api/store.php?action=getDashboardStats")
    .then(res => res.json())
    .then(data => {
      if (data.success) {
        console.log("Statistik toko:", data.stats);
        document.getElementById("total-products").textContent = data.stats.total_products;
        document.getElementById("pending-orders").textContent = data.stats.pending_orders;
        document.getElementById("low-stock").textContent = data.stats.low_stock;
        document.getElementById("total-revenue").textContent = "Rp" + data.stats.total_revenue.toLocaleString("id-ID");
      } else {
        console.error("Gagal ambil statistik toko:", data.error);
      }
    })
    .catch(err => {
      console.error("Error saat fetch statistik toko:", err);
})
}) ;
