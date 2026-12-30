
document.addEventListener("DOMContentLoaded", () => {

    // ======================================
    // 1. GET HTML ELEMENTS
    // ======================================

    const cartItems = document.getElementById("cartItems");
    const subtotalDisplay = document.getElementById("subtotal");
    const totalDisplay = document.getElementById("total");
    const cartSummary = document.querySelector(".cart-summary");

    if (!cartItems || !subtotalDisplay || !totalDisplay) {
        console.error("Cart page elements could not be found.");
        return;
    }


    // ======================================
    // 2. GET SHARED CONNECTION
    // ======================================

    const connection = window.CafeConnection;

    function getCart() {

        if (connection && typeof connection.getLocalCart === "function") {
            return connection.getLocalCart();
        }

        try {
            const savedCart = JSON.parse(localStorage.getItem("brewCart"));
            return Array.isArray(savedCart) ? savedCart : [];
        } catch (error) {
            return [];
        }
    }

    let cart = getCart();


    // ======================================
    // 3. FORMAT PRICE
    // ======================================

    function formatPrice(price) {
        return `₦${Number(price || 0).toLocaleString("en-NG")}`;
    }


    // ======================================
    // 4. SAVE CART
    // ======================================

    function saveCart() {

        if (connection && typeof connection.saveLocalCart === "function") {
            connection.saveLocalCart(cart);
            return;
        }

        localStorage.setItem("brewCart", JSON.stringify(cart));
    }


    // ======================================
    // 5. GET PRODUCT NAME
    // ======================================

    function getProductName(item) {
        return item.name || item.drink || "Product";
    }


    // ======================================
    // 6. PREPARE PRODUCT OPTIONS
    // ======================================

    function getProductOptions(item) {

        const options = Array.isArray(item.options)
            ? [...item.options].filter(Boolean)
            : [];

        const customisations = Array.isArray(item.customisations)
            ? item.customisations
            : [];

        customisations.forEach(customisation => {

            const group = customisation.group || "";
            const name = customisation.name || "";
            const extraPrice = Number(customisation.price || 0);

            if (!name) return;

            const optionText = group
                ? `${group}: ${name}`
                : name;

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

        return options.join(" · ");
    }


    // ======================================
    // 7. DISPLAY EMPTY CART
    // ======================================

    function displayEmptyCart() {

        const emptyContainer = document.createElement("div");

        emptyContainer.className = "empty-cart";


        // ICON

        const iconContainer = document.createElement("div");

        iconContainer.className = "empty-cart-icon";

        const icon = document.createElement("i");

        icon.className = "fa-solid fa-bag-shopping";

        iconContainer.appendChild(icon);


        // HEADING

        const heading = document.createElement("h2");

        heading.textContent = "Your cart is empty";


        // DESCRIPTION

        const description = document.createElement("p");

        description.textContent =
            "Looks like you haven't added anything to your cart yet. Explore our menu and find something you'll love.";


        // BROWSE MENU BUTTON

        const browseButton = document.createElement("a");

        browseButton.className = "browse-menu-btn";

        browseButton.href = "home.html#menu";

        browseButton.textContent = "Browse Our Menu";


        // BUILD EMPTY CART

        emptyContainer.appendChild(iconContainer);

        emptyContainer.appendChild(heading);

        emptyContainer.appendChild(description);

        emptyContainer.appendChild(browseButton);

        cartItems.appendChild(emptyContainer);
    }


    // ======================================
    // 8. DISPLAY CART ITEMS
    // ======================================

    function displayCart() {

        cartItems.innerHTML = "";

        let subtotal = 0;


        // EMPTY CART

        if (cart.length === 0) {

            displayEmptyCart();

            subtotalDisplay.textContent = formatPrice(0);

            totalDisplay.textContent = formatPrice(0);

            if (cartSummary) {
                cartSummary.style.display = "none";
            }

            return;
        }


        // SHOW SUMMARY WHEN CART HAS PRODUCTS

        if (cartSummary) {
            cartSummary.style.display = "";
        }


        // CREATE PRODUCT CARDS

        cart.forEach((item, index) => {

            const card = document.createElement("div");

            card.className = "cart-card";


            // IMAGE

            const imageContainer = document.createElement("div");

            imageContainer.className = "cart-image";

            const image = document.createElement("img");

            image.src = item.image || "";

            image.alt = getProductName(item);

            image.onerror = () => {
                image.style.display = "none";
            };

            imageContainer.appendChild(image);


            // PRODUCT INFORMATION

            const info = document.createElement("div");

            info.className = "cart-info";


            // NAME

            const name = document.createElement("h3");

            name.textContent = getProductName(item);


            // OPTIONS AND CUSTOMISATIONS

            const options = document.createElement("p");

            options.textContent = getProductOptions(item);


            // PRICE

            const price = document.createElement("h4");

            const unitPrice = Number(item.price || 0);

            const quantity = Math.max(
                1,
                Number(item.quantity || 1)
            );

            const lineTotal = unitPrice * quantity;

            price.textContent = formatPrice(lineTotal);


            // QUANTITY CONTROLS

            const quantityControl = document.createElement("div");

            quantityControl.className = "cart-quantity";


            const decreaseButton = document.createElement("button");

            decreaseButton.type = "button";

            decreaseButton.textContent = "−";

            decreaseButton.setAttribute(
                "aria-label",
                "Decrease quantity"
            );


            const quantityNumber = document.createElement("span");

            quantityNumber.textContent = quantity;


            const increaseButton = document.createElement("button");

            increaseButton.type = "button";

            increaseButton.textContent = "+";

            increaseButton.setAttribute(
                "aria-label",
                "Increase quantity"
            );


            // DECREASE QUANTITY

            decreaseButton.addEventListener("click", () => {

                const currentQuantity = Number(item.quantity || 1);

                if (currentQuantity > 1) {

                    item.quantity = currentQuantity - 1;

                    item.total =
                        Number(item.price || 0) * item.quantity;

                    saveCart();

                    displayCart();
                }

            });


            // INCREASE QUANTITY

            increaseButton.addEventListener("click", () => {

                item.quantity = quantity + 1;

                item.total =
                    Number(item.price || 0) * item.quantity;

                saveCart();

                displayCart();
            });


            quantityControl.appendChild(decreaseButton);

            quantityControl.appendChild(quantityNumber);

            quantityControl.appendChild(increaseButton);


            // ADD INFORMATION TO CARD

            info.appendChild(name);

            if (options.textContent) {
                info.appendChild(options);
            }

            info.appendChild(price);

            info.appendChild(quantityControl);


            // ======================================
            // DELETE BUTTON
            // ======================================

            const deleteButton = document.createElement("button");

            deleteButton.className = "delete-btn";

            deleteButton.type = "button";

            deleteButton.setAttribute(
                "aria-label",
                "Remove product"
            );


            const deleteIcon = document.createElement("i");

            deleteIcon.className = "fa-solid fa-trash-can";

            deleteButton.appendChild(deleteIcon);


            deleteButton.addEventListener("click", () => {

                cart.splice(index, 1);

                saveCart();

                displayCart();
            });


            // ======================================
            // BUILD PRODUCT CARD
            // ======================================

            card.appendChild(imageContainer);

            card.appendChild(info);

            card.appendChild(deleteButton);

            cartItems.appendChild(card);


            // UPDATE SUBTOTAL

            subtotal += lineTotal;

        });


        // ======================================
        // 9. UPDATE TOTALS
        // ======================================

        subtotalDisplay.textContent = formatPrice(subtotal);

        totalDisplay.textContent = formatPrice(subtotal);

    }


    // ======================================
    // 10. INITIAL DISPLAY
    // ======================================

    displayCart();

});
