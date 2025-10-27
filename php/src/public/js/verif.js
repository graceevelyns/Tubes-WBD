    document.addEventListener("DOMContentLoaded", async () => {
        const userId = document.cookie
            .split("; ")
            .find(row => row.startsWith("user_id="))
            ?.split("=")[1];
        console.log("Cookie user_id:", userId);
        if (!userId) {
            window.location.href = "/pages/auth/login.html";
            return;
        }

        console.log("User login dengan ID:", userId);
    });