
/* ==========================================
   CAFÉ CUSTOMISER
   DYNAMIC PRODUCT DETAILS
   Local Mode + Public Mode
========================================== */

document.addEventListener("DOMContentLoaded", async () => {

    "use strict";

    // ==========================================
    // 1. INITIAL SETUP
    // ==========================================

    const connection = window.CafeConnection;

    const customerConfig = window.CAFE_CUSTOMER_CONFIG || {};
    const deploymentConfig = window.CAFE_DEPLOYMENT_CONFIG || {};

    const gatewayUrl =
        customerConfig.gatewayUrl ||
        deploymentConfig.gatewayUrl ||
        "";

    const businessId =
        customerConfig.businessId ||
        deploymentConfig.businessId ||
        "";

    const params = new URLSearchParams(window.location.search);
    const productId = params.get("product");

    const productPage = document.getElementById("productPage");
    const productLoading = document.getElementById("productLoading");

    const drinkImage = document.getElementById("drinkImage");
    const drinkName = document.getElementById("drinkName");
    const drinkDescription = document.getElementById("drinkDescription");
    const drinkPrice = document.getElementById("drinkPrice");

    const quantityDisplay = document.getElementById("quantity");
    const decreaseQty = document.getElementById("decreaseQty");
    const increaseQty = document.getElementById("increaseQty");
    const addToCartButton = document.getElementById("addToCart");

    const quantitySection = document.querySelector(".quantity-section");
    const oldCustomOptions = document.querySelector(".custom-options");

    let currentProduct = null;
    let quantity = 1;
    let selectedSize = null;

    // Stores one selected option per customisation group.
    const selectedCustomisations = {};

    // Dynamic customisation container.
    let customisationsContainer = null;


    // ==========================================
    // 2. GENERAL HELPERS
    // ==========================================

    function formatPrice(amount) {

        return "₦" + Number(amount || 0).toLocaleString("en-NG", {
            maximumFractionDigits: 2
        });

    }


    function showError(message) {

        if (productLoading) {
            productLoading.textContent = message;
            productLoading.hidden = false;
        }

        if (productPage) {
            productPage.hidden = true;
        }

    }


    function showProductPage() {

        if (productLoading) {
            productLoading.hidden = true;
        }

        if (productPage) {
            productPage.hidden = false;
        }

    }


    // ==========================================
    // 3. LOAD PUBLIC PRODUCTS
    // ==========================================

    async function getPublicProducts() {

        if (!gatewayUrl || !businessId) {
            throw new Error("Public Mode configuration is incomplete.");
        }

        const response = await fetch(gatewayUrl, {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({

                action: "get_public_products",

                payload: {
                    businessId: businessId
                }

            })

        });

        const result = await response.json();

        if (!response.ok || result.success === false) {
            throw new Error(
                result.message || "Could not load the business products."
            );
        }

        if (Array.isArray(result)) {
            return result;
        }

        if (Array.isArray(result.products)) {
            return result.products;
        }

        if (Array.isArray(result.data)) {
            return result.data;
        }

        if (Array.isArray(result.data?.products)) {
            return result.data.products;
        }

        return [];

    }


    // ==========================================
    // 4. LOAD LOCAL PRODUCTS
    // ==========================================

    async function getLocalProducts() {

        if (connection) {

            try {

                if (typeof connection.initialize === "function") {
                    await connection.initialize();
                }

                if (typeof connection.getProducts === "function") {

                    const products = await connection.getProducts();

                    if (Array.isArray(products)) {
                        return products;
                    }

                }

            } catch (error) {

                console.warn(
                    "Could not load products through CafeConnection:",
                    error
                );

            }

        }

        // Local fallback.
        try {

            const savedProducts = JSON.parse(
                localStorage.getItem("cafeProductsDraft") || "[]"
            );

            return Array.isArray(savedProducts) ? savedProducts : [];

        } catch (error) {

            console.error("Could not read local products:", error);

            return [];

        }

    }


    // ==========================================
    // 5. LOAD THE CORRECT PRODUCT SOURCE
    // ==========================================

    async function loadProducts() {

        if (gatewayUrl && businessId) {
            return await getPublicProducts();
        }

        return await getLocalProducts();

    }


    // ==========================================
    // 6. GET PRODUCT PRICING TYPE
    // ==========================================

    function getPricingType(product) {

        return product.pricingType ||
            (product.prices ? "sizes" : "fixed");

    }


    // ==========================================
    // 7. GET AVAILABLE SIZES
    // ==========================================

    function getAvailableSizes(product) {

        if (!product.prices || typeof product.prices !== "object") {
            return [];
        }

        const sizes = [];

        ["small", "medium", "large"].forEach(key => {

            const price = Number(product.prices[key]);

            if (Number.isFinite(price) && price > 0) {

                sizes.push({
                    key: key,
                    label: key.charAt(0).toUpperCase() + key.slice(1),
                    price: price
                });

            }

        });

        return sizes;

    }


    // ==========================================
    // 8. CALCULATE UNIT PRICE
    // ==========================================

    function calculateUnitPrice() {

        if (!currentProduct) {
            return 0;
        }

        let price = 0;

        const pricingType = getPricingType(currentProduct);

        if (pricingType === "sizes") {

            const sizes = getAvailableSizes(currentProduct);

            const selected = sizes.find(
                size => size.key === selectedSize
            );

            price = selected ? selected.price : 0;

        } else {

            price = Number(currentProduct.price || 0);

        }

        // Add selected customisation charges.
        Object.values(selectedCustomisations).forEach(selection => {

            price += Number(selection.price || 0);

        });

        return price;

    }


    // ==========================================
    // 9. UPDATE DISPLAYED PRICE
    // ==========================================

    function updatePrice() {

        const unitPrice = calculateUnitPrice();
        const totalPrice = unitPrice * quantity;

        if (drinkPrice) {
            drinkPrice.textContent = formatPrice(totalPrice);
        }

        if (quantityDisplay) {
            quantityDisplay.textContent = quantity;
        }

    }


    // ==========================================
    // 10. DISPLAY PRODUCT INFORMATION
    // ==========================================

    function displayProduct(product) {

        currentProduct = product;

        if (drinkName) {
            drinkName.textContent = product.name || "Product";
        }

        if (drinkDescription) {
            drinkDescription.textContent =
                product.description || "";
        }

        if (drinkImage) {

            drinkImage.src = product.image || "";

            drinkImage.alt =
                product.name || "Product image";

            drinkImage.onerror = function () {
                this.style.display = "none";
            };

            drinkImage.onload = function () {
                this.style.display = "block";
            };

        }

        document.title =
            (product.name || "Product") + " - Product Details";

        // Remove the old fixed demo customisation groups.
        if (oldCustomOptions) {
            oldCustomOptions.hidden = true;
        }

        showProductPage();

    }


    // ==========================================
    // 11. CREATE DYNAMIC CUSTOMISATION CONTAINER
    // ==========================================

    function createCustomisationsContainer() {

        customisationsContainer = document.createElement("div");

        customisationsContainer.className = "product-customisations";

        if (quantitySection) {

            quantitySection.parentNode.insertBefore(
                customisationsContainer,
                quantitySection
            );

        }

    }


    // ==========================================
    // 12. CREATE SIZE OPTIONS
    // ==========================================

    function renderSizeOptions() {

        const pricingType = getPricingType(currentProduct);

        if (pricingType !== "sizes") {
            return;
        }

        const sizes = getAvailableSizes(currentProduct);

        if (sizes.length === 0) {
            throw new Error("This product has no valid size prices.");
        }

        // Select the first available size by default.
        selectedSize = sizes[0].key;

        const sizeGroup = document.createElement("div");
        sizeGroup.className = "custom-product-size";

        const heading = document.createElement("h3");
        heading.textContent = "Choose your size";

        const choices = document.createElement("div");
        choices.className = "option-choices";

        sizes.forEach(size => {

            const button = document.createElement("button");

            button.type = "button";

            button.textContent =
                size.label + " - " + formatPrice(size.price);

            if (size.key === selectedSize) {
                button.classList.add("selected");
            }

            button.addEventListener("click", () => {

                selectedSize = size.key;

                choices.querySelectorAll("button").forEach(item => {
                    item.classList.remove("selected");
                });

                button.classList.add("selected");

                updatePrice();

            });

            choices.appendChild(button);

        });

        sizeGroup.appendChild(heading);
        sizeGroup.appendChild(choices);

        customisationsContainer.appendChild(sizeGroup);

    }


    // ==========================================
    // 13. CREATE PRODUCT CUSTOMISATION OPTIONS
    // ==========================================

    function renderCustomisations() {

        const groups = Array.isArray(currentProduct.customisations)
            ? currentProduct.customisations
            : [];

        groups.forEach((group, groupIndex) => {

            const options = Array.isArray(group.options)
                ? group.options
                : [];

            if (options.length === 0) {
                return;
            }

            const optionGroup = document.createElement("div");

            optionGroup.className = "option-group";

            const heading = document.createElement("h3");

            heading.textContent =
                group.title || "Choose an option";

            const choices = document.createElement("div");

            choices.className = "option-choices";

            options.forEach(option => {

                const button = document.createElement("button");

                button.type = "button";

                const optionPrice = option.isFree
                    ? 0
                    : Number(option.price || 0);

                button.textContent = option.name || "Option";

                if (optionPrice > 0) {
                    button.textContent +=
                        " (+" + formatPrice(optionPrice) + ")";
                }

                button.addEventListener("click", () => {

                    const selectionKey = String(groupIndex);

                    // Allow the customer to deselect an option.
                    if (
                        selectedCustomisations[selectionKey] &&
                        selectedCustomisations[selectionKey].name === option.name
                    ) {

                        delete selectedCustomisations[selectionKey];

                        button.classList.remove("selected");

                    } else {

                        // Only one option can be selected per group.
                        choices.querySelectorAll("button").forEach(item => {
                            item.classList.remove("selected");
                        });

                        selectedCustomisations[selectionKey] = {

                            group: group.title || "Choose an option",

                            name: option.name,

                            price: optionPrice

                        };

                        button.classList.add("selected");

                    }

                    updatePrice();

                });

                choices.appendChild(button);

            });

            optionGroup.appendChild(heading);
            optionGroup.appendChild(choices);

            customisationsContainer.appendChild(optionGroup);

        });

    }


    // ==========================================
    // 14. RENDER PRODUCT CUSTOMISATIONS
    // ==========================================

    function renderProductOptions() {

        createCustomisationsContainer();

        renderSizeOptions();

        renderCustomisations();

    }


    // ==========================================
    // 15. CART HELPERS
    // ==========================================

    async function getCart() {

        // Use the existing CafeConnection cart when available.
        if (
            connection &&
            typeof connection.getLocalCart === "function"
        ) {

            try {

                const savedCart = await connection.getLocalCart();

                if (Array.isArray(savedCart)) {
                    return savedCart;
                }

            } catch (error) {

                console.warn("Could not load CafeConnection cart:", error);

            }

        }

        try {

            const cart = JSON.parse(
                localStorage.getItem("brewCart") || "[]"
            );

            return Array.isArray(cart) ? cart : [];

        } catch (error) {

            return [];

        }

    }


    async function saveCart(cart) {

        // Keep the existing cart available to cart.html.
        localStorage.setItem("brewCart", JSON.stringify(cart));

        if (
            connection &&
            typeof connection.saveLocalCart === "function"
        ) {

            try {

                await connection.saveLocalCart(cart);

            } catch (error) {

                console.warn("Could not save CafeConnection cart:", error);

            }

        }

    }


    // ==========================================
    // 16. ADD PRODUCT TO CART
    // ==========================================

    async function addToCart() {

        if (!currentProduct) {
            alert("Product information is not available.");
            return;
        }

        if (!currentProduct.id) {
            alert("This product does not have a valid product ID.");
            return;
        }

        const pricingType = getPricingType(currentProduct);

        const unitPrice = calculateUnitPrice();

        if (!Number.isFinite(unitPrice) || unitPrice <= 0) {

            alert("Please check the product price before adding it to your cart.");

            return;

        }

        if (pricingType === "sizes" && !selectedSize) {

            alert("Please choose a product size.");

            return;

        }

        const selectedCustomisationList =
            Object.values(selectedCustomisations);

        const optionLabels = [];

        if (pricingType === "sizes" && selectedSize) {

            optionLabels.push(
                "Size: " +
                selectedSize.charAt(0).toUpperCase() +
                selectedSize.slice(1)
            );

        }

        selectedCustomisationList.forEach(selection => {

            optionLabels.push(
                selection.group + ": " + selection.name
            );

        });

        const cartItem = {

            // Unique cart row ID.
            id: Date.now().toString() +
                Math.random().toString(16).slice(2),

            // Actual saved catalogue product ID.
            productId: String(currentProduct.id),

            pricingType: pricingType,

            name: currentProduct.name,

            drink: currentProduct.name,

            image: currentProduct.image || "",

            selectedSize: selectedSize,

            options: optionLabels,

            customisations: selectedCustomisationList,

            quantity: quantity,

            price: unitPrice,

            total: unitPrice * quantity

        };

        try {

            const cart = await getCart();

            cart.push(cartItem);

            await saveCart(cart);

            window.location.href = "cart.html";

        } catch (error) {

            console.error("Add to cart failed:", error);

            alert("Could not add this product to your cart. Please try again.");

        }

    }


    // ==========================================
    // 17. QUANTITY CONTROLS
    // ==========================================

    if (decreaseQty) {

        decreaseQty.addEventListener("click", () => {

            if (quantity > 1) {

                quantity--;

                updatePrice();

            }

        });

    }


    if (increaseQty) {

        increaseQty.addEventListener("click", () => {

            if (quantity < 99) {

                quantity++;

                updatePrice();

            }

        });

    }


    // ==========================================
    // 18. ADD TO CART EVENT
    // ==========================================

    if (addToCartButton) {

        addToCartButton.addEventListener("click", addToCart);

    }


    // ==========================================
    // 19. LOAD AND DISPLAY REQUESTED PRODUCT
    // ==========================================

    try {

        if (!productId) {

            throw new Error("No product was selected.");

        }

        const products = await loadProducts();

        const product = products.find(item => {

            return String(item.id) === String(productId);

        });

        if (!product) {

            throw new Error(
                "This product could not be found in the business catalogue."
            );

        }

        displayProduct(product);

        renderProductOptions();

        updatePrice();

    } catch (error) {

        console.error("Product details error:", error);

        showError(
            error.message || "Could not load this product."
        );

    }

});
