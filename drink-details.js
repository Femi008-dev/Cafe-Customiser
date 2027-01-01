
document.addEventListener("DOMContentLoaded", async () => {

    "use strict";

    // ======================================
    // 1. GET HTML ELEMENTS
    // ======================================

    const drinkName = document.getElementById("drinkName");
    const drinkDescription = document.getElementById("drinkDescription");
    const drinkPrice = document.getElementById("drinkPrice");
    const drinkImage = document.getElementById("drinkImage");

    const quantityDisplay = document.getElementById("quantity");
    const decreaseQty = document.getElementById("decreaseQty");
    const increaseQty = document.getElementById("increaseQty");
    const addToCart = document.getElementById("addToCart");

    const optionTitle1 = document.getElementById("optionTitle1");
    const optionTitle2 = document.getElementById("optionTitle2");
    const optionTitle3 = document.getElementById("optionTitle3");

    const optionChoices1 = document.getElementById("optionChoices1");
    const optionChoices2 = document.getElementById("optionChoices2");
    const optionChoices3 = document.getElementById("optionChoices3");

    const quantitySection = document.querySelector(".quantity-section");
    const originalOptions = document.querySelector(".custom-options");

    const productPage = document.getElementById("productPage");
    const productLoading = document.getElementById("productLoading");

    const connection = window.CafeConnection;

    // ======================================
    // 2. CHECK REQUIRED ELEMENTS
    // ======================================

    if (
        !drinkName ||
        !drinkDescription ||
        !drinkPrice ||
        !drinkImage ||
        !quantityDisplay ||
        !decreaseQty ||
        !increaseQty ||
        !addToCart ||
        !quantitySection
    ) {
        console.error("Some product page elements are missing.");
        return;
    }

    // ======================================
    // 3. URL PARAMETERS
    // ======================================

    const params = new URLSearchParams(window.location.search);

    const selectedDrink = params.get("drink");
    const customProductId = params.get("product");

    // ======================================
    // 4. PRICE FORMATTER
    // ======================================

    function formatPrice(amount) {

        return "₦" + Number(amount || 0).toLocaleString("en-NG");

    }

    // ======================================
    // 5. PAGE DISPLAY HELPERS
    // ======================================

    function showProductPage() {

        if (productLoading) {
            productLoading.hidden = true;
        }

        if (productPage) {
            productPage.hidden = false;
        }

    }

    function showProductError(title, message) {

        showProductPage();

        drinkName.textContent = title;
        drinkDescription.textContent = message;
        drinkPrice.textContent = "";

        drinkImage.removeAttribute("src");

        addToCart.disabled = true;

    }

    // ======================================
    // 6. CART HELPERS
    // ======================================

    function getCart() {

        try {

            let savedCart;

            if (
                connection &&
                typeof connection.getLocalCart === "function"
            ) {

                savedCart = connection.getLocalCart();

            } else {

                savedCart = JSON.parse(
                    localStorage.getItem("brewCart") || "[]"
                );

            }

            return Array.isArray(savedCart)
                ? savedCart
                : [];

        } catch (error) {

            console.error("Could not load cart:", error);

            return [];

        }

    }

    function saveCart(cart) {

        localStorage.setItem(
            "brewCart",
            JSON.stringify(cart)
        );

        if (
            connection &&
            typeof connection.saveLocalCart === "function"
        ) {

            connection.saveLocalCart(cart);

        }

    }

    function addCartItem(cartItem) {

        try {

            const cart = getCart();

            cart.push(cartItem);

            saveCart(cart);

            const savedCart = JSON.parse(
                localStorage.getItem("brewCart") || "[]"
            );

            if (!Array.isArray(savedCart)) {

                throw new Error("Cart could not be verified.");

            }

            window.location.assign("cart.html");

        } catch (error) {

            console.error("Could not save cart:", error);

            alert(
                "Your item could not be added to the cart. Please try again."
            );

        }

    }

    // ======================================
    // 7. QUANTITY CONTROLS
    // ======================================

    let quantity = 1;

    let refreshDisplayedPrice = function () {};

    quantityDisplay.textContent = quantity;

    function increaseQuantity() {

        quantity++;

        quantityDisplay.textContent = quantity;

        refreshDisplayedPrice();

    }

    function decreaseQuantity() {

        if (quantity > 1) {
            quantity--;
        }

        quantityDisplay.textContent = quantity;

        refreshDisplayedPrice();

    }

    increaseQty.addEventListener(
        "click",
        increaseQuantity
    );

    decreaseQty.addEventListener(
        "click",
        decreaseQuantity
    );

    // ======================================
    // 8. DISPLAY PRODUCT INFORMATION
    // ======================================

    function displayProduct(product) {

        drinkName.textContent =
            product.name || "Product";

        drinkDescription.textContent =
            product.description || "";

        if (product.image) {

            drinkImage.src = product.image;

        } else {

            drinkImage.removeAttribute("src");

        }

        drinkImage.alt =
            product.name || "Product image";

        document.title =
            (product.name || "Product") +
            " | Product Details";

    }

    // ======================================
    // 9. CUSTOMER GATEWAY CONFIGURATION
    // ======================================

    function getCustomerConfig() {

        return window.CAFE_CUSTOMER_CONFIG || {};

    }

    async function getPublicProducts() {

        const config = getCustomerConfig();

        if (
            !config.gatewayUrl ||
            !config.businessId
        ) {

            throw new Error(
                "Customer website configuration is incomplete."
            );

        }

        const response = await fetch(config.gatewayUrl, {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({

                action: "get_public_products",

                payload: {
                    businessId: config.businessId
                }

            })

        });

        if (!response.ok) {

            throw new Error(
                "Could not connect to the business product catalogue."
            );

        }

        const result = await response.json();

        if (result.error) {

            throw new Error(
                result.error.message ||
                result.error ||
                "Could not retrieve products."
            );

        }

        // Support common response shapes.

        const products =
            Array.isArray(result)
                ? result
                : Array.isArray(result.products)
                    ? result.products
                    : Array.isArray(result.data)
                        ? result.data
                        : Array.isArray(result.data?.products)
                            ? result.data.products
                            : [];

        return products;

    }

    // ======================================
    // 10. LOAD SAVED PRODUCTS
    // ======================================

    async function loadSavedProducts() {

        const config = getCustomerConfig();

        // Public customer website:
        // Retrieve products through the customer gateway.

        if (
            config.gatewayUrl &&
            config.businessId
        ) {

            return await getPublicProducts();

        }

        // Local preview:
        // Use the Café Customiser connection system.

        if (
            connection &&
            typeof connection.initialize === "function"
        ) {

            await connection.initialize();

        }

        if (
            connection &&
            typeof connection.getProducts === "function"
        ) {

            const products = await connection.getProducts();

            return Array.isArray(products)
                ? products
                : [];

        }

        // Older local preview fallback.

        try {

            const products = JSON.parse(
                localStorage.getItem("cafeProductsDraft") || "[]"
            );

            return Array.isArray(products)
                ? products
                : [];

        } catch (error) {

            console.error(
                "Could not read local products:",
                error
            );

            return [];

        }

    }

    // ======================================
    // 11. LOAD CUSTOM PRODUCT
    // ======================================

    if (customProductId) {

        try {

            const products = await loadSavedProducts();

            const product = products.find(item =>

                String(item.id) === String(customProductId)

            );

            if (!product) {

                console.error(
                    "Product not found.",
                    {
                        requestedProductId: customProductId,
                        availableProducts: products
                    }
                );

                showProductError(
                    "Product not found",
                    "This product could not be found in the saved product catalogue."
                );

                return;

            }

            showProductPage();

            displayProduct(product);

            // ======================================
            // 12. DETERMINE PRICING TYPE
            // ======================================

            let pricingType = product.pricingType;

            if (!pricingType) {

                if (product.prices) {

                    pricingType = "sizes";

                } else {

                    pricingType = "fixed";

                }

            }

            let selectedSize = null;

            let basePrice = 0;

            let availableSizes = [];

            if (pricingType === "fixed") {

                basePrice = Number(product.price);

                if (
                    !Number.isFinite(basePrice) ||
                    basePrice <= 0
                ) {

                    showProductError(
                        "Product pricing unavailable",
                        "Please check this product's price in Café Customiser."
                    );

                    return;

                }

            } else {

                const prices = product.prices || {};

                const sizeLabels = {

                    small: "Small",
                    medium: "Medium",
                    large: "Large"

                };

                availableSizes =
                    Object.entries(sizeLabels)

                        .filter(([key]) => {

                            const price =
                                Number(prices[key]);

                            return (
                                Number.isFinite(price) &&
                                price > 0
                            );

                        })

                        .map(([key, label]) => ({

                            key,
                            label,
                            price: Number(prices[key])

                        }));

                if (!availableSizes.length) {

                    showProductError(
                        "Product pricing unavailable",
                        "Please check the product prices in Café Customiser."
                    );

                    return;

                }

                selectedSize = availableSizes[0];

                basePrice = selectedSize.price;

            }

            // ======================================
            // 13. HIDE ORIGINAL DEMO OPTIONS
            // ======================================

            if (originalOptions) {

                originalOptions.hidden = true;

            }

            // ======================================
            // 14. PRODUCT SIZE SELECTOR
            // ======================================

            if (pricingType === "sizes") {

                const sizeSection =
                    document.createElement("div");

                sizeSection.className =
                    "option-group custom-product-size";

                const sizeHeading =
                    document.createElement("h3");

                sizeHeading.textContent =
                    "Choose your size";

                const sizeChoices =
                    document.createElement("div");

                sizeChoices.className =
                    "option-choices";

                sizeSection.appendChild(sizeHeading);

                sizeSection.appendChild(sizeChoices);

                availableSizes.forEach(size => {

                    const button =
                        document.createElement("button");

                    button.type = "button";

                    button.textContent =
                        size.label +
                        " - " +
                        formatPrice(size.price);

                    if (size.key === selectedSize.key) {

                        button.classList.add("selected");

                    }

                    button.addEventListener(
                        "click",
                        () => {

                            selectedSize = size;

                            basePrice = size.price;

                            sizeChoices
                                .querySelectorAll("button")
                                .forEach(btn => {

                                    btn.classList.remove("selected");

                                });

                            button.classList.add("selected");

                            refreshDisplayedPrice();

                        }
                    );

                    sizeChoices.appendChild(button);

                });

                quantitySection.parentNode.insertBefore(
                    sizeSection,
                    quantitySection
                );

            }

            // ======================================
            // 15. PRODUCT CUSTOMISATIONS
            // ======================================

            const customisationContainer =
                document.createElement("div");

            customisationContainer.className =
                "product-customisations";

            quantitySection.parentNode.insertBefore(
                customisationContainer,
                quantitySection
            );

            const customisationGroups =
                Array.isArray(product.customisations)
                    ? product.customisations
                    : [];

            const selectedCustomisations = {};

            customisationGroups.forEach(
                (group, groupIndex) => {

                    if (
                        !group.title ||
                        !Array.isArray(group.options)
                    ) {

                        return;

                    }

                    const validOptions =
                        group.options.filter(option =>

                            option.name &&
                            String(option.name).trim() !== ""

                        );

                    if (!validOptions.length) {

                        return;

                    }

                    const groupSection =
                        document.createElement("div");

                    groupSection.className =
                        "option-group";

                    const heading =
                        document.createElement("h3");

                    heading.textContent =
                        group.title;

                    const choices =
                        document.createElement("div");

                    choices.className =
                        "option-choices";

                    groupSection.appendChild(heading);

                    groupSection.appendChild(choices);

                    validOptions.forEach(option => {

                        const button =
                            document.createElement("button");

                        button.type = "button";

                        const extraPrice =
                            option.isFree
                                ? 0
                                : Math.max(
                                    0,
                                    Number(option.price) || 0
                                );

                        if (option.isFree) {

                            button.textContent =
                                option.name + " (Free)";

                        } else if (extraPrice > 0) {

                            button.textContent =
                                option.name +
                                " +₦" +
                                extraPrice.toLocaleString("en-NG");

                        } else {

                            button.textContent =
                                option.name + " (Included)";

                        }

                        button.addEventListener(
                            "click",
                            () => {

                                const alreadySelected =
                                    button.classList.contains("selected");

                                choices
                                    .querySelectorAll("button")
                                    .forEach(btn => {

                                        btn.classList.remove("selected");

                                    });

                                if (alreadySelected) {

                                    delete selectedCustomisations[
                                        groupIndex
                                    ];

                                } else {

                                    button.classList.add("selected");

                                    selectedCustomisations[
                                        groupIndex
                                    ] = {

                                        group: group.title,

                                        name: option.name,

                                        price: extraPrice

                                    };

                                }

                                refreshDisplayedPrice();

                            }
                        );

                        choices.appendChild(button);

                    });

                    customisationContainer.appendChild(
                        groupSection
                    );

                }
            );

            // ======================================
            // 16. CUSTOM PRODUCT PRICE CALCULATION
            // ======================================

            function calculateProductUnitPrice() {

                let total = basePrice;

                Object.values(selectedCustomisations)
                    .forEach(option => {

                        total += option.price;

                    });

                return total;

            }

            function updateCustomProductPrice() {

                const unitPrice =
                    calculateProductUnitPrice();

                drinkPrice.textContent =
                    formatPrice(unitPrice * quantity);

            }

            refreshDisplayedPrice =
                updateCustomProductPrice;

            updateCustomProductPrice();

            // ======================================
            // 17. ADD CUSTOM PRODUCT TO CART
            // ======================================

            addToCart.addEventListener(
                "click",
                () => {

                    const unitPrice =
                        calculateProductUnitPrice();

                    const chosenOptions = [];

                    if (
                        pricingType === "sizes" &&
                        selectedSize
                    ) {

                        chosenOptions.push(
                            "Size: " + selectedSize.label
                        );

                    }

                    Object.values(selectedCustomisations)
                        .forEach(option => {

                            chosenOptions.push(
                                option.group +
                                ": " +
                                option.name
                            );

                        });

                    const cartItem = {

                        id: Date.now(),

                        productId: product.id,

                        pricingType,

                        drink: product.name,

                        name: product.name,

                        image: product.image,

                        options: chosenOptions,

                        customisations:
                            Object.values(selectedCustomisations),

                        selectedSize:
                            selectedSize
                                ? selectedSize.label
                                : null,

                        quantity,

                        price: unitPrice,

                        total: unitPrice * quantity

                    };

                    addCartItem(cartItem);

                }
            );

            return;

        } catch (error) {

            console.error(
                "Custom product loading failed:",
                error
            );

            showProductError(
                "Unable to load product",
                error.message ||
                "Please refresh the page and try again."
            );

            return;

        }

    }

    // ======================================
    // 18. ORIGINAL BREW & CO. DRINKS
    // ======================================

    const drinks = {

        "iced-latte": {
            name: "Iced Latte",
            description: "Chilled espresso blended with smooth milk for a refreshing coffee experience.",
            price: 2500,
            image: "images/Iced-latte.JPEG",
            sizes: {
                Small: 2000,
                Medium: 2500,
                Large: 3000
            }
        },

        "cappuccino": {
            name: "Cappuccino",
            description: "Rich espresso topped with steamed milk and creamy foam.",
            price: 2800,
            image: "images/Cappuccino.JPEG",
            sizes: {
                Small: 2300,
                Medium: 2800,
                Large: 3300
            }
        },

        "mocha": {
            name: "Mocha",
            description: "A delicious blend of espresso, smooth milk and rich chocolate.",
            price: 3000,
            image: "images/Mocha.JPEG",
            sizes: {
                Small: 2500,
                Medium: 3000,
                Large: 3500
            }
        },

        "vanilla-latte": {
            name: "Vanilla Latte",
            description: "Smooth espresso and steamed milk infused with sweet vanilla.",
            price: 3000,
            image: "images/Vanilla-latte.JPEG",
            sizes: {
                Small: 2500,
                Medium: 3000,
                Large: 3500
            }
        },

        "espresso": {
            name: "Espresso",
            description: "A bold and rich shot of freshly brewed espresso.",
            price: 1800,
            image: "images/Espresso.JPEG",
            sizes: {
                Single: 1800,
                Double: 2000,
                Triple: 2300
            }
        },

        "americano": {
            name: "Americano",
            description: "Rich espresso diluted with hot water for a smooth coffee taste.",
            price: 2200,
            image: "images/Americano.JPEG",
            sizes: {
                Small: 1800,
                Medium: 2200,
                Large: 2600
            }
        },

        "caramel-macchiato": {
            name: "Caramel Macchiato",
            description: "Espresso layered with creamy milk and sweet caramel.",
            price: 3500,
            image: "images/Caramel-macchiato.JPEG",
            sizes: {
                Small: 3000,
                Medium: 3500,
                Large: 4000
            }
        },

        "flat-white": {
            name: "Flat White",
            description: "A smooth combination of espresso and velvety steamed milk.",
            price: 2800,
            image: "images/Flat-white.JPEG",
            sizes: {
                Small: 2300,
                Medium: 2800,
                Large: 3300
            }
        },

        "cold-brew": {
            name: "Cold Brew",
            description: "Slow-steeped coffee served chilled for a smooth refreshing taste.",
            price: 2700,
            image: "images/Cold-brew.JPEG",
            sizes: {
                Small: 2200,
                Medium: 2700,
                Large: 3200
            }
        },

        "iced-mocha": {
            name: "Iced Mocha",
            description: "Chilled espresso, creamy milk and rich chocolate served over ice.",
            price: 3200,
            image: "images/Iced-mocha.JPEG",
            sizes: {
                Small: 2700,
                Medium: 3200,
                Large: 3700
            }
        },

        "spanish-latte": {
            name: "Spanish Latte",
            description: "A creamy espresso drink blended with sweet condensed milk.",
            price: 3300,
            image: "images/Spanish-latte.JPEG",
            sizes: {
                Small: 2800,
                Medium: 3300,
                Large: 3800
            }
        },

        "hazelnut-latte": {
            name: "Hazelnut Latte",
            description: "Smooth espresso and milk infused with delicious hazelnut flavour.",
            price: 3300,
            image: "images/Hazelnut-latte.JPEG",
            sizes: {
                Small: 2800,
                Medium: 3300,
                Large: 3800
            }
        }

    };

    const drink = drinks[selectedDrink];

    if (!drink) {

        showProductError(
            "Product not found",
            "We couldn't find this product."
        );

        return;

    }

    // ======================================
    // 19. DISPLAY ORIGINAL DRINK
    // ======================================

    showProductPage();

    displayProduct(drink);

    // ======================================
    // 20. ORIGINAL DRINK CUSTOMISATIONS
    // ======================================

    const customOptions = {

        "iced-latte": {
            titles: [
                "Choose your size",
                "Choose your milk",
                "Choose your ice level"
            ],
            choices: [
                ["Small", "Medium", "Large"],
                ["Regular", "Oat", "Almond"],
                ["Less ice", "Regular ice", "Extra ice"]
            ]
        },

        "cappuccino": {
            titles: [
                "Choose your size",
                "Choose your milk",
                "Choose your foam"
            ],
            choices: [
                ["Small", "Medium", "Large"],
                ["Regular", "Oat", "Almond"],
                ["Regular foam", "Extra foam", "Less foam"]
            ]
        },

        "mocha": {
            titles: [
                "Choose your size",
                "Choose your milk",
                "Choose your chocolate"
            ],
            choices: [
                ["Small", "Medium", "Large"],
                ["Regular", "Oat", "Almond"],
                ["Light chocolate", "Regular chocolate", "Extra chocolate"]
            ]
        },

        "vanilla-latte": {
            titles: [
                "Choose your size",
                "Choose your milk",
                "Choose your vanilla"
            ],
            choices: [
                ["Small", "Medium", "Large"],
                ["Regular", "Oat", "Almond"],
                ["Light vanilla", "Regular vanilla", "Extra vanilla"]
            ]
        },

        "espresso": {
            titles: [
                "Choose your shot",
                "Choose your strength",
                "Choose your sweetness"
            ],
            choices: [
                ["Single", "Double", "Triple"],
                ["Mild", "Regular", "Strong"],
                ["No sugar", "Less sugar", "Regular sugar"]
            ]
        },

        "americano": {
            titles: [
                "Choose your size",
                "Choose your water level",
                "Choose your extra shot"
            ],
            choices: [
                ["Small", "Medium", "Large"],
                ["Less water", "Regular water", "Extra water"],
                ["No extra shot", "One extra shot", "Two extra shots"]
            ]
        },

        "caramel-macchiato": {
            titles: [
                "Choose your size",
                "Choose your milk",
                "Choose your caramel"
            ],
            choices: [
                ["Small", "Medium", "Large"],
                ["Regular", "Oat", "Almond"],
                ["Light caramel", "Regular caramel", "Extra caramel"]
            ]
        },

        "flat-white": {
            titles: [
                "Choose your size",
                "Choose your milk",
                "Choose your shot"
            ],
            choices: [
                ["Small", "Medium", "Large"],
                ["Regular", "Oat", "Almond"],
                ["Single shot", "Double shot", "Triple shot"]
            ]
        },

        "cold-brew": {
            titles: [
                "Choose your size",
                "Choose your ice level",
                "Choose your sweetness"
            ],
            choices: [
                ["Small", "Medium", "Large"],
                ["Less ice", "Regular ice", "Extra ice"],
                ["No sugar", "Less sugar", "Regular sugar"]
            ]
        },

        "iced-mocha": {
            titles: [
                "Choose your size",
                "Choose your milk",
                "Choose your ice level"
            ],
            choices: [
                ["Small", "Medium", "Large"],
                ["Regular", "Oat", "Almond"],
                ["Less ice", "Regular ice", "Extra ice"]
            ]
        },

        "spanish-latte": {
            titles: [
                "Choose your size",
                "Choose your milk",
                "Choose your sweetness"
            ],
            choices: [
                ["Small", "Medium", "Large"],
                ["Regular", "Oat", "Almond"],
                ["Less sweet", "Regular", "Extra sweet"]
            ]
        },

        "hazelnut-latte": {
            titles: [
                "Choose your size",
                "Choose your milk",
                "Choose your hazelnut"
            ],
            choices: [
                ["Small", "Medium", "Large"],
                ["Regular", "Oat", "Almond"],
                ["Light hazelnut", "Regular hazelnut", "Extra hazelnut"]
            ]
        }

    };

    // ======================================
    // 21. ORIGINAL EXTRA PRICES
    // ======================================

    const extraPrices = {

        "Oat": 500,
        "Almond": 700,
        "Extra foam": 300,
        "Extra chocolate": 400,
        "Extra vanilla": 300,
        "Extra caramel": 300,
        "Extra hazelnut": 400,
        "Extra sweet": 200,
        "One extra shot": 500,
        "Two extra shots": 1000,
        "Double shot": 500,
        "Triple shot": 1000

    };

    // ======================================
    // 22. ORIGINAL DRINK SELECTION
    // ======================================

    let selectedValues = ["", "", ""];

    // ======================================
    // 23. ORIGINAL DRINK PRICE CALCULATION
    // ======================================

    function calculateUnitPrice() {

        let total = drink.price;

        const firstChoice = selectedValues[0];

        if (drink.sizes[firstChoice] !== undefined) {

            total = drink.sizes[firstChoice];

        }

        selectedValues.forEach((option, index) => {

            if (index === 0) return;

            total += extraPrices[option] || 0;

        });

        return total;

    }

    function updateOriginalDrinkPrice() {

        const unitPrice = calculateUnitPrice();

        drinkPrice.textContent =
            formatPrice(unitPrice * quantity);

    }

    refreshDisplayedPrice =
        updateOriginalDrinkPrice;

    // ======================================
    // 24. CREATE ORIGINAL OPTION BUTTONS
    // ======================================

    function createButtons(
        container,
        options,
        groupIndex
    ) {

        if (!container) return;

        container.innerHTML = "";

        options.forEach(option => {

            const button =
                document.createElement("button");

            button.type = "button";

            if (
                groupIndex === 0 &&
                drink.sizes[option] !== undefined
            ) {

                button.textContent =
                    option +
                    " - " +
                    formatPrice(drink.sizes[option]);

            } else {

                const extraCharge =
                    extraPrices[option] || 0;

                if (extraCharge > 0) {

                    button.textContent =
                        option +
                        " +₦" +
                        extraCharge.toLocaleString("en-NG");

                } else {

                    button.textContent =
                        option + " (Included)";

                }

            }

            button.addEventListener(
                "click",
                () => {

                    const alreadySelected =
                        button.classList.contains("selected");

                    container
                        .querySelectorAll("button")
                        .forEach(btn => {

                            btn.classList.remove("selected");

                        });

                    if (alreadySelected) {

                        selectedValues[groupIndex] = "";

                    } else {

                        button.classList.add("selected");

                        selectedValues[groupIndex] = option;

                    }

                    refreshDisplayedPrice();

                }
            );

            container.appendChild(button);

        });

    }

    // ======================================
    // 25. DISPLAY ORIGINAL CUSTOMISATIONS
    // ======================================

    const selectedOptions =
        customOptions[selectedDrink];

    if (selectedOptions) {

        if (optionTitle1) {
            optionTitle1.textContent =
                selectedOptions.titles[0];
        }

        if (optionTitle2) {
            optionTitle2.textContent =
                selectedOptions.titles[1];
        }

        if (optionTitle3) {
            optionTitle3.textContent =
                selectedOptions.titles[2];
        }

        createButtons(
            optionChoices1,
            selectedOptions.choices[0],
            0
        );

        createButtons(
            optionChoices2,
            selectedOptions.choices[1],
            1
        );

        createButtons(
            optionChoices3,
            selectedOptions.choices[2],
            2
        );

        // ======================================
        // 26. DEFAULT OPTIONS
        // ======================================

        function selectDefault(
            container,
            groupIndex,
            options
        ) {

            let defaultOption = options.find(option =>

                option === "Medium" ||
                option === "Double" ||
                option === "Regular" ||
                option.startsWith("Regular ") ||
                option === "No extra shot" ||
                option === "No sugar" ||
                option === "Single shot"

            );

            if (!defaultOption) {

                defaultOption = options[0];

            }

            selectedValues[groupIndex] =
                defaultOption;

            if (!container) return;

            const buttons =
                container.querySelectorAll("button");

            buttons.forEach(button => {

                const buttonOption =
                    button.textContent
                        .replace(/\s+-\s+₦[\d,]+$/, "")
                        .replace(/\s+\(Included\)$/, "")
                        .replace(/\s+\+₦[\d,]+$/, "");

                if (buttonOption === defaultOption) {

                    button.classList.add("selected");

                }

            });

        }

        selectDefault(
            optionChoices1,
            0,
            selectedOptions.choices[0]
        );

        selectDefault(
            optionChoices2,
            1,
            selectedOptions.choices[1]
        );

        selectDefault(
            optionChoices3,
            2,
            selectedOptions.choices[2]
        );

    }

    // ======================================
    // 27. INITIAL ORIGINAL DRINK PRICE
    // ======================================

    refreshDisplayedPrice();

    // ======================================
    // 28. ADD ORIGINAL DRINK TO CART
    // ======================================

    addToCart.addEventListener(
        "click",
        () => {

            const unitPrice =
                calculateUnitPrice();

            const cartItem = {

                id: Date.now(),

                drink: drink.name,

                name: drink.name,

                image: drink.image,

                options: [...selectedValues],

                quantity,

                price: unitPrice,

                total: unitPrice * quantity

            };

            addCartItem(cartItem);

        }
    );

});
