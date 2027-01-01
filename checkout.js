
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
    // 2. LOAD CART AND SETTINGS
    // ==========================================

    let cart = [];
    let settings = {};

    try {

        if (
            connection &&
            typeof connection.getLocalCart === "function"
        ) {
            cart = await connection.getLocalCart();
        }

    } catch (error) {

        console.warn("Connection cart could not load:", error);

    }

    // Use shared browser cart as a fallback.

    if (!Array.isArray(cart) || !cart.length) {

        try {

            cart = JSON.parse(
                localStorage.getItem("brewCart") || "[]"
            );

        } catch {

            cart = [];

        }

    }

    try {

        if (
            connection &&
            typeof connection.getLocalSettings === "function"
        ) {
            settings = await connection.getLocalSettings() || {};
        }

    } catch (error) {

        console.warn("Connection settings could not load:", error);

    }

    // Browser fallback for local preview.

    if (!settings || !Object.keys(settings).length) {

        try {

            settings = JSON.parse(
                localStorage.getItem("cafeSettingsDraft") || "{}"
            );

        } catch {

            settings = {};

        }

    }

    cart = Array.isArray(cart) ? cart : [];

    settings =
        settings && typeof settings === "object"
            ? settings
            : {};

    if (businessNameElement && settings.businessName) {

        businessNameElement.textContent =
            settings.businessName;

    }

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

    const money = value => {

        return "₦" + Number(value || 0).toLocaleString("en-NG");

    };

    function getProductName(item) {

        return item.name || item.drink || "Product";

    }

    function getSubtotal() {

        return cart.reduce((sum, item) => {

            const quantity = Number(item.quantity) || 1;

            const price = Number(item.price) || 0;

            return sum + (price * quantity);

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
    // 4. SAFE HTML TEXT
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
    // 5. DISPLAY CART ITEMS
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

                ...options,

                ...customisations.map(option => {

                    return `${option.group}: ${option.name}`;

                })

            ].join(", ");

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
    // 6. UPDATE TOTALS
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
    // 7. SHOW CORRECT CUSTOMER SECTION
    // ==========================================

    function updateCustomerDetails() {

        if (!customerDetails) return;

        // Hide every section first.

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

        // Show only the selected section.

        if (selectedMethod === "Dine In") {

            if (dineInSection) {
                dineInSection.hidden = false;
            }

        }

        if (selectedMethod === "Takeaway") {

            if (takeawaySection) {
                takeawaySection.hidden = false;
            }

        }

        if (selectedMethod === "Delivery") {

            if (deliverySection) {
                deliverySection.hidden = false;
            }

        }

    }

    // ==========================================
    // 8. ORDER METHOD BUTTONS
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

            // Clear old table selection when changing method.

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
    // 9. TABLE SELECTION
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
    // 10. FIELD HELPERS
    // ==========================================

    function getFieldValue(id) {

        const field = document.getElementById(id);

        return field
            ? field.value.trim()
            : "";

    }

    // ==========================================
    // 11. VALIDATE CHECKOUT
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
    // 12. CREATE ORDER
    // ==========================================

    function buildOrder() {

        const items = cart.map(item => {

            const quantity =
                Number(item.quantity) || 1;

            const price =
                Number(item.price) || 0;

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

                customisations:
                    Array.isArray(item.customisations)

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
    // 13. CLEAR CUSTOMER CART
    // ==========================================

    async function clearCustomerCart() {

        // Clear the shared browser cart.

        localStorage.removeItem("brewCart");

        // Keep CafeConnection in sync when available.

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
    // 14. SAVE LOCAL ORDER
    // ==========================================

    async function saveLocalOrder(order) {

        /*
          The current CafeConnection does not provide
          saveLocalOrder(). Therefore, save the order
          directly in browser storage for Local Mode.
        */

        let savedOrders = [];

        try {

            savedOrders = JSON.parse(
                localStorage.getItem("cafeOrders") || "[]"
            );

            if (!Array.isArray(savedOrders)) {
                savedOrders = [];
            }

        } catch {

            savedOrders = [];

        }

        savedOrders.push(order);

        localStorage.setItem(
            "cafeOrders",
            JSON.stringify(savedOrders)
        );

        localStorage.setItem(
            "cafeCurrentOrder",
            JSON.stringify(order)
        );

        await clearCustomerCart();

        window.location.href = "order-confirmation.html";

    }

    // ==========================================
    // 15. SUBMIT PUBLIC ORDER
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

        // Store the access token for later payment actions.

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

        localStorage.setItem(
            "cafeCurrentOrder",
            JSON.stringify(savedOrder)
        );

        await clearCustomerCart();

        window.location.href = "order-confirmation.html";

    }

    // ==========================================
    // 16. PLACE ORDER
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
    // 17. PLACE ORDER BUTTON
    // ==========================================

    if (placeOrderButton) {

        placeOrderButton.addEventListener(
            "click",
            placeOrder
        );

    }

    // ==========================================
    // 18. INITIAL DISPLAY
    // ==========================================

    updateCustomerDetails();

    renderCart();

    updateTotals();

});
