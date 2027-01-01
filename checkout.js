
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

    const methodButtons = document.querySelectorAll(
        ".method-options button"
    );

    const customerDetails =
        document.getElementById("customerDetails");

    const dineInSection =
        document.getElementById("dineInSection");

    const takeawaySection =
        document.getElementById("takeawaySection");

    const deliverySection =
        document.getElementById("deliverySection");

    const checkoutItems =
        document.getElementById("checkoutItems");

    const subtotalElement =
        document.getElementById("checkoutSubtotal");

    const deliveryElement =
        document.getElementById("checkoutDelivery");

    const totalElement =
        document.getElementById("checkoutTotal");

    const placeOrderButton =
        document.getElementById("placeOrderBtn");

    const businessNameElement =
        document.getElementById("siteBusinessName");

    // ==========================================
    // 2. SAFE STORAGE HELPERS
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

            localStorage.setItem(
                key,
                JSON.stringify(value)
            );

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

        if (
            connection &&
            typeof connection.getLocalCart === "function"
        ) {

            const connectionCart =
                await connection.getLocalCart();

            if (
                Array.isArray(connectionCart) &&
                connectionCart.length
            ) {

                cart = connectionCart;

            }

        }

    } catch (error) {

        console.warn("Connection cart could not load:", error);

    }

    // Browser cart fallback.

    if (!cart.length) {

        const browserCart =
            readStorage("brewCart", []);

        if (Array.isArray(browserCart)) {

            cart = browserCart;

        }

    }

    // Load saved settings.

    try {

        if (
            connection &&
            typeof connection.getLocalSettings === "function"
        ) {

            settings =
                await connection.getLocalSettings() || {};

        }

    } catch (error) {

        console.warn("Connection settings could not load:", error);

    }

    // Local preview fallback.

    if (
        !settings ||
        !Object.keys(settings).length
    ) {

        settings =
            readStorage("cafeSettingsDraft", {});

    }

    settings =
        settings && typeof settings === "object"
            ? settings
            : {};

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

    const money = value => {

        return "₦" + Number(value || 0).toLocaleString("en-NG");

    };

    function getProductName(item) {

        return item.name || item.drink || "Product";

    }

    function getSubtotal() {

        return cart.reduce((sum, item) => {

            const quantity =
                Number(item.quantity) || 1;

            const price =
                Number(item.price) || 0;

            return sum + price * quantity;

        }, 0);

    }

    function getDeliveryFee() {

        if (selectedMethod !== "Delivery") {

            return 0;

        }

        return Math.max(
            0,
            Number(settings.deliveryFee) || 0
        );

    }

    // ==========================================
    // 6. SAFE HTML TEXT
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
    // 7. DISPLAY CART ITEMS
    // ==========================================

    function renderCart() {

        if (!checkoutItems) return;

        checkoutItems.innerHTML = "";

        cart.forEach(item => {

            const itemElement =
                document.createElement("div");

            itemElement.className = "checkout-item";

            const name = getProductName(item);

            const quantity =
                Number(item.quantity) || 1;

            const options =
                Array.isArray(item.options)
                    ? item.options
                    : [];

            const customisations =
                Array.isArray(item.customisations)
                    ? item.customisations
                    : [];

            const optionText = [

                ...options.map(option => {

                    if (typeof option === "string") {
                        return option;
                    }

                    return option.name || "";

                }),

                ...customisations.map(option => {

                    return `${option.group || ""}: ${option.name || ""}`;

                })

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

            subtotalElement.textContent =
                money(subtotal);

        }

        if (deliveryElement) {

            deliveryElement.textContent =
                money(deliveryFee);

        }

        if (totalElement) {

            totalElement.textContent =
                money(total);

        }

    }

    // ==========================================
    // 9. SHOW CORRECT CUSTOMER SECTION
    // ==========================================

    function updateCustomerDetails() {

        if (!customerDetails) return;

        customerDetails.hidden = !selectedMethod;

        if (dineInSection) {
            dineInSection.hidden = true;
        }

        if (takeawaySection) {
            takeawaySection.hidden = true;
        }

        if (deliverySection) {
            deliverySection.hidden = true;
        }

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

            methodButtons.forEach(item => {

                item.classList.remove("active");

            });

            button.classList.add("active");

            selectedMethod =
                button.dataset.method ||
                button.textContent.trim();

            selectedTable = "";

            document.querySelectorAll(
                ".table-options button"
            ).forEach(tableButton => {

                tableButton.classList.remove("active");

            });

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

            tableButtons.forEach(item => {

                item.classList.remove("active");

            });

            button.classList.add("active");

            selectedTable =
                button.dataset.table ||
                button.textContent.trim();

        });

    });

    // ==========================================
    // 12. FIELD HELPERS
    // ==========================================

    function getFieldValue(id) {

        const field = document.getElementById(id);

        return field
            ? field.value.trim()
            : "";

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

        if (
            selectedMethod === "Dine In" &&
            !selectedTable
        ) {

            alert("Please select your table.");

            return false;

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

        return true;

    }

    // ==========================================
    // 14. CREATE ORDER
    // ==========================================

    function buildOrder() {

        const items = cart.map(item => {

            const quantity =
                Number(item.quantity) || 1;

            const price =
                Number(item.price) || 0;

            return {

                productId:
                    item.productId ||
                    item.id ||
                    null,

                name: getProductName(item),

                drink: getProductName(item),

                image: item.image || "",

                pricingType: item.pricingType || "fixed",

                selectedSize: item.selectedSize || null,

                options: Array.isArray(item.options)
                    ? [...item.options]
                    : [],

                customisations:
                    Array.isArray(item.customisations)

                        ? item.customisations.map(option => ({

                            group: option.group || "",

                            name: option.name || "",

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

        let customerName = "";

        let customerPhone = "";

        if (selectedMethod === "Takeaway") {

            customerName = getFieldValue("takeawayName");

            customerPhone = getFieldValue("takeawayPhone");

        }

        if (selectedMethod === "Delivery") {

            customerName = getFieldValue("deliveryName");

            customerPhone = getFieldValue("deliveryPhone");

        }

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
    // 15. CLEAR CUSTOMER CART
    // ==========================================

    async function clearCustomerCart() {

        localStorage.removeItem("brewCart");

        if (
            connection &&
            typeof connection.clearLocalCart === "function"
        ) {

            await connection.clearLocalCart();

        } else if (
            connection &&
            typeof connection.saveLocalCart === "function"
        ) {

            await connection.saveLocalCart([]);

        }

    }

    // ==========================================
    // 16. SAVE LOCAL ORDER
    // ==========================================

    async function saveLocalOrder(order) {

        const savedOrders =
            readStorage("cafeOrders", []);

        const orders =
            Array.isArray(savedOrders)
                ? savedOrders
                : [];

        orders.push(order);

        if (!writeStorage("cafeOrders", orders)) {

            throw new Error(
                "Your order could not be saved. Please try again."
            );

        }

        if (!writeStorage("cafeCurrentOrder", order)) {

            throw new Error(
                "Your order details could not be saved. Please try again."
            );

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
                result.error ||
                "Your order could not be submitted."
            );

        }

        if (
            !result.order?.id ||
            !result.orderAccessToken
        ) {

            throw new Error(
                "The gateway did not return the required order security details."
            );

        }

        // Keep the access token for payment actions.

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

        const originalText =
            placeOrderButton.textContent;

        try {

            placeOrderButton.disabled = true;

            placeOrderButton.textContent =
                "Submitting order...";

            const order = buildOrder();

            const mode =
                connection &&
                typeof connection.getMode === "function"

                    ? connection.getMode()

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

            placeOrderButton.disabled = false;

            placeOrderButton.textContent = originalText;

        }

    }

    // ==========================================
    // 19. PLACE ORDER BUTTON
    // ==========================================

    if (placeOrderButton) {

        placeOrderButton.addEventListener(
            "click",
            placeOrder
        );

    }

    // ==========================================
    // 20. INITIAL DISPLAY
    // ==========================================

    updateCustomerDetails();

    renderCart();

    updateTotals();

});
