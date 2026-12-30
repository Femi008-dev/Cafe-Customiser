
document.addEventListener("DOMContentLoaded", () => {

    // ======================================
    // 1. GET SHARED CONNECTION
    // ======================================

    const connection = window.CafeConnection;


    // ======================================
    // 2. GET BUSINESS SETTINGS
    // ======================================

    function getSettings() {

        if (
            connection &&
            typeof connection.getLocalSettings === "function"
        ) {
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

    const settings = getSettings();

    const businessName = settings.businessName || "Brew & Co.";


    // ======================================
    // 3. UPDATE BUSINESS INFORMATION
    // ======================================

    const siteBusinessName = document.getElementById(
        "siteBusinessName"
    );

    if (siteBusinessName) {
        siteBusinessName.textContent = businessName;
    }

    document.title = `Order Confirmed | ${businessName}`;

    const confirmationMessage = document.getElementById(
        "confirmationMessage"
    );

    if (confirmationMessage) {

        confirmationMessage.textContent =
            `Thank you for choosing ${businessName}. Your order is being prepared!`;

    }


    // ======================================
    // 4. RETRIEVE SAVED ORDER
    // ======================================

    function getSavedOrder() {

        if (
            connection &&
            typeof connection.getCurrentOrder === "function"
        ) {

            const order = connection.getCurrentOrder();

            if (order) return order;

        }

        try {

            return JSON.parse(
                localStorage.getItem("brewCurrentOrder")
            );

        } catch (error) {

            return null;

        }

    }

    const order = getSavedOrder();


    if (!order || !Array.isArray(order.items)) {

        alert("No order information found!");

        window.location.href = "home.html";

        return;

    }


    // ======================================
    // 5. GET HTML ELEMENTS
    // ======================================

    const confirmedItems = document.getElementById(
        "confirmedItems"
    );

    const confirmedTotal = document.getElementById(
        "confirmedTotal"
    );

    const orderNumber = document.getElementById(
        "orderNumber"
    );


    if (!confirmedItems || !confirmedTotal || !orderNumber) {

        console.error("Order confirmation elements are missing.");

        return;

    }


    // ======================================
    // 6. FORMAT PRICES
    // ======================================

    function formatPrice(price) {

        return new Intl.NumberFormat("en-NG", {
            style: "currency",
            currency: "NGN",
            maximumFractionDigits: 2
        }).format(Number(price) || 0);

    }


    // ======================================
    // 7. GET PRODUCT NAME
    // ======================================

    function getProductName(item) {

        return item.name || item.drink || "Product";

    }


    // ======================================
    // 8. GET PRODUCT OPTIONS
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


        // Include size when it has not already been recorded.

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
    // 9. DISPLAY ORDERED PRODUCTS
    // ======================================

    confirmedItems.innerHTML = "";

    order.items.forEach(item => {

        const itemDiv = document.createElement("div");

        itemDiv.className = "confirmed-item";


        // PRODUCT IMAGE

        if (item.image) {

            const image = document.createElement("img");

            image.src = item.image;

            image.alt = getProductName(item);

            image.className = "confirmed-item-image";

            image.onerror = () => {
                image.style.display = "none";
            };

            itemDiv.appendChild(image);

        }


        // PRODUCT INFORMATION

        const info = document.createElement("div");

        info.className = "confirmed-item-info";


        const name = document.createElement("h4");

        const quantity = Math.max(
            1,
            Number(item.quantity) || 1
        );

        name.textContent =
            `${getProductName(item)} × ${quantity}`;


        // SELECTED OPTIONS

        const options = document.createElement("p");

        options.textContent = getProductOptions(item);


        // ITEM PRICE

        const price = document.createElement("span");

        const unitPrice = Number(item.price) || 0;

        const itemTotal = Number.isFinite(Number(item.total))
            ? Number(item.total)
            : unitPrice * quantity;

        price.textContent = formatPrice(itemTotal);


        info.appendChild(name);

        if (options.textContent) {
            info.appendChild(options);
        }


        itemDiv.appendChild(info);

        itemDiv.appendChild(price);

        confirmedItems.appendChild(itemDiv);

    });


    // ======================================
    // 10. DISPLAY DELIVERY FEE
    // ======================================

    if (Number(order.deliveryFee) > 0) {

        const deliveryRow = document.createElement("div");

        deliveryRow.className = "confirmed-delivery-fee";


        const label = document.createElement("span");

        label.textContent = "Delivery Fee";


        const amount = document.createElement("span");

        amount.textContent = formatPrice(order.deliveryFee);


        deliveryRow.appendChild(label);

        deliveryRow.appendChild(amount);

        confirmedItems.appendChild(deliveryRow);

    }


    // ======================================
    // 11. DISPLAY ORDER TOTAL
    // ======================================

    confirmedTotal.textContent = formatPrice(order.total);


    // ======================================
    // 12. DISPLAY ORDER REFERENCE
    // ======================================

    const reference = order.orderNumber || "Unavailable";

    let referenceText = `Order Reference: ${reference}`;


    if (order.method) {

        referenceText += ` | ${order.method}`;

    }

    orderNumber.textContent = referenceText;


});
