export function getUserFromCookie() {
    const cookieVal = document.cookie
        .split("; ")
        .find((row) => row.startsWith("user_info="))
        ?.split("=")[1];
    if (cookieVal) {
        return JSON.parse(decodeURIComponent(cookieVal));
    }
    return null;
}