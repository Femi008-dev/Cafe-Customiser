
document.addEventListener("DOMContentLoaded", async () => {
    "use strict";

    // ==========================================
    // 1. INITIAL SETUP
    // ==========================================

    const connection = window.CafeConnection;

    const CUSTOMER_GATEWAY =
        "https://cpytvevvafcybkppzqde.supabase.co/functions/v1/cafe-customer-gateway";

    const methodButtons = document.querySelectorAll(
        ".method-options button"
    );

    const customerDetails = document.getElementById(
        "customerDetails"
    );

    const checkoutItems = document.getElementById(
        "checkoutItems"
    );

    const subtotalElement = document.getElementById(
        "checkoutSubtotal"
    );

    const deliveryElement = document.getElementById(
        "checkoutDelivery"
    );

    const totalElement = document.getElementById(
        "checkoutTotal"
    );

    const placeOrderButton = document.getElementById(
        "placeOrderBtn"
    );

    if (!connection) {
        alert("The website connection could not load.");
        return;
    }

    // ==========================================
    // 2. LOAD CART AND SETTINGS
    // ==========================================

    let cart = [];
    let settings = {};

    try {
        cart = await connection.getLocalCart();
    } catch {
        try {
            cart = JSON.parse(
                localStorage.getItem("brewCart") || "[]"
            );
        } catch {
            cart = [];
        }
    }

    try {
        settings = await connection.getLocalSettings();
    } catch {
        try {
            settings = JSON.parse(
                localStorage.getItem("cafeSettingsDraft") || "{}"
            );
        } catch {
            settings = {};
        }
    }

    cart = Array.isArray(cart) ? cart : [];

    if (!cart.length) {
        alert("Your cart is empty.");
        window.location.href = "menu.html";
        return;
    }

    // ==========================================
    // 3. CHECKOUT STATE
    // ==========================================

    let selectedMethod = "";
    let selectedTable = "";

    const money = value =>
        "₦" + Number(value || 0).toLocaleString("en-NG");

    const getProductName = item =>
        item.name || item.drink || "Product";

    const getSubtotal = () => {
        return cart.reduce((sum, item) => {
            const quantity = Number(item.quantity) || 1;
            const price = Number(item.price) || 0;

            return sum + (price * quantity);
        }, 0);
    };

    const getDeliveryFee = () => {
        if (selectedMethod !== "Delivery") {
            return 0;
        }

        return Math.max(
            0,
            Number(settings.deliveryFee) || 0
        );
    };

    // ==========================================
    // 4. DISPLAY CART ITEMS
    // ==========================================

    function renderCart() {
        if (!checkoutItems) return;

        checkoutItems.innerHTML = "";

        cart.forEach(item => {
            const itemElement = document.createElement("div");

            itemElement.className = "checkout-item";

            const name = getProductName(item);
            const quantity = Number(item.quantity) || 1;
            const options = Array.isArray(item.options)
                ? item.options
                : [];

            const customisations = Array.isArray(item.customisations)
                ? item.customisations
                : [];

            const optionText = [
                ...options,
                ...customisations.map(option =>
                    `${option.group}: ${option.name}`
                )
            ].join(", ");

            itemElement.innerHTML = `
                <div class="checkout-item-info">
                    <h4>${escapeHTML(name)}</h4>
                    <p>Quantity: ${quantity}</p>
                    ${optionText
                        ? `<small>${escapeHTML(optionText)}</small>`
                        : ""}
                </div>

                <strong>
                    ${money(Number(item.price) * quantity)}
                </strong>
            `;

            checkoutItems.appendChild(itemElement);
        });
    }

    function escapeHTML(value) {
        return String(value ?? "").replace(
            /[&<>"']/g,
            character => ({
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#039;"
            })[character]
        );
    }

    // ==========================================
    // 5. UPDATE CHECKOUT TOTALS
    // ==========================================

    function updateTotals() {
        const subtotal = getSubtotal();
        const deliveryFee = getDeliveryFee();
        const total = subtotal + deliveryFee;

        if (subtotalElement) {
            subtotalElement.textContent = money(subtotal);
        }

        if (deliveryElement) {
            deliveryElement.textContent = money(deliveryFee);
        }

        if (totalElement) {
            totalElement.textContent = money(total);
        }
    }

    // ==========================================
    // 6. CUSTOMER DETAILS
    // ==========================================

    function getFieldValue(id) {
        return document.getElementById(id)?.value.trim() || "";
    }

    function updateCustomerDetails() {
        if (!customerDetails) return;

        const fields = customerDetails.querySelectorAll(
            "input, textarea, select"
        );

        fields.forEach(field => {
            field.required = false;
        });

        if (selectedMethod === "Dine In") {
            const tableArea = document.querySelector(
                ".table-options, #tableOptions"
            );

            if (tableArea) {
                tableArea.style.display = "";
            }

            return;
        }

        if (selectedMethod === "Takeaway") {
            if (document.getElementById("customerName")) {
                document.getElementById("customerName").required = true;
            }

            if (document.getElementById("customerPhone")) {
                document.getElementById("customerPhone").required = true;
            }

            if (document.getElementById("pickupTime")) {
                document.getElementById("pickupTime").required = true;
            }

            return;
        }

        if (selectedMethod === "Delivery") {
            [
                "customerName",
                "customerPhone",
                "customerAddress"
            ].forEach(id => {
                const field = document.getElementById(id);

                if (field) field.required = true;
            });
        }
    }

    // ==========================================
    // 7. ORDER METHOD SELECTION
    // ==========================================

    methodButtons.forEach(button => {
        button.addEventListener("click", () => {
            methodButtons.forEach(item =>
                item.classList.remove("active")
            );

            button.classList.add("active");

            selectedMethod =
                button.dataset.method ||
                button.dataset.value ||
                button.textContent.trim();

            updateCustomerDetails();
            updateTotals();
        });
    });

    // ==========================================
    // 8. TABLE SELECTION
    // ==========================================

    const tableButtons = document.querySelectorAll(
        ".table-options button, #tableOptions button, [data-table]"
    );

    tableButtons.forEach(button => {
        button.addEventListener("click", () => {
            tableButtons.forEach(item =>
                item.classList.remove("active")
            );

            button.classList.add("active");

            selectedTable =
                button.dataset.table ||
                button.value ||
                button.textContent.trim();
        });
    });

    // ==========================================
    // 9. VALIDATE CUSTOMER DETAILS
    // ==========================================

    function validateCheckout() {
        if (!cart.length) {
            alert("Your cart is empty.");
            return false;
        }

        if (!selectedMethod) {
            alert("Please select your order method.");
            return false;
        }

        if (selectedMethod === "Dine In" && !selectedTable) {
            alert("Please select your table.");
            return false;
        }

        if (selectedMethod !== "Dine In") {
            const name = getFieldValue("customerName");
            const phone = getFieldValue("customerPhone");

            if (!name || !phone) {
                alert("Please enter your name and phone number.");
                return false;
            }
        }

        if (
            selectedMethod === "Takeaway" &&
            !getFieldValue("pickupTime")
        ) {
            alert("Please select your pickup time.");
            return false;
        }

        if (
            selectedMethod === "Delivery" &&
            !getFieldValue("customerAddress")
        ) {
            alert("Please enter your delivery address.");
            return false;
        }

        return true;
    }

    // ==========================================
    // 10. CREATE ORDER SNAPSHOT
    // ==========================================

    function buildOrder() {
        const items = cart.map(item => {
            const quantity = Number(item.quantity) || 1;
            const price = Number(item.price) || 0;

            return {
                productId: item.productId || null,

                name: getProductName(item),
                drink: getProductName(item),

                image: item.image || "",

                pricingType: item.pricingType || "fixed",

                selectedSize: item.selectedSize || null,

                options: Array.isArray(item.options)
                    ? [...item.options]
                    : [],

                customisations: Array.isArray(item.customisations)
                    ? item.customisations.map(option => ({
                        group: option.group,
                        name: option.name,
                        price: Number(option.price) || 0
                    }))
                    : [],

                quantity,

                price,

                total: price * quantity
            };
        });

        const subtotal = getSubtotal();
        const deliveryFee = getDeliveryFee();

        return {
            orderNumber: "ORD" + Date.now(),

            method: selectedMethod,

            customerName:
                selectedMethod === "Dine In"
                    ? ""
                    : getFieldValue("customerName"),

            customerPhone:
                selectedMethod === "Dine In"
                    ? ""
                    : getFieldValue("customerPhone"),

            customerAddress: getFieldValue("customerAddress"),

            deliveryDirections: getFieldValue(
                "deliveryDirections"
            ),

            pickupTime: getFieldValue("pickupTime"),

            table: selectedTable,

            notes: getFieldValue("orderNotes"),

            items,

            subtotal,

            deliveryFee,

            deliveryFeeSet: deliveryFee > 0,

            total: subtotal + deliveryFee,

            orderDate: new Date().toISOString(),

            status: "Pending"
        };
    }

    // ==========================================
    // 11. SAVE LOCAL ORDER
    // ==========================================

    async function saveLocalOrder(order) {
        await connection.saveLocalOrder(order);

        if (typeof connection.saveCurrentOrder === "function") {
            await connection.saveCurrentOrder(order);
        }

        if (typeof connection.clearLocalCart === "function") {
            await connection.clearLocalCart();
        } else {
            localStorage.removeItem("brewCart");
        }

        localStorage.setItem(
            "cafeCurrentOrder",
            JSON.stringify(order)
        );

        window.location.href = "order-confirmation.html";
    }

    // ==========================================
    // 12. SUBMIT PUBLIC ORDER
    // ==========================================

    async function submitPublicOrder(order) {
        const businessId = settings.businessId;

        if (!businessId) {
            throw new Error(
                "This café's Business ID is missing. Please contact the café."
            );
        }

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

        if (!result.order?.id || !result.orderAccessToken) {
            throw new Error(
                "The gateway did not return the required order security details."
            );
        }

        // Save the secure order access token for payment operations.
        localStorage.setItem(
            `cafeOrderAccess_${result.order.id}`,
            result.orderAccessToken
        );

        const savedOrder = {
            ...order,

            id: result.order.id,

            orderNumber: result.order.orderNumber,

            status: result.order.status,

            subtotal: result.order.subtotal,

            deliveryFee: result.order.deliveryFee,

            total: result.order.total,

            items: result.order.items
        };

        localStorage.setItem(
            "cafeCurrentOrder",
            JSON.stringify(savedOrder)
        );

        // Clear the customer's cart after successful order creation.
        if (typeof connection.clearLocalCart === "function") {
            await connection.clearLocalCart();
        } else {
            localStorage.removeItem("brewCart");
        }

        // Keep the order details available to the confirmation page.
        window.location.href = "order-confirmation.html";
    }

    // ==========================================
    // 13. PLACE ORDER
    // ==========================================

    async function placeOrder() {
        if (!validateCheckout()) return;

        const originalText = placeOrderButton
            ? placeOrderButton.textContent
            : "Place Order";

        try {
            if (placeOrderButton) {
                placeOrderButton.disabled = true;
                placeOrderButton.textContent = "Submitting order...";
            }

            const order = buildOrder();

            const mode = connection.getMode();

            if (mode === "local") {
                await saveLocalOrder(order);
                return;
            }

            await submitPublicOrder(order);

        } catch (error) {
            console.error("Checkout error:", error);

            alert(
                error.message ||
                "Something went wrong while placing your order."
            );

        } finally {
            if (placeOrderButton) {
                placeOrderButton.disabled = false;
                placeOrderButton.textContent = originalText;
            }
        }
    }

    // ==========================================
    // 14. PLACE ORDER BUTTON
    // ==========================================

    if (placeOrderButton) {
        placeOrderButton.addEventListener(
            "click",
            placeOrder
        );
    }

    // ==========================================
    // 15. INITIAL DISPLAY
    // ==========================================

    renderCart();
    updateTotals();

});
