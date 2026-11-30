
const API_BASE_URL = "https://smartmart-ai-ubkq.onrender.com";
const API_URL = `${API_BASE_URL}/api/products`;

document.addEventListener("DOMContentLoaded", function () {

    let products = [];
    let cart = [];

    let selectedCategory = "All";

    // HTML ELEMENTS
    const grid = document.getElementById("product-grid");
    const search = document.getElementById("search");
    const noResults = document.getElementById("no-results");

    const cartOverlay = document.getElementById("cart-overlay");
    const cartItems = document.getElementById("cart-items");

    const cartCount = document.getElementById("cart-count");
    const cartTotal = document.getElementById("cart-total");

    // CHECK REQUIRED ELEMENTS
    if (!grid) {
        console.error("Product grid not found!");
        return;
    }

    // LOAD SAVED CART
    try {
        const savedCart = JSON.parse(
            localStorage.getItem("smartmartCart") || "[]"
        );

        cart = Array.isArray(savedCart) ? savedCart : [];

    } catch (error) {
        cart = [];
    }

    // SAVE CART
    function saveCart() {
        localStorage.setItem(
            "smartmartCart",
            JSON.stringify(cart)
        );
    }

    // FETCH PRODUCTS FROM RENDER + SUPABASE
    async function fetchProducts() {

        try {

            grid.innerHTML = "<p>Loading products...</p>";

            const response = await fetch(API_URL, {
                method: "GET",
                headers: {
                    "Accept": "application/json"
                },
                cache: "no-store"
            });

            if (!response.ok) {
                throw new Error(
                    "Server error: " + response.status
                );
            }

            const result = await response.json();

            if (
                result.status !== "success" ||
                !Array.isArray(result.products)
            ) {
                throw new Error(
                    result.message || "Invalid product response"
                );
            }

            products = result.products;

            console.log("Products loaded:", products);

            displayProducts();

        } catch (error) {

            console.error("Products API Error:", error);

            grid.innerHTML = `
                <p class="error-message">
                    Unable to load products.
                    Please refresh the page.
                </p>
            `;

        }
    }

    // NORMALIZE CATEGORY NAMES
    function normalizeCategory(category) {

        const value = String(category || "")
            .trim()
            .toLowerCase();

        if (value === "groceries" || value === "grocery") {
            return "grocery";
        }

        return value;
    }

    // DISPLAY PRODUCTS
    function displayProducts() {

        const searchValue = search
            ? search.value.trim().toLowerCase()
            : "";

        const filteredProducts = products.filter(product => {

            const matchesSearch =
                String(product.name || "")
                    .toLowerCase()
                    .includes(searchValue);

            const matchesCategory =
                selectedCategory === "All" ||
                normalizeCategory(product.category) ===
                normalizeCategory(selectedCategory);

            return matchesSearch && matchesCategory;

        });

        grid.innerHTML = "";

        if (noResults) {
            noResults.hidden = filteredProducts.length !== 0;
        }

        if (filteredProducts.length === 0) {
            grid.innerHTML = `
                <p class="no-products">
                    No products found. Try another search.
                </p>
            `;
            return;
        }

        filteredProducts.forEach(product => {

            const card = document.createElement("div");
            card.className = "product-card";

            // PRODUCT IMAGE OR EMOJI
            const fallback = document.createElement("div");

            fallback.className = "product-fallback";
            fallback.textContent = product.emoji || "🛒";

            const imageUrl = product.image_url;

            if (imageUrl) {

                const image = document.createElement("img");

                image.className = "product-image";
                image.src = imageUrl;
                image.alt = product.name;
                image.loading = "lazy";

                image.onerror = function () {
                    image.style.display = "none";
                    fallback.style.display = "flex";
                };

                card.appendChild(image);
                fallback.style.display = "none";

            } else {

                fallback.style.display = "flex";

            }

            card.appendChild(fallback);

            // CATEGORY
            const category = document.createElement("span");

            category.className = "product-category";
            category.textContent = product.category || "General";

            // NAME
            const name = document.createElement("h3");

            name.textContent = product.name;

            // PRICE
            const price = document.createElement("p");

            price.className = "product-price";

            price.textContent =
                "₹" + Number(product.price).toFixed(2);

            // STOCK
            const stock = document.createElement("p");

            stock.className = "product-stock";

            stock.textContent =
                Number(product.stock) > 0
                    ? "In Stock: " + product.stock
                    : "Out of Stock";

            // ADD TO CART BUTTON
            const button = document.createElement("button");

            button.className = "add-btn";

            button.textContent =
                Number(product.stock) > 0
                    ? "Add to Cart +"
                    : "Out of Stock";

            button.disabled = Number(product.stock) <= 0;

            button.addEventListener("click", function () {

                addToCart(product.id);

            });

            card.append(
                category,
                name,
                price,
                stock,
                button
            );

            grid.appendChild(card);

        });

    }

    // ADD TO CART
    function addToCart(productId) {

        const product = products.find(
            p => Number(p.id) === Number(productId)
        );

        if (!product) return;

        const existing = cart.find(
            item =>
                Number(item.id ?? item.product_id) ===
                Number(product.id)
        );

        if (existing) {

            if (existing.quantity >= Number(product.stock)) {
                alert("Maximum available stock reached.");
                return;
            }

            existing.id = Number(product.id);
            existing.quantity++;

        } else {

            cart.push({
                id: Number(product.id),
                name: product.name,
                price: Number(product.price),
                quantity: 1
            });

        }

        saveCart();
        updateCart();

        alert(product.name + " added to cart!");

    }

    // UPDATE CART
    function updateCart() {

        const count = cart.reduce(
            (sum, item) =>
                sum + Number(item.quantity || 0),
            0
        );

        if (cartCount) {
            cartCount.textContent = count;
        }

        if (cartItems) {

            cartItems.innerHTML = "";

            if (cart.length === 0) {

                cartItems.textContent = "Your cart is empty.";

            } else {

                cart.forEach((item, index) => {

                    const cartItem =
                        document.createElement("div");

                    cartItem.className = "cart-item";

                    const details =
                        document.createElement("div");

                    const itemName =
                        document.createElement("strong");

                    itemName.textContent = item.name;

                    const itemPrice =
                        document.createElement("p");

                    itemPrice.textContent =
                        "₹" +
                        Number(item.price).toFixed(2) +
                        " × " +
                        item.quantity;

                    details.append(itemName, itemPrice);

                    const controls =
                        document.createElement("div");

                    controls.className = "quantity-controls";

                    const decrease =
                        document.createElement("button");

                    decrease.textContent = "−";

                    decrease.addEventListener("click", function () {
                        changeQuantity(index, -1);
                    });

                    const quantity =
                        document.createElement("span");

                    quantity.textContent = item.quantity;

                    const increase =
                        document.createElement("button");

                    increase.textContent = "+";

                    increase.addEventListener("click", function () {
                        changeQuantity(index, 1);
                    });

                    controls.append(
                        decrease,
                        quantity,
                        increase
                    );

                    cartItem.append(details, controls);

                    cartItems.appendChild(cartItem);

                });

            }

        }

        const total = cart.reduce(
            (sum, item) =>
                sum +
                Number(item.price) *
                Number(item.quantity),
            0
        );

        if (cartTotal) {
            cartTotal.textContent = total.toFixed(2);
        }

        saveCart();

    }

    // CHANGE QUANTITY
    function changeQuantity(index, amount) {

        if (!cart[index]) return;

        cart[index].quantity += amount;

        if (cart[index].quantity <= 0) {
            cart.splice(index, 1);
        }

        updateCart();

    }

    // CATEGORY FILTERS
    document.querySelectorAll(".filter-btn").forEach(button => {

        button.addEventListener("click", function () {

            document.querySelector(
                ".filter-btn.active"
            )?.classList.remove("active");

            button.classList.add("active");

            selectedCategory =
                button.dataset.category || "All";

            displayProducts();

        });

    });

    // SEARCH
    if (search) {
        search.addEventListener("input", displayProducts);
    }

    // OPEN CART
    const openCart = document.getElementById("open-cart");

    if (openCart && cartOverlay) {

        openCart.addEventListener("click", function () {
            cartOverlay.classList.add("active");
        });

    }

    // CLOSE CART
    const closeCart = document.getElementById("close-cart");

    if (closeCart && cartOverlay) {

        closeCart.addEventListener("click", function () {
            cartOverlay.classList.remove("active");
        });

        cartOverlay.addEventListener("click", function (event) {

            if (event.target === cartOverlay) {
                cartOverlay.classList.remove("active");
            }

        });

    }

    // CHECKOUT
    const checkoutButton =
        document.getElementById("checkout-btn");

    if (checkoutButton) {

        checkoutButton.addEventListener("click", function () {

            if (cart.length === 0) {
                alert("Your cart is empty!");
                return;
            }

            saveCart();

            window.location.href = "checkout.html";

        });

    }

    // INITIALIZE
    updateCart();

    fetchProducts();

});
