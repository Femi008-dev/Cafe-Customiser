
document.addEventListener("DOMContentLoaded", () => {

    // ======================================
    // 1. INITIAL SETUP
    // ======================================

    const connection = window.CafeConnection;

    const ordersContainer = document.getElementById("ordersContainer");
    const emptyOrders = document.getElementById("emptyOrders");
    const filterButtons = document.querySelectorAll(".filter-btn");

    if (!ordersContainer || !emptyOrders) {
        console.error("Order history elements could not be found.");
        return;
    }

    if (!connection) {
        console.error("CafeConnection has not loaded.");
        return;
    }


    // ======================================
    // 2. GET BUSINESS SETTINGS
    // ======================================

    const settings = connection.getLocalSettings();

    const businessName = settings.businessName || "My Business";
    
    const siteBusinessName = document.getElementById("siteBusinessName");

if (siteBusinessName) {
    siteBusinessName.textContent = businessName;
}

    document.title = `My Orders | ${businessName}`;


    // ======================================
    // 3. GET SAVED ORDERS
    // ======================================

    function getOrders() {

        if (connection.isPublicMode()) {
            return null;
        }

        return connection.getLocalOrders() || [];

    }

    let orders = getOrders();


    // ======================================
    // 4. INCLUDE CURRENT ORDER
    // ======================================

    function includeCurrentOrder() {

        if (!orders) return;

        const currentOrder = connection.getCurrentOrder();

        if (!currentOrder) return;

        const alreadyExists = orders.some(order =>
            order.orderNumber === currentOrder.orderNumber
        );

        if (!alreadyExists) {
            orders.push(currentOrder);
        }

    }

    includeCurrentOrder();


    // ======================================
    // 5. FORMAT PRICES
    // ======================================

    function formatPrice(price) {

        return new Intl.NumberFormat("en-NG", {
            style: "currency",
            currency: "NGN",
            maximumFractionDigits: 2
        }).format(Number(price) || 0);

    }


    // ======================================
    // 6. SAFE HTML TEXT
    // ======================================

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


    // ======================================
    // 7. FORMAT ORDER DATE
    // ======================================

    function getOrderDate(order) {

        let date;

        if (order.orderDate) {
            date = new Date(order.orderDate);

        } else if (order.createdAt) {
            date = new Date(order.createdAt);

        } else if (order.orderNumber) {

            const timestamp = order.orderNumber.replace(
                /^(BC|ORD)/,
                ""
            );

            date = new Date(Number(timestamp));

        } else {
            return "Date unavailable";
        }

        if (isNaN(date.getTime())) {
            return "Date unavailable";
        }

        return date.toLocaleDateString("en-NG", {
            day: "numeric",
            month: "short",
            year: "numeric"
        });

    }


    // ======================================
    // 8. GET PRODUCT NAME
    // ======================================

    function getProductName(item) {

        return item.name || item.drink || "Product";

    }


    // ======================================
    // 9. GET PRODUCT OPTIONS
    // ======================================

    function getProductOptions(item) {

        const options = Array.isArray(item.options)
            ? [...item.options].filter(Boolean)
            : [];

        const customisations = Array.isArray(item.customisations)
            ? item.customisations
            : [];

        customisations.forEach(customisation => {

            if (!customisation || !customisation.name) {
                return;
            }

            const group = customisation.group || "";

            const optionText = group
                ? `${group}: ${customisation.name}`
                : customisation.name;

            const extraPrice = Number(customisation.price || 0);

            const displayText = extraPrice > 0
                ? `${optionText} (+${formatPrice(extraPrice)})`
                : `${optionText} (Free)`;

            const optionIndex = options.indexOf(optionText);

            if (optionIndex !== -1) {

                options[optionIndex] = displayText;

            } else if (!options.includes(displayText)) {

                options.push(displayText);

            }

        });

        if (
            item.selectedSize &&
            !options.some(option =>
                String(option).toLowerCase().includes(
                    String(item.selectedSize).toLowerCase()
                )
            )
        ) {

            options.push(`Size: ${item.selectedSize}`);

        }

        return [...new Set(options)].join(" · ");

    }


    // ======================================
    // 10. ORDER STATUS
    // ======================================

    function getOrderStatus(order) {

        return String(order.status || "Pending")
            .toLowerCase()
            .trim();

    }


    function getStatusDisplay(status) {

        if (status === "completed") {
            return {
                text: "Completed",
                className: "status-completed"
            };
        }

        if (status === "cancelled" || status === "canceled") {
            return {
                text: "Cancelled",
                className: "status-cancelled"
            };
        }

        if (status === "preparing") {
            return {
                text: "Preparing",
                className: "status-active"
            };
        }

        if (status === "ready") {
            return {
                text: "Ready",
                className: "status-active"
            };
        }

        return {
            text: "Pending",
            className: "status-active"
        };

    }


    // ======================================
    // 11. CREATE ORDER ITEM
    // ======================================

    function createOrderItem(item) {

        const quantity = Math.max(
            1,
            Number(item.quantity) || 1
        );

        const price = Number(item.price) || 0;

        const itemTotal = Number.isFinite(Number(item.total))
            ? Number(item.total)
            : price * quantity;

        const productName = getProductName(item);

        const image = item.image || "";

        const options = getProductOptions(item);

        return `

            <div class="order-item">

                ${
                    image
                    ? `
                        <img
                            src="${escapeHTML(image)}"
                            alt="${escapeHTML(productName)}"
                            onerror="this.style.display='none'"
                        >
                    `
                    : ""
                }

                <div class="order-item-info">

                    <h4>${escapeHTML(productName)}</h4>

                    <p>

                        ${
                            options
                            ? `${escapeHTML(options)}<br>`
                            : ""
                        }

                        Quantity: ${quantity}

                    </p>

                </div>

                <span class="order-item-price">

                    ${formatPrice(itemTotal)}

                </span>

            </div>

        `;

    }


    // ======================================
    // 12. EMPTY STATE
    // ======================================

    function showEmptyState(heading, description) {

        ordersContainer.hidden = true;
        emptyOrders.hidden = false;

        const emptyHeading = emptyOrders.querySelector("h2");
        const emptyDescription = emptyOrders.querySelector("p");

        if (emptyHeading) {
            emptyHeading.textContent = heading;
        }

        if (emptyDescription) {
            emptyDescription.textContent = description;
        }

    }


    // ======================================
    // 13. DISPLAY ORDERS
    // ======================================

    function displayOrders(filter = "all") {

        ordersContainer.innerHTML = "";

        // Public database order history
        // will be connected during backend integration.

        if (orders === null) {

            showEmptyState(
                "Order history is being connected",
                "Your online order history will appear here once your business database is configured."
            );

            return;
        }

        const filteredOrders = orders.filter(order => {

            const status = getOrderStatus(order);

            if (filter === "active") {

                return (
                    status !== "completed" &&
                    status !== "cancelled" &&
                    status !== "canceled"
                );

            }

            if (filter === "completed") {
                return status === "completed";
            }

            return true;

        });


        if (filteredOrders.length === 0) {

            if (orders.length === 0) {

                showEmptyState(
                    "No orders yet",
                    "Your next favourite meal is just a few clicks away."
                );

            } else {

                showEmptyState(
                    "No orders found",
                    "There are no orders in this category yet."
                );

            }

            return;
        }


        ordersContainer.hidden = false;
        emptyOrders.hidden = true;


        // MOST RECENT ORDERS FIRST

        filteredOrders.slice().reverse().forEach(order => {

            const status = getOrderStatus(order);

            const statusDisplay = getStatusDisplay(status);

            const orderCard = document.createElement("div");

            orderCard.className = "order-card";


            // ORDER ITEMS

            const itemsHTML = (order.items || [])
                .map(createOrderItem)
                .join("");


            // DELIVERY FEE

            const deliveryHTML = Number(order.deliveryFee) > 0
                ? `
                    <div class="order-delivery-fee">

                        <span>Delivery Fee</span>

                        <span>
                            ${formatPrice(order.deliveryFee)}
                        </span>

                    </div>
                `
                : "";


            // ORDER TOTAL

            const orderTotal = Number(
                order.total ?? order.subtotal ?? 0
            );


            // ORDER CARD

            orderCard.innerHTML = `

                <div class="order-top">

                    <div>

                        <p class="order-number">

                            ${escapeHTML(
                                order.orderNumber || "Business Order"
                            )}

                        </p>

                        <p class="order-date">

                            ${escapeHTML(getOrderDate(order))}

                        </p>

                    </div>

                    <span class="order-status ${statusDisplay.className}">

                        ${statusDisplay.text}

                    </span>

                </div>


                <div class="order-items">

                    ${itemsHTML}

                </div>


                ${deliveryHTML}


                <div class="order-bottom">

                    <span class="order-method">

                        <i class="fa-solid fa-receipt"></i>

                        ${escapeHTML(order.method || "Order")}

                    </span>

                    <span class="order-total">

                        ${formatPrice(orderTotal)}

                    </span>

                </div>

            `;

            ordersContainer.appendChild(orderCard);

        });

    }


    // ======================================
    // 14. FILTER BUTTONS
    // ======================================

    filterButtons.forEach(button => {

        button.addEventListener("click", () => {

            filterButtons.forEach(btn => {
                btn.classList.remove("active");
            });

            button.classList.add("active");

            const selectedFilter =
                button.dataset.filter || "all";

            displayOrders(selectedFilter);

        });

    });


    // ======================================
    // 15. INITIAL DISPLAY
    // ======================================

    displayOrders("all");


    // ======================================
    // 16. REFRESH WHEN LOCAL ORDERS CHANGE
    // ======================================

    window.addEventListener("storage", event => {

        if (
            event.key === "brewOrdersLocal" ||
            event.key === "brewCurrentOrder"
        ) {

            orders = getOrders();

            includeCurrentOrder();

            const activeButton = document.querySelector(
                ".filter-btn.active"
            );

            displayOrders(
                activeButton?.dataset.filter || "all"
            );

        }

    });

});
