import { hashPassword } from "../utils/hash.js";
import { getUserFromCookie } from "../utils/userData.js";

document.addEventListener("DOMContentLoaded", () => {
	const form = document.getElementById("login-form");
	const errorMsg = document.getElementById("error-msg");
	console.log("Masuk")

	form.addEventListener("submit", async (e) => {
		e.preventDefault();
		const payload = {
			email: document.getElementById("email").value,
			password: await hashPassword(document.getElementById("password").value),
		};

		try {
			const res = await fetch("/api/auth.php?action=login", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				credentials: "same-origin",
				body: JSON.stringify(payload),
			});
			console.log("Res:", res)
			console.log("Res ok:", res.ok)
			const data = await res.json();
			console.log("Data:", data)
			if (res.ok && data.success) {
				const user = getUserFromCookie();
				if (user) {
					if (user.role === "SELLER") {
						location.href = "/pages/seller/dashboard.html";
					} else if (user.role === "BUYER") {
						location.href = "/pages/buyer/dashboard.html";
					}
				} else {
					location.href = "/pages/buyer/dashboard.html";
				}
			} else {
				errorMsg.textContent = data.error || "Login gagal.";
			}
		} catch (_) {
			errorMsg.textContent = "Server error!";
		}
	});
});
