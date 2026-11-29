
document.addEventListener("DOMContentLoaded", function () {

    const API_URL = "http://127.0.0.1:5000/api/products";

    let products = [];
    let cart = [];

    try {
        const savedCart = JSON.parse(
            localStorage.getItem("smartmartCart") || "[]"
        );

        cart = Array.isArray(savedCart) ? savedCart : [];
    } catch (error) {
        cart = [];
    }

    let selectedCategory = "All";

    const grid = document.getElementById("product-grid");
    const search = document.getElementById("search");
    const noResults = document.getElementById("no-results");
    const cartOverlay = document.getElementById("cart-overlay");
    const cartItems = document.getElementById("cart-items");

    // SAVE CART
    function saveCart() {
        localStorage.setItem("smartmartCart", JSON.stringify(cart));
    }

    // FETCH PRODUCTS FROM SUPABASE THROUGH FLASK
    async function fetchProducts() {

        try {
            grid.innerHTML = "<p>Loading products...</p>";

            const response = await fetch(API_URL);
            const result = await response.json();

            if (!response.ok || result.status !== "success") {
                throw new Error(result.message || "Unable to load products");
            }

            products = result.products;

            displayProducts();

        } catch (error) {

            console.error("Products API Error:", error);

            grid.innerHTML =
                "<p>Unable to load products. Please check your backend server.</p>";
        }
    }

    // DISPLAY PRODUCTS
    function displayProducts() {

        const searchValue = search.value.toLowerCase();

        const filteredProducts = products.filter(product => {

            const matchesSearch =
                product.name.toLowerCase().includes(searchValue);

            const matchesCategory =
                selectedCategory === "All" ||
                product.category === selectedCategory;

            return matchesSearch && matchesCategory;
        });

        grid.innerHTML = "";

        noResults.hidden = filteredProducts.length !== 0;

        filteredProducts.forEach(product => {

            const card = document.createElement("div");
            card.className = "product-card";

            const image = document.createElement("img");
            image.className = "product-image";
            image.src = product.image_url || "";
            image.alt = product.name;
            image.loading = "lazy";

            const fallback = document.createElement("div");
            fallback.className = "product-fallback";
            fallback.textContent = product.emoji || "🛒";
            fallback.style.display = "none";

            image.onerror = function () {
                this.style.display = "none";
                fallback.style.display = "flex";
            };

            const category = document.createElement("span");
            category.className = "product-category";
            category.textContent = product.category;

            const name = document.createElement("h3");
            name.textContent = product.name;

            const price = document.createElement("p");
            price.className = "product-price";
            price.textContent = "₹" + Number(product.price).toFixed(2);

            const button = document.createElement("button");
            button.className = "add-btn";
            button.textContent = "Add to Cart +";

            button.addEventListener("click", function () {
                addToCart(product.id);
            });

            card.append(
                image,
                fallback,
                category,
                name,
                price,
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
            item => Number(item.id ?? item.product_id) === Number(product.id)
        );

        if (existing) {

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

    }

    // UPDATE CART
    function updateCart() {

        const count = cart.reduce(
            (sum, item) => sum + Number(item.quantity), 0
        );

        document.getElementById("cart-count").textContent = count;

        if (cart.length === 0) {

            cartItems.textContent = "Your cart is empty.";

        } else {

            cartItems.innerHTML = "";

            cart.forEach((item, index) => {

                const cartItem = document.createElement("div");
                cartItem.className = "cart-item";

                const details = document.createElement("div");

                const itemName = document.createElement("strong");
                itemName.textContent = item.name;

                const itemPrice = document.createElement("p");
                itemPrice.textContent =
                    "₹" + Number(item.price).toFixed(2) +
                    " × " + item.quantity;

                details.append(itemName, itemPrice);

                const controls = document.createElement("div");
                controls.className = "quantity-controls";

                const decrease = document.createElement("button");
                decrease.textContent = "−";
                decrease.addEventListener("click", function () {
                    changeQuantity(index, -1);
                });

                const quantity = document.createElement("span");
                quantity.textContent = item.quantity;

                const increase = document.createElement("button");
                increase.textContent = "+";
                increase.addEventListener("click", function () {
                    changeQuantity(index, 1);
                });

                controls.append(decrease, quantity, increase);

                cartItem.append(details, controls);
                cartItems.appendChild(cartItem);

            });

        }

        const total = cart.reduce(
            (sum, item) =>
                sum + Number(item.price) * Number(item.quantity),
            0
        );

        document.getElementById("cart-total").textContent =
            total.toFixed(2);

        saveCart();

    }

    // CHANGE QUANTITY
    function changeQuantity(index, amount) {

        if (!cart[index]) return;

        cart[index].quantity += amount;

        if (cart[index].quantity <= 0) {
            cart.splice(index, 1);
        }

        saveCart();
        updateCart();

    }

    // CATEGORY FILTER
    document.querySelectorAll(".filter-btn").forEach(button => {

        button.addEventListener("click", function () {

            document.querySelector(".filter-btn.active")
                ?.classList.remove("active");

            button.classList.add("active");

            selectedCategory = button.dataset.category;

            displayProducts();

        });

    });

    // SEARCH
    search.addEventListener("input", displayProducts);

    // OPEN CART
    document.getElementById("open-cart")
        .addEventListener("click", function () {
            cartOverlay.classList.add("active");
        });

    // CLOSE CART
    document.getElementById("close-cart")
        .addEventListener("click", function () {
            cartOverlay.classList.remove("active");
        });

    // CLOSE CART WHEN CLICKING OUTSIDE
    cartOverlay.addEventListener("click", function (event) {

        if (event.target === cartOverlay) {
            cartOverlay.classList.remove("active");
        }

    });

    // CHECKOUT
    document.getElementById("checkout-btn")
        .addEventListener("click", function () {

            if (cart.length === 0) {
                alert("Your cart is empty!");
                return;
            }

            saveCart();
            window.location.href = "checkout.html";

        });

    // INITIALIZE
    updateCart();
    fetchProducts();

});
