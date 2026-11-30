
const API_BASE = "https://smartmart-ai-ubkq.onrender.com";
const API_URL = `${API_BASE}/api/register`;

document.addEventListener("DOMContentLoaded", function () {

    const form = document.getElementById("registration-form");

    if (!form) {
        console.error("Registration form not found!");
        return;
    }

    form.addEventListener("submit", async function (event) {

        event.preventDefault();

        const name = document.getElementById("name").value.trim();
        const email = document.getElementById("email").value.trim();
        const phone = document.getElementById("phone").value.trim();
        const password = document.getElementById("password").value;
        const confirmPassword =
            document.getElementById("confirm-password").value;

        const terms = document.getElementById("terms").checked;

        const submitButton =
            form.querySelector('button[type="submit"]');

        // Validate fields
        if (!name || !email || !phone || !password || !confirmPassword) {
            alert("Please fill in all fields.");
            return;
        }

        // Validate email
        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailPattern.test(email)) {
            alert("Please enter a valid email address.");
            return;
        }

        // Validate phone
        const phonePattern = /^[0-9]{10,15}$/;

        if (!phonePattern.test(phone)) {
            alert("Please enter a valid phone number.");
            return;
        }

        // Validate password
        if (password.length < 8) {
            alert("Password must contain at least 8 characters.");
            return;
        }

        // Confirm password
        if (password !== confirmPassword) {
            alert("Passwords do not match!");
            return;
        }

        // Terms validation
        if (!terms) {
            alert("Please accept Terms & Conditions.");
            return;
        }

        submitButton.disabled = true;
        submitButton.textContent = "Creating Account...";

        try {

            const response = await fetch(API_URL, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    name: name,
                    email: email,
                    phone: phone,
                    password: password
                })
            });

            const result = await response.json();

            if (!response.ok) {
                alert(result.message || result.error || "Registration failed.");
                return;
            }

            alert("Registration successful! Welcome to SmartMart AI.");

            form.reset();

            window.location.href = "login.html";

        } catch (error) {

            console.error("Registration Error:", error);

            alert(
                "Unable to connect to SmartMart AI server.\n\n" +
                "Please check your internet connection or try again later."
            );

        } finally {

            submitButton.disabled = false;
            submitButton.textContent = "Create Account";

        }

    });

});
