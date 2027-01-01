
// ==========================================
// CAFÉ CUSTOMISER — CUSTOMER CHECKOUT
// Connects checkout to the customer gateway
// and then redirects to payment.html.
// ==========================================

document.addEventListener("DOMContentLoaded", async () => {
    "use strict";

    const CUSTOMER_GATEWAY =
        "https://cpytvevvafcybkppzqde.supabase.co/functions/v1/cafe-customer-gateway";

    const connection = window.CafeConnection;

    const customerConfig = window.CAFE_CUSTOMER_CONFIG || {};
    const deploymentConfig = window.CAFE_DEPLOYMENT_CONFIG || {};

    const checkoutItems = document.getElementById("checkoutItems");
    const checkoutSubtotal = document.getElementById("checkoutSubtotal");
    const checkoutTotal = document.getElementById("checkoutTotal");
    const checkoutDelivery = document.getElementById("checkoutDelivery");
    const customerDetails = document.getElementById("customerDetails");
    const methodButtons = document.querySelectorAll(".method-options button");
    const placeOrderBtn = document.getElementById("placeOrderBtn");

    let cart = [];
    let settings = {};
    let selectedMethod = "Dine In";
    let selectedTable = "";

    // ==========================================
    // 1. LOAD CART AND SETTINGS
    // ==========================================

    try {
        cart = JSON.parse(localStorage.getItem("brewCart") || "[]");
    } catch {
        cart = [];
    }

    try {
        if (connection &&
            typeof connection.getSettings === "function") {
            settings = await connection.getSettings() || {};
        } else if (connection &&
            typeof connection.getLocalSettings === "function") {
            settings = await connection.getLocalSettings() || {};
        }
    } catch (error) {
        console.error("Settings loading error:", error);
    }

    if (!Object.keys(settings).length) {
        try {
            settings = JSON.parse(
                localStorage.getItem("cafeSettingsDraft") || "{}"
            );
        } catch {
            settings = {};
        }
    }

    const businessId =
        settings.businessId ||
        customerConfig.businessId ||
        deploymentConfig.businessId;

    // ==========================================
    // 2. PRICE FORMAT
    // ==========================================

    function formatPrice(price) {
        return "₦" + Number(price || 0).toLocaleString("en-NG");
    }

    // ==========================================
    // 3. DISPLAY CART
    // ==========================================

    function displayCheckoutItems() {
        checkoutItems.innerHTML = "";

        let subtotal = 0;

        if (!cart.length) {
            checkoutItems.textContent = "Your cart is empty.";
        }

        cart.forEach(item => {
            const quantity = Number(item.quantity || 1);
            const itemTotal = Number(item.price || 0) * quantity;

            subtotal += itemTotal;

            const itemDiv = document.createElement("div");
            itemDiv.className = "checkout-item";

            const image = document.createElement("img");
            image.src = item.image || "";
            image.alt = item.name || item.drink || "Product";

            const info = document.createElement("div");
            info.className = "checkout-item-info";

            const name = document.createElement("h4");
            name.textContent =
                (item.name || item.drink || "Product") +
                " × " + quantity;

            const options = document.createElement("p");
            const optionList = Array.isArray(item.options)
                ? item.options
                : [];

            options.textContent = optionList.filter(Boolean).join(" · ");

            const price = document.createElement("span");
            price.className = "checkout-item-price";
            price.textContent = formatPrice(itemTotal);

            info.appendChild(name);
            info.appendChild(options);

            itemDiv.appendChild(image);
            itemDiv.appendChild(info);
            itemDiv.appendChild(price);

            checkoutItems.appendChild(itemDiv);
        });

        checkoutSubtotal.textContent = formatPrice(subtotal);
        checkoutTotal.textContent = formatPrice(subtotal);
        checkoutDelivery.textContent = "Calculated at checkout";
    }

    // ==========================================
    // 4. CUSTOMER DETAILS
    // ==========================================

    function displayCustomerDetails() {
        customerDetails.innerHTML = "";

        if (selectedMethod === "Dine In") {
            customerDetails.innerHTML = `
                <h3>Your Details</h3>

                <div class="notes-section">
                    <label>Full Name</label>
                    <input
                        type="text"
                        id="customerName"
                        placeholder="Enter your full name"
                    >

                    <label>Phone Number</label>
                    <input
                        type="tel"
                        id="customerPhone"
                        placeholder="Enter your phone number"
                    >
                </div>

                <h3>Select your table</h3>

                <div class="table-options">
                    ${[1, 2, 3, 4, 5, 6].map(number =>
                        `<button type="button">Table ${number}</button>`
                    ).join("")}
                </div>

                <div class="notes-section">
                    <h3>Additional notes</h3>
                    <textarea
                        id="orderNotes"
                        placeholder="Any special request?"
                    ></textarea>
                </div>
            `;

            const tableButtons =
                customerDetails.querySelectorAll(".table-options button");

            tableButtons.forEach(button => {
                button.addEventListener("click", () => {
                    tableButtons.forEach(btn =>
                        btn.classList.remove("active")
                    );

                    button.classList.add("active");
                    selectedTable = button.textContent.trim();
                });
            });
        }

        else if (selectedMethod === "Takeaway") {
            customerDetails.innerHTML = `
                <h3>Your Details</h3>

                <div class="notes-section">
                    <label>Full Name</label>
                    <input type="text" id="customerName"
                        placeholder="Enter your full name">

                    <label>Phone Number</label>
                    <input type="tel" id="customerPhone"
                        placeholder="Enter your phone number">

                    <label>Pickup Time</label>
                    <input type="time" id="pickupTime">
                </div>
            `;
        }

        else if (selectedMethod === "Delivery") {
            customerDetails.innerHTML = `
                <h3>Delivery Details</h3>

                <div class="notes-section">
                    <label>Full Name</label>
                    <input type="text" id="customerName"
                        placeholder="Enter your full name">

                    <label>Phone Number</label>
                    <input type="tel" id="customerPhone"
                        placeholder="Enter your phone number">

                    <label>Delivery Address</label>
                    <textarea id="deliveryAddress"
                        placeholder="House number, street, area..."></textarea>

                    <label>Additional Directions</label>
                    <textarea id="deliveryDirections"
                        placeholder="Landmarks or directions (optional)"></textarea>
                </div>
            `;
        }
    }

    // ==========================================
    // 5. SWITCH ORDER METHODS
    // ==========================================

    methodButtons.forEach(button => {
        button.addEventListener("click", () => {
            methodButtons.forEach(btn =>
                btn.classList.remove("active")
            );

            button.classList.add("active");

            selectedMethod = button.textContent.trim();
            selectedTable = "";

            displayCustomerDetails();
        });
    });

    if (methodButtons.length) {
        methodButtons[0].classList.add("active");
    }

    displayCheckoutItems();
    displayCustomerDetails();

    // ==========================================
    // 6. PREPARE ORDER ITEMS
    // ==========================================

    function prepareOrderItems() {
        return cart.map(item => ({
            productId: item.productId || item.id,
            id: item.productId || item.id,

            name: item.name || item.drink || "Product",
            drink: item.name || item.drink || "Product",

            image: item.image || "",
            pricingType: item.pricingType || "fixed",

            selectedSize: item.selectedSize || item.size || null,

            options: Array.isArray(item.options)
                ? item.options
                : [],

            customisations: Array.isArray(item.customisations)
                ? item.customisations
                : [],

            quantity: Number(item.quantity || 1),
            price: Number(item.price || 0)
        }));
    }

    // ==========================================
    // 7. PLACE ORDER
    // ==========================================

    placeOrderBtn.addEventListener("click", async () => {
        if (!cart.length) {
            alert("Your cart is empty!");
            return;
        }

        let customerName = "";
        let customerPhone = "";
        let customerAddress = "";
        let pickupTime = "";
        let additionalNotes = "";

        // Validate all order methods.

        if (selectedMethod === "Dine In" ||
            selectedMethod === "Takeaway" ||
            selectedMethod === "Delivery") {

            customerName =
                document.getElementById("customerName").value.trim();

            customerPhone =
                document.getElementById("customerPhone").value.trim();

            if (!customerName || !customerPhone) {
                alert("Please enter your full name and phone number.");
                return;
            }
        }

        if (selectedMethod === "Dine In") {
            if (!selectedTable) {
                alert("Please select a table number!");
                return;
            }

            additionalNotes =
                document.getElementById("orderNotes").value.trim();
        }

        if (selectedMethod === "Takeaway") {
            pickupTime =
                document.getElementById("pickupTime").value;

            if (!pickupTime) {
                alert("Please select your pickup time!");
                return;
            }
        }

        if (selectedMethod === "Delivery") {
            customerAddress =
                document.getElementById("deliveryAddress").value.trim();

            if (!customerAddress) {
                alert("Please enter your delivery address!");
                return;
            }

            additionalNotes =
                document.getElementById("deliveryDirections").value.trim();
        }

        if (!businessId) {
            alert(
                "The café Business ID could not be loaded. Please check the café website configuration."
            );
            return;
        }

        const order = {
            orderNumber: "BC" + Date.now(),

            businessId,
            method: selectedMethod,

            customerName,
            customerPhone,
            customerAddress,
            pickupTime,
            table: selectedTable,
            notes: additionalNotes,

            items: prepareOrderItems(),

            status: "Pending Payment"
        };

        // ======================================
        // 8. SEND ORDER TO CUSTOMER GATEWAY
        // ======================================

        try {
            placeOrderBtn.disabled = true;
            placeOrderBtn.textContent = "Submitting Order...";

            const response = await fetch(CUSTOMER_GATEWAY, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    action: "create_order",
                    payload: {
                        businessId,
                        order
                    }
                })
            });

            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(
                    result.error || "Your order could not be submitted."
                );
            }

            if (!result.id || !result.orderAccessToken) {
                throw new Error(
                    "The order was created, but its security information was not returned."
                );
            }

            // ==================================
            // 9. SAVE ORDER FOR PAYMENT PAGE
            // ==================================

            const savedOrder = {
                ...order,

                id: result.id,
                orderNumber: result.orderNumber || order.orderNumber,

                items: result.items || order.items,

                subtotal: result.subtotal,
                deliveryFee: result.deliveryFee,
                total: result.total,

                status: result.status || "Pending Payment",

                businessId
            };

            localStorage.setItem(
                "cafeCurrentOrder",
                JSON.stringify(savedOrder)
            );

            localStorage.setItem(
                `cafeOrderAccess_${result.id}`,
                result.orderAccessToken
            );

            // Keep the old key compatible with existing pages.
            localStorage.setItem(
                "brewCurrentOrder",
                JSON.stringify(savedOrder)
            );

            // Clear cart only after successful order creation.
            localStorage.removeItem("brewCart");

            window.location.href = "payment.html";

        } catch (error) {
            console.error("Checkout error:", error);

            alert(error.message || "Something went wrong. Please try again.");

            placeOrderBtn.disabled = false;
            placeOrderBtn.textContent = "Place Order";
        }
    });
});
