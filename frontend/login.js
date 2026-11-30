
const API_BASE = "https://smartmart-ai-ubkq.onrender.com";
const API_URL = `${API_BASE}/api/login`;

document.addEventListener("DOMContentLoaded", function () {

    const form = document.getElementById("login-form");

    if (!form) {
        console.error("Login form not found!");
        return;
    }

    form.addEventListener("submit", async function (event) {

        event.preventDefault();

        const email = document.getElementById("email").value.trim();
        const password = document.getElementById("password").value;

        if (!email || !password) {
            alert("Please enter your email and password.");
            return;
        }

        const submitButton =
            form.querySelector('button[type="submit"]');

        const originalText = submitButton.textContent;

        submitButton.disabled = true;
        submitButton.textContent = "Logging in...";

        try {

            const response = await fetch(API_URL, {
                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    email: email,
                    password: password
                })
            });

            const result = await response.json();

            if (response.ok && result.status === "success") {

                // Save logged-in user information
                sessionStorage.setItem(
                    "smartmart_user",
                    JSON.stringify(result.user)
                );

                alert("Login successful! Welcome back.");

                // Redirect to home page
                window.location.href = "index.html";

            } else {

                alert(
                    result.message ||
                    result.error ||
                    "Invalid email or password."
                );

            }

        } catch (error) {

            console.error("Login Error:", error);

            alert(
                "Unable to connect to SmartMart AI server. " +
                "Please try again later."
            );

        } finally {

            submitButton.disabled = false;
            submitButton.textContent = originalText;

        }

    });

});
