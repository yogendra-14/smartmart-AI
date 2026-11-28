
/* =====================================
   SMARTMART AI - ADMIN DASHBOARD
===================================== */

// Default products
const defaultProducts = [
    { name: "Fresh Apples", category: "Fruits", price: 120, stock: 50 },
    { name: "Bananas", category: "Fruits", price: 60, stock: 35 },
    { name: "Tomatoes", category: "Vegetables", price: 40, stock: 8 },
    { name: "Potatoes", category: "Vegetables", price: 35, stock: 45 },
    { name: "Fresh Milk", category: "Dairy", price: 35, stock: 20 },
    { name: "Rice", category: "Groceries", price: 65, stock: 5 },
    { name: "Carrots", category: "Vegetables", price: 45, stock: 30 },
    { name: "Oranges", category: "Fruits", price: 80, stock: 25 },
    { name: "Orange Juice", category: "Beverages", price: 90, stock: 15 },
    { name: "Biscuits", category: "Snacks", price: 30, stock: 40 },
    { name: "Fresh Butter", category: "Dairy", price: 55, stock: 3 },
    { name: "Green Grapes", category: "Fruits", price: 100, stock: 22 }
];

// Read and save localStorage safely
function readStorage(key, fallback) {
    try {
        const value = JSON.parse(localStorage.getItem(key));
        return value ?? fallback;
    } catch (error) {
        return fallback;
    }
}

function saveStorage(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
}

// Load products
let products = readStorage("smartmartAdminProducts", null);

if (!Array.isArray(products)) {
    products = defaultProducts.map(product => ({ ...product }));
    saveStorage("smartmartAdminProducts", products);
}

// Currently edited product
let editingIndex = -1;


// =====================================
// DATE
// =====================================

function displayDate() {
    const dateElement = document.getElementById("currentDate");

    if (dateElement) {
        dateElement.textContent = new Date().toLocaleDateString(
            "en-IN",
            {
                day: "numeric",
                month: "short",
                year: "numeric"
            }
        );
    }
}


// =====================================
// PRODUCT MANAGEMENT
// =====================================

function displayProducts() {
    const table = document.getElementById("productTable");

    if (!table) return;

    if (products.length === 0) {
        table.innerHTML = `
            <tr>
                <td colspan="6" class="empty-message">
                    No products available.
                </td>
            </tr>
        `;
        return;
    }

    table.innerHTML = products.map((product, index) => {

        let status = "Available";
        let statusClass = "available";

        if (Number(product.stock) === 0) {
            status = "Out of Stock";
            statusClass = "out";
        } else if (Number(product.stock) <= 10) {
            status = "Low Stock";
            statusClass = "low";
        }

        return `
            <tr>
                <td><strong>${escapeHTML(product.name)}</strong></td>

                <td>${escapeHTML(product.category)}</td>

                <td>₹${Number(product.price).toFixed(2)}</td>

                <td>${Number(product.stock)}</td>

                <td>
                    <span class="status ${statusClass}">
                        ${status}
                    </span>
                </td>

                <td>
                    <button class="action-btn edit-btn"
                        onclick="editProduct(${index})">
                        Edit
                    </button>

                    <button class="action-btn delete-btn"
                        onclick="deleteProduct(${index})">
                        Delete
                    </button>
                </td>
            </tr>
        `;

    }).join("");

    updateOverview();
    displayInventory();
}


// Escape user-entered text before inserting it into HTML
function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}


// =====================================
// ADD PRODUCT MODAL
// =====================================

function showAddProduct() {

    editingIndex = -1;

    document.getElementById("productForm").reset();

    document.querySelector(".modal-header h2").textContent =
        "Add New Product";

    document.querySelector("#productForm button[type='submit']")
        .textContent = "Save Product";

    document.getElementById("productModal").classList.add("show");
}


function closeProductModal() {
    document.getElementById("productModal").classList.remove("show");
}


// =====================================
// SAVE PRODUCT
// =====================================

document.getElementById("productForm").addEventListener("submit", function(event) {

    event.preventDefault();

    const name = document.getElementById("productName").value.trim();

    const category = document.getElementById("productCategory").value;

    const price = Number(document.getElementById("productPrice").value);

    const stock = Number(document.getElementById("productStock").value);

    if (!name || !category || !Number.isFinite(price) ||
        !Number.isFinite(stock) || price <= 0 || stock < 0) {

        alert("Please enter valid product details.");
        return;
    }

    const product = {
        name,
        category,
        price,
        stock
    };

    if (editingIndex === -1) {

        products.push(product);

        alert("Product added successfully!");

    } else {

        products[editingIndex] = product;

        alert("Product updated successfully!");

    }

    saveStorage("smartmartAdminProducts", products);

    closeProductModal();

    displayProducts();

    updateChart();
});


// =====================================
// EDIT PRODUCT
// =====================================

function editProduct(index) {

    const product = products[index];

    if (!product) return;

    editingIndex = index;

    document.getElementById("productName").value = product.name;

    document.getElementById("productCategory").value = product.category;

    document.getElementById("productPrice").value = product.price;

    document.getElementById("productStock").value = product.stock;

    document.querySelector(".modal-header h2").textContent =
        "Edit Product";

    document.querySelector("#productForm button[type='submit']")
        .textContent = "Update Product";

    document.getElementById("productModal").classList.add("show");
}


// =====================================
// DELETE PRODUCT
// =====================================

function deleteProduct(index) {

    const product = products[index];

    if (!product) return;

    const confirmDelete = confirm(
        `Are you sure you want to delete ${product.name}?`
    );

    if (!confirmDelete) return;

    products.splice(index, 1);

    saveStorage("smartmartAdminProducts", products);

    displayProducts();

    updateChart();
}


// =====================================
// INVENTORY MANAGEMENT
// =====================================

function displayInventory() {

    const inventoryList = document.getElementById("inventoryList");

    if (!inventoryList) return;

    if (products.length === 0) {
        inventoryList.innerHTML = "<p>No inventory available.</p>";
        return;
    }

    inventoryList.innerHTML = products.map(product => {

        const stock = Math.max(0, Number(product.stock) || 0);

        // Use 100 units as the visual reference for stock level
        const percentage = Math.min(stock, 100);

        let barClass = "";

        if (stock === 0) {
            barClass = "danger";
        } else if (stock <= 10) {
            barClass = "warning";
        }

        return `
            <div class="inventory-item">

                <div class="inventory-info">
                    <span>${escapeHTML(product.name)}</span>
                    <span>${stock} units</span>
                </div>

                <div class="progress-bar">
                    <div class="progress-fill ${barClass}"
                        style="width: ${percentage}%">
                    </div>
                </div>

            </div>
        `;

    }).join("");
}


// =====================================
// ORDER MANAGEMENT
// =====================================

function getOrders() {

    let orders = readStorage("smartmartOrders", []);

    if (!Array.isArray(orders)) {
        orders = [];
    }

    // Include the latest order created by the payment page
    const latestOrder = readStorage("smartmartLastOrder", null);

    if (
        latestOrder &&
        latestOrder.orderId &&
        !orders.some(order => order.orderId === latestOrder.orderId)
    ) {
        orders.push(latestOrder);
    }

    return orders;
}


function displayOrders() {

    const orderTable = document.getElementById("orderTable");

    if (!orderTable) return;

    const orders = getOrders();

    if (orders.length === 0) {

        orderTable.innerHTML = `
            <tr>
                <td colspan="5" class="empty-message">
                    No orders available yet.
                </td>
            </tr>
        `;

        return;
    }

    orderTable.innerHTML = orders.slice().reverse().map(order => {

        const customerName =
            order.customer?.name || "Customer";

        const amount =
            Number(order.totalAmount) || 0;

        const payment =
            order.paymentMethod || "Unknown";

        const date =
            order.orderDate || "Not available";

        return `
            <tr>
                <td><strong>${escapeHTML(order.orderId || "N/A")}</strong></td>
                <td>${escapeHTML(customerName)}</td>
                <td>₹${amount.toFixed(2)}</td>
                <td>${escapeHTML(payment)}</td>
                <td>${escapeHTML(date)}</td>
            </tr>
        `;

    }).join("");
}


// =====================================
// DASHBOARD OVERVIEW
// =====================================

function updateOverview() {

    const orders = getOrders();

    const totalRevenue = orders.reduce((sum, order) => {
        return sum + (Number(order.totalAmount) || 0);
    }, 0);

    const lowStockCount = products.filter(product => {
        return Number(product.stock) <= 10;
    }).length;

    document.getElementById("totalProducts").textContent =
        products.length;

    document.getElementById("totalOrders").textContent =
        orders.length;

    document.getElementById("totalRevenue").textContent =
        "₹" + totalRevenue.toLocaleString("en-IN");

    document.getElementById("lowStock").textContent =
        lowStockCount;
}


// =====================================
// SALES ANALYTICS
// =====================================

let salesChart = null;

function updateChart() {

    const canvas = document.getElementById("salesChart");

    if (!canvas || typeof Chart === "undefined") return;

    const orders = getOrders();

    const monthlySales = Array(12).fill(0);

    orders.forEach(order => {

        const date = new Date(order.orderDate);

        if (Number.isNaN(date.getTime())) return;

        const month = date.getMonth();

        monthlySales[month] += Number(order.totalAmount) || 0;

    });

    if (salesChart) {
        salesChart.destroy();
    }

    salesChart = new Chart(canvas, {

        type: "line",

        data: {

            labels: [
                "Jan", "Feb", "Mar", "Apr",
                "May", "Jun", "Jul", "Aug",
                "Sep", "Oct", "Nov", "Dec"
            ],

            datasets: [{

                label: "Monthly Revenue (₹)",

                data: monthlySales,

                borderColor: "#178b50",

                backgroundColor: "rgba(23, 139, 80, 0.12)",

                borderWidth: 3,

                fill: true,

                tension: 0.4,

                pointRadius: 4,

                pointBackgroundColor: "#178b50"

            }]

        },

        options: {

            responsive: true,

            maintainAspectRatio: false,

            plugins: {
                legend: {
                    display: true
                }
            },

            scales: {

                y: {
                    beginAtZero: true
                }

            }

        }

    });

}


// =====================================
// SIDEBAR ACTIVE MENU
// =====================================

document.querySelectorAll(".menu-link[href^='#']").forEach(link => {

    link.addEventListener("click", function() {

        document.querySelectorAll(".menu-link").forEach(item => {
            item.classList.remove("active");
        });

        this.classList.add("active");

    });

});


// =====================================
// INITIALIZE DASHBOARD
// =====================================

function initializeDashboard() {

    displayDate();

    displayProducts();

    displayInventory();

    displayOrders();

    updateOverview();

    updateChart();

}

initializeDashboard();
