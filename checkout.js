
document.addEventListener("DOMContentLoaded", async () => {
    "use strict";

    // ==========================================
    // 1. INITIAL SETUP
    // ==========================================

    const connection = window.CafeConnection;

    const customerConfig = window.CAFE_CUSTOMER_CONFIG || {};
    const deploymentConfig = window.CAFE_DEPLOYMENT_CONFIG || {};

    const CUSTOMER_GATEWAY =
        customerConfig.gatewayUrl ||
        "https://cpytvevvafcybkppzqde.supabase.co/functions/v1/cafe-customer-gateway";

    const methodButtons = document.querySelectorAll(".method-options button");
    const customerDetails = document.getElementById("customerDetails");
    const dineInSection = document.getElementById("dineInSection");
    const takeawaySection = document.getElementById("takeawaySection");
    const deliverySection = document.getElementById("deliverySection");

    const checkoutItems = document.getElementById("checkoutItems");
    const subtotalElement = document.getElementById("checkoutSubtotal");
    const deliveryElement = document.getElementById("checkoutDelivery");
    const totalElement = document.getElementById("checkoutTotal");

    const placeOrderButton = document.getElementById("placeOrderBtn");
    const businessNameElement = document.getElementById("siteBusinessName");

    // ==========================================
    // 2. STORAGE HELPERS
    // ==========================================

    function readStorage(key, fallback = null) {
        try {
            const value = localStorage.getItem(key);
            return value ? JSON.parse(value) : fallback;
        } catch (error) {
            console.warn(`Could not read ${key}:`, error);
            return fallback;
        }
    }

    function writeStorage(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
            return true;
        } catch (error) {
            console.error(`Could not save ${key}:`, error);
            return false;
        }
    }

    // ==========================================
    // 3. LOAD CART AND SETTINGS
    // ==========================================

    let cart = [];
    let settings = {};

    try {
        if (connection && typeof connection.getCart === "function") {
            const result = await connection.getCart();
            if (Array.isArray(result)) cart = result;
        } else if (
            connection &&
            typeof connection.getLocalCart === "function"
        ) {
            const result = await connection.getLocalCart();
            if (Array.isArray(result)) cart = result;
        }
    } catch (error) {
        console.warn("Could not load connection cart:", error);
    }

    if (!cart.length) {
        const browserCart = readStorage("brewCart", []);
        if (Array.isArray(browserCart)) cart = browserCart;
    }

    try {
        if (connection && typeof connection.getLocalSettings === "function") {
            settings = await connection.getLocalSettings() || {};
        } else if (
            connection &&
            typeof connection.getSettings === "function"
        ) {
            settings = await connection.getSettings() || {};
        }
    } catch (error) {
        console.warn("Could not load settings:", error);
    }

    if (!settings || !Object.keys(settings).length) {
        settings = readStorage("cafeSettingsDraft", {});
    }

    settings = settings && typeof settings === "object" ? settings : {};
    cart = Array.isArray(cart) ? cart : [];

    // ==========================================
    // 4. BUSINESS INFORMATION
    // ==========================================

    const businessId =
        settings.businessId ||
        customerConfig.businessId ||
        deploymentConfig.businessId ||
        "";

    const businessName =
        settings.businessName ||
        deploymentConfig.businessName ||
        "";

    if (businessNameElement && businessName) {
        businessNameElement.textContent = businessName;
    }

    if (!cart.length) {
        alert("Your cart is empty.");
        window.location.href = "menu.html";
        return;
    }

    // ==========================================
    // 5. CHECKOUT STATE
    // ==========================================

    let selectedMethod = "";
    let selectedTable = "";

    const money = value =>
        "₦" + Number(value || 0).toLocaleString("en-NG");

    function getProductName(item) {
        return item.name || item.drink || "Product";
    }

    function getQuantity(item) {
        return Number(item.quantity) || 1;
    }

    function getSubtotal() {
        return cart.reduce((sum, item) => {
            return sum +
                (Number(item.price) || 0) * getQuantity(item);
        }, 0);
    }

    function getDeliveryFee() {
        if (selectedMethod !== "Delivery") return 0;

        return Math.max(0, Number(settings.deliveryFee) || 0);
    }

    // ==========================================
    // 6. SAFE HTML
    // ==========================================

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
    // 7. DISPLAY CART
    // ==========================================

    function renderCart() {
        if (!checkoutItems) return;

        checkoutItems.innerHTML = "";

        cart.forEach(item => {
            const itemElement = document.createElement("div");
            itemElement.className = "checkout-item";

            const name = getProductName(item);
            const quantity = getQuantity(item);

            const options = Array.isArray(item.options)
                ? item.options
                : [];

            const customisations = Array.isArray(item.customisations)
                ? item.customisations
                : [];

            const optionText = [
                ...options.map(option => {
                    if (typeof option === "string") return option;
                    return option.name || "";
                }),
                ...customisations.map(option =>
                    `${option.group || ""}: ${option.name || ""}`
                )
            ].filter(Boolean).join(", ");

            itemElement.innerHTML = `
                <div class="checkout-item-info">
                    <h4>${escapeHTML(name)}</h4>
                    <p>Quantity: ${quantity}</p>
                    ${
                        optionText
                            ? `<small>${escapeHTML(optionText)}</small>`
                            : ""
                    }
                </div>

                <strong>
                    ${money(Number(item.price) * quantity)}
                </strong>
            `;

            checkoutItems.appendChild(itemElement);
        });
    }

    // ==========================================
    // 8. UPDATE TOTALS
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
    // 9. CUSTOMER DETAILS
    // ==========================================

    function updateCustomerDetails() {
        if (!customerDetails) return;

        customerDetails.hidden = !selectedMethod;

        if (dineInSection) dineInSection.hidden = true;
        if (takeawaySection) takeawaySection.hidden = true;
        if (deliverySection) deliverySection.hidden = true;

        if (selectedMethod === "Dine In" && dineInSection) {
            dineInSection.hidden = false;
        }

        if (selectedMethod === "Takeaway" && takeawaySection) {
            takeawaySection.hidden = false;
        }

        if (selectedMethod === "Delivery" && deliverySection) {
            deliverySection.hidden = false;
        }
    }

    // ==========================================
    // 10. ORDER METHOD BUTTONS
    // ==========================================

    methodButtons.forEach(button => {
        button.addEventListener("click", () => {
            methodButtons.forEach(item =>
                item.classList.remove("active")
            );

            button.classList.add("active");

            selectedMethod =
                button.dataset.method ||
                button.textContent.trim();

            selectedTable = "";

            document.querySelectorAll(".table-options button")
                .forEach(tableButton =>
                    tableButton.classList.remove("active")
                );

            updateCustomerDetails();
            updateTotals();
        });
    });

    // ==========================================
    // 11. TABLE SELECTION
    // ==========================================

    const tableButtons = document.querySelectorAll(
        ".table-options button"
    );

    tableButtons.forEach(button => {
        button.addEventListener("click", () => {
            tableButtons.forEach(item =>
                item.classList.remove("active")
            );

            button.classList.add("active");

            selectedTable =
                button.dataset.table ||
                button.textContent.trim();
        });
    });

    // ==========================================
    // 12. FIELD HELPER
    // ==========================================

    function getFieldValue(id) {
        const field = document.getElementById(id);
        return field ? field.value.trim() : "";
    }

    // ==========================================
    // 13. VALIDATE CHECKOUT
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

        if (selectedMethod === "Dine In") {
            if (
                !getFieldValue("dineInName") ||
                !getFieldValue("dineInPhone")
            ) {
                alert("Please enter your name and phone number.");
                return false;
            }

            if (!selectedTable) {
                alert("Please select your table.");
                return false;
            }
        }

        if (selectedMethod === "Takeaway") {
            if (
                !getFieldValue("takeawayName") ||
                !getFieldValue("takeawayPhone")
            ) {
                alert("Please enter your name and phone number.");
                return false;
            }

            if (!getFieldValue("pickupTime")) {
                alert("Please select your pickup time.");
                return false;
            }
        }

        if (selectedMethod === "Delivery") {
            if (
                !getFieldValue("deliveryName") ||
                !getFieldValue("deliveryPhone")
            ) {
                alert("Please enter your name and phone number.");
                return false;
            }

            if (!getFieldValue("customerAddress")) {
                alert("Please enter your delivery address.");
                return false;
            }
        }

        for (const item of cart) {
            if (
                !Number.isInteger(getQuantity(item)) ||
                getQuantity(item) < 1 ||
                getQuantity(item) > 99
            ) {
                alert("One of your product quantities is invalid.");
                return false;
            }

            if (
                !Number.isFinite(Number(item.price)) ||
                Number(item.price) <= 0
            ) {
                alert("One of your product prices is invalid.");
                return false;
            }
        }

        return true;
    }

    // ==========================================
    // 14. BUILD ORDER
    // ==========================================

    function buildOrder() {
        const items = cart.map(item => ({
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
                    group: option.group || "",
                    name: option.name || "",
                    price: Number(option.price) || 0
                }))
                : [],

            quantity: getQuantity(item),
            price: Number(item.price),
            total: Number(item.price) * getQuantity(item)
        }));

        let customerName = "";
        let customerPhone = "";

        if (selectedMethod === "Dine In") {
            customerName = getFieldValue("dineInName");
            customerPhone = getFieldValue("dineInPhone");
        }

        if (selectedMethod === "Takeaway") {
            customerName = getFieldValue("takeawayName");
            customerPhone = getFieldValue("takeawayPhone");
        }

        if (selectedMethod === "Delivery") {
            customerName = getFieldValue("deliveryName");
            customerPhone = getFieldValue("deliveryPhone");
        }

        const subtotal = getSubtotal();
        const deliveryFee = getDeliveryFee();

        return {
            orderNumber: "ORD" + Date.now(),

            businessId: businessId || null,

            method: selectedMethod,

            customerName,
            customerPhone,

            customerAddress:
                selectedMethod === "Delivery"
                    ? getFieldValue("customerAddress")
                    : "",

            deliveryDirections:
                selectedMethod === "Delivery"
                    ? getFieldValue("deliveryDirections")
                    : "",

            pickupTime:
                selectedMethod === "Takeaway"
                    ? getFieldValue("pickupTime")
                    : "",

            table:
                selectedMethod === "Dine In"
                    ? selectedTable
                    : "",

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
    // 15. CLEAR CART
    // ==========================================

    async function clearCustomerCart() {
        localStorage.removeItem("brewCart");

        if (connection) {
            if (typeof connection.clearCart === "function") {
                await connection.clearCart();
            } else if (
                typeof connection.clearLocalCart === "function"
            ) {
                await connection.clearLocalCart();
            } else if (
                typeof connection.saveLocalCart === "function"
            ) {
                await connection.saveLocalCart([]);
            }
        }
    }

    // ==========================================
    // 16. SAVE LOCAL ORDER
    // ==========================================

    async function saveLocalOrder(order) {
        if (
            connection &&
            typeof connection.saveOrder === "function"
        ) {
            await connection.saveOrder(order);
        } else {
            const savedOrders = readStorage("cafeOrders", []);
            const orders = Array.isArray(savedOrders)
                ? savedOrders
                : [];

            orders.push(order);

            if (!writeStorage("cafeOrders", orders)) {
                throw new Error("Your order could not be saved.");
            }
        }

        if (
            connection &&
            typeof connection.saveCurrentOrder === "function"
        ) {
            await connection.saveCurrentOrder(order);
        }

        if (!writeStorage("cafeCurrentOrder", order)) {
            throw new Error("Your order confirmation could not be saved.");
        }

        await clearCustomerCart();

        window.location.href = "order-confirmation.html";
    }

    // ==========================================
    // 17. SUBMIT PUBLIC ORDER
    // ==========================================

    async function submitPublicOrder(order) {
        if (!businessId) {
            throw new Error(
                "This café's Business ID is missing. Please contact the café."
            );
        }

        // Public orders must use real saved catalogue IDs.
        const invalidProduct = order.items.find(item =>
            !item.productId
        );

        if (invalidProduct) {
            throw new Error(
                `${invalidProduct.name} is not linked to a saved catalogue product. Please contact the café.`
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

        let result;

        try {
            result = await response.json();
        } catch {
            throw new Error(
                "The server returned an invalid response. Please try again."
            );
        }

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

        // Store order access token.
        localStorage.setItem(
            `cafeOrderAccess_${result.order.id}`,
            result.orderAccessToken
        );

        const savedOrder = {
            ...order,

            id: result.order.id,

            orderNumber:
                result.order.orderNumber || order.orderNumber,

            status:
                result.order.status || order.status,

            subtotal:
                result.order.subtotal ?? order.subtotal,

            deliveryFee:
                result.order.deliveryFee ?? order.deliveryFee,

            total:
                result.order.total ?? order.total,

            items:
                result.order.items || order.items
        };

        if (!writeStorage("cafeCurrentOrder", savedOrder)) {
            throw new Error(
                "Your order was submitted, but its confirmation details could not be saved. Please contact the café before submitting again."
            );
        }

        await clearCustomerCart();

        window.location.href = "order-confirmation.html";
    }

    // ==========================================
    // 18. PLACE ORDER
    // ==========================================

    async function placeOrder() {
        if (!validateCheckout()) return;

        const originalText = placeOrderButton
            ? placeOrderButton.textContent
            : "Place Order →";

        try {
            if (placeOrderButton) {
                placeOrderButton.disabled = true;
                placeOrderButton.textContent = "Submitting order...";
            }

            const order = buildOrder();

            const mode = connection &&
                typeof connection.getMode === "function"
                    ? await connection.getMode()
                    : "local";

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
    // 19. PLACE ORDER BUTTON
    // ==========================================

    if (placeOrderButton) {
        placeOrderButton.addEventListener("click", placeOrder);
    }

    // ==========================================
    // 20. INITIAL DISPLAY
    // ==========================================

    updateCustomerDetails();
    renderCart();
    updateTotals();

});
