
document.addEventListener("DOMContentLoaded", () => {

    // ==========================================
    // 1. INITIAL SETUP
    // ==========================================

    const connection = window.CafeConnection;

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


    if (
        !connection ||
        !customerDetails ||
        !checkoutItems ||
        !placeOrderButton
    ) {
        console.error("Checkout could not initialize.");
        return;
    }


    // ==========================================
    // 2. GET SAVED CART
    // ==========================================

    function getCart() {

        if (typeof connection.getLocalCart === "function") {
            return connection.getLocalCart();
        }

        try {
            return JSON.parse(
                localStorage.getItem("brewCart")
            ) || [];
        } catch (error) {
            return [];
        }

    }

    const cart = getCart();

    let selectedMethod = "Dine In";
    let selectedTable = "";
    let isSubmitting = false;


    // ==========================================
    // 3. GET BUSINESS SETTINGS
    // ==========================================

    function getSettings() {

        if (typeof connection.getLocalSettings === "function") {
            return connection.getLocalSettings() || {};
        }

        try {
            return JSON.parse(
                localStorage.getItem("cafeSettingsDraft")
            ) || {};
        } catch (error) {
            return {};
        }

    }


    function getDeliveryFee() {

        const fee = Number(getSettings().deliveryFee);

        if (!Number.isFinite(fee) || fee < 0) {
            return 0;
        }

        return fee;

    }


    // ==========================================
    // 4. PRICE FORMAT
    // ==========================================

    function formatPrice(amount) {

        return new Intl.NumberFormat("en-NG", {
            style: "currency",
            currency: "NGN",
            maximumFractionDigits: 2
        }).format(Number(amount) || 0);

    }


    // ==========================================
    // 5. SAFE HTML TEXT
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
    // 6. GET PRODUCT INFORMATION
    // ==========================================

    function getProductName(item) {

        return item.name || item.drink || "Product";

    }


    function getProductOptions(item) {

        const options = [];

        if (Array.isArray(item.options)) {

            item.options.forEach(option => {

                if (typeof option === "string" && option.trim()) {
                    options.push(option);
                }

                else if (option && option.name) {
                    options.push(option.name);
                }

            });

        }

        if (Array.isArray(item.customisations)) {

            item.customisations.forEach(customisation => {

                if (!customisation || !customisation.name) {
                    return;
                }

                const group = customisation.group || "";

                const text = group
                    ? `${group}: ${customisation.name}`
                    : customisation.name;

                options.push(text);

            });

        }

        if (item.selectedSize) {
            options.push(`Size: ${item.selectedSize}`);
        }

        return [...new Set(options)].join(", ");

    }


    // ==========================================
    // 7. CALCULATE SUBTOTAL
    // ==========================================

    function calculateSubtotal() {

        return cart.reduce((total, item) => {

            const price = Number(item.price) || 0;

            const quantity = Math.max(
                1,
                Number(item.quantity) || 1
            );

            return total + (price * quantity);

        }, 0);

    }


    // ==========================================
    // 8. CALCULATE TOTALS
    // ==========================================

    function updateTotals() {

        const subtotal = calculateSubtotal();

        const deliveryFee = selectedMethod === "Delivery"
            ? getDeliveryFee()
            : 0;

        const total = subtotal + deliveryFee;

        if (subtotalElement) {
            subtotalElement.textContent = formatPrice(subtotal);
        }

        if (deliveryElement) {
            deliveryElement.textContent = formatPrice(deliveryFee);
        }

        if (totalElement) {
            totalElement.textContent = formatPrice(total);
        }

    }


    // ==========================================
    // 9. DISPLAY CART ITEMS
    // ==========================================

    function displayCheckoutItems() {

        if (!Array.isArray(cart) || cart.length === 0) {

            checkoutItems.innerHTML = `
                <p class="empty-checkout">
                    Your cart is empty.
                </p>
            `;

            placeOrderButton.disabled = true;

            updateTotals();

            return;

        }

        placeOrderButton.disabled = false;

        checkoutItems.innerHTML = cart.map(item => {

            const quantity = Math.max(
                1,
                Number(item.quantity) || 1
            );

            const price = Number(item.price) || 0;

            const image = item.image || "";

            const productName = getProductName(item);

            const options = getProductOptions(item);

            return `
                <div class="checkout-item">

                    ${
                        image
                        ? `
                            <img
                                src="${escapeHTML(image)}"
                                alt="${escapeHTML(productName)}"
                                class="checkout-item-image"
                            >
                        `
                        : ""
                    }

                    <div class="checkout-item-info">

                        <h4>${escapeHTML(productName)}</h4>

                        <p>Quantity: ${quantity}</p>

                        ${
                            options
                            ? `<p>${escapeHTML(options)}</p>`
                            : ""
                        }

                        <strong>
                            ${formatPrice(price * quantity)}
                        </strong>

                    </div>

                </div>
            `;

        }).join("");

        updateTotals();

    }


    // ==========================================
    // 10. CUSTOMER DETAILS
    // ==========================================

    function displayCustomerDetails() {

        selectedTable = "";

        if (selectedMethod === "Dine In") {

            customerDetails.innerHTML = `

                <h3>Select your table</h3>

                <div class="table-options">

                    ${[1, 2, 3, 4, 5, 6].map(number => `

                        <button
                            type="button"
                            class="table-btn"
                            data-table="${number}"
                        >
                            Table ${number}
                        </button>

                    `).join("")}

                </div>

                <div class="notes-section">

                    <h3>Additional notes</h3>

                    <textarea
                        id="orderNotes"
                        placeholder="Any special request?"
                    ></textarea>

                </div>

            `;

        }

        else if (selectedMethod === "Takeaway") {

            customerDetails.innerHTML = `

                <h3>Your pickup details</h3>

                <div class="form-group">

                    <label for="customerName">
                        Your Name
                    </label>

                    <input
                        type="text"
                        id="customerName"
                        placeholder="Enter your name"
                    >

                </div>

                <div class="form-group">

                    <label for="customerPhone">
                        Phone Number
                    </label>

                    <input
                        type="tel"
                        id="customerPhone"
                        placeholder="Enter your phone number"
                    >

                </div>

                <div class="form-group">

                    <label for="pickupTime">
                        Preferred Pickup Time
                    </label>

                    <input
                        type="time"
                        id="pickupTime"
                    >

                </div>

                <div class="notes-section">

                    <h3>Additional notes</h3>

                    <textarea
                        id="orderNotes"
                        placeholder="Any special request?"
                    ></textarea>

                </div>

            `;

        }

        else if (selectedMethod === "Delivery") {

            customerDetails.innerHTML = `

                <h3>Your delivery details</h3>

                <div class="form-group">

                    <label for="customerName">
                        Your Name
                    </label>

                    <input
                        type="text"
                        id="customerName"
                        placeholder="Enter your name"
                    >

                </div>

                <div class="form-group">

                    <label for="customerPhone">
                        Phone Number
                    </label>

                    <input
                        type="tel"
                        id="customerPhone"
                        placeholder="Enter your phone number"
                    >

                </div>

                <div class="form-group">

                    <label for="customerAddress">
                        Delivery Address
                    </label>

                    <textarea
                        id="customerAddress"
                        placeholder="Enter your full delivery address"
                    ></textarea>

                </div>

                <div class="form-group">

                    <label for="deliveryDirections">
                        Additional Directions
                    </label>

                    <textarea
                        id="deliveryDirections"
                        placeholder="Nearby landmarks or directions"
                    ></textarea>

                </div>

                <div class="notes-section">

                    <h3>Additional notes</h3>

                    <textarea
                        id="orderNotes"
                        placeholder="Any special request?"
                    ></textarea>

                </div>

            `;

        }

        updateTotals();

    }


    // ==========================================
    // 11. SELECT ORDER METHOD
    // ==========================================

    methodButtons.forEach(button => {

        button.addEventListener("click", () => {

            selectedMethod = button.textContent.trim();

            methodButtons.forEach(item => {
                item.classList.remove("active");
            });

            button.classList.add("active");

            displayCustomerDetails();

        });

    });


    // ==========================================
    // 12. SELECT TABLE
    // ==========================================

    customerDetails.addEventListener("click", event => {

        const tableButton = event.target.closest(".table-btn");

        if (!tableButton) return;

        selectedTable = tableButton.dataset.table;

        customerDetails.querySelectorAll(".table-btn")
            .forEach(button => {
                button.classList.remove("active");
            });

        tableButton.classList.add("active");

    });


    // ==========================================
    // 13. GET CUSTOMER INFORMATION
    // ==========================================

    function getFieldValue(id) {

        const field = document.getElementById(id);

        return field ? field.value.trim() : "";

    }


    // ==========================================
    // 14. VALIDATE ORDER
    // ==========================================

    function validateOrder() {

        if (!cart.length) {

            alert("Your cart is empty.");

            return false;

        }

        if (!["Dine In", "Takeaway", "Delivery"].includes(selectedMethod)) {

            alert("Please select an order method.");

            return false;

        }

        if (selectedMethod === "Dine In" && !selectedTable) {

            alert("Please select your table.");

            return false;

        }

        if (
            selectedMethod === "Takeaway" ||
            selectedMethod === "Delivery"
        ) {

            if (!getFieldValue("customerName")) {

                alert("Please enter your name.");

                return false;

            }

            if (!getFieldValue("customerPhone")) {

                alert("Please enter your phone number.");

                return false;

            }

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
    // 15. CREATE PRODUCT SNAPSHOTS
    // ==========================================

    function createOrderItems() {

        return cart.map(item => {

            const quantity = Math.max(
                1,
                Number(item.quantity) || 1
            );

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
                    ? item.customisations.map(option => ({ ...option }))
                    : [],

                quantity: quantity,

                price: price,

                total: price * quantity

            };

        });

    }


    // ==========================================
    // 16. PLACE ORDER
    // ==========================================

    async function placeOrder() {

        if (isSubmitting) return;

        if (!validateOrder()) return;

        if (connection.getMode() !== "local") {

            alert(
                "Online order processing is not ready yet. Please keep the template in local preview mode."
            );

            return;

        }

        const subtotal = calculateSubtotal();

        const deliveryFee = selectedMethod === "Delivery"
            ? getDeliveryFee()
            : 0;

        const total = subtotal + deliveryFee;

        const orderNumber = "ORD" + Date.now();

        const order = {

            orderNumber: orderNumber,

            method: selectedMethod,

            customerName: getFieldValue("customerName"),

            customerPhone: getFieldValue("customerPhone"),

            customerAddress: getFieldValue("customerAddress"),

            deliveryDirections: getFieldValue("deliveryDirections"),

            pickupTime: getFieldValue("pickupTime"),

            table: selectedTable,

            notes: getFieldValue("orderNotes"),

            items: createOrderItems(),

            subtotal: subtotal,

            deliveryFee: deliveryFee,

            deliveryFeeSet: deliveryFee > 0,

            total: total,

            orderDate: new Date().toISOString(),

            status: "Pending"

        };


        try {

            isSubmitting = true;

            placeOrderButton.disabled = true;

            placeOrderButton.textContent = "Placing Order...";


            // Save order in local order history.

            await connection.saveLocalOrder(order);


            // Save the current order for the confirmation page.

            if (typeof connection.saveCurrentOrder === "function") {

                await connection.saveCurrentOrder(order);

            } else {

                localStorage.setItem(
                    "brewCurrentOrder",
                    JSON.stringify(order)
                );

            }


            // Clear the cart after successful saving.

            if (typeof connection.clearLocalCart === "function") {

                await connection.clearLocalCart();

            } else {

                localStorage.removeItem("brewCart");

            }


            // Open confirmation page.

            window.location.href = "order-confirmation.html";

        }

        catch (error) {

            console.error("Order saving error:", error);

            alert(
                "Your order could not be saved. Please try again."
            );

            isSubmitting = false;

            placeOrderButton.disabled = false;

            placeOrderButton.textContent = "Place Order →";

        }

    }


    // ==========================================
    // 17. PLACE ORDER BUTTON
    // ==========================================

    placeOrderButton.addEventListener(
        "click",
        placeOrder
    );


    // ==========================================
    // 18. INITIALIZE CHECKOUT
    // ==========================================

    if (methodButtons.length) {

        methodButtons.forEach(button => {
            button.classList.remove("active");
        });

        const dineInButton = Array.from(methodButtons).find(
            button => button.textContent.trim() === "Dine In"
        );

        const firstButton = dineInButton || methodButtons[0];

        firstButton.classList.add("active");

        selectedMethod = firstButton.textContent.trim();

    }

    displayCheckoutItems();

    displayCustomerDetails();

});
