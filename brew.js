
// ==========================================
// CAFE CUSTOMISER
// CUSTOMER HOMEPAGE JAVASCRIPT
// ==========================================


// ==========================================
// 1. LOAD SAVED BUSINESS SETTINGS
// ==========================================

async function getCafeSettings() {

    try {

        const connection = window.CafeConnection;

        if (connection && typeof connection.getSettings === "function") {

            const settings = await connection.getSettings();

            return settings && typeof settings === "object"
                ? settings
                : {};

        }

        // Compatibility fallback for older saved websites.

        const saved = localStorage.getItem("cafeSettingsDraft");

        return saved ? JSON.parse(saved) : {};

    } catch (error) {

        console.error("Settings could not be loaded:", error);

        return {};

    }

}


// ==========================================
// 2. LOAD SAVED PRODUCTS
// ==========================================

async function getCafeProducts() {

    try {

        const connection = window.CafeConnection;

        if (connection && typeof connection.getProducts === "function") {

            const products = await connection.getProducts();

            return Array.isArray(products) ? products : [];

        }

        // Compatibility fallback for older saved websites.

        const saved = localStorage.getItem("cafeProductsDraft");

        const products = saved ? JSON.parse(saved) : [];

        return Array.isArray(products) ? products : [];

    } catch (error) {

        console.error("Products could not be loaded:", error);

        return [];

    }

}


// ==========================================
// 3. UPDATE HOMEPAGE TEXT
// ==========================================

function updateText(selector, value) {

    const element = document.querySelector(selector);

    if (
        element &&
        typeof value === "string" &&
        value.trim()
    ) {

        element.textContent = value.trim();

    }

}


// ==========================================
// 4. BUSINESS INFORMATION
// ==========================================

function applyBusinessInformation(settings) {

    const name = settings.businessName?.trim();

    const logo = settings.businessLogo;

    const heading = document.getElementById("siteBusinessName");

    const footerName = document.getElementById("footerBusinessName");


    if (name) {

        if (heading) heading.textContent = name;

        if (footerName) footerName.textContent = name;

        document.title = name;

    }


    // BUSINESS LOGO

    if (heading && logo) {

        const existingLogo = heading.querySelector(".business-logo");

        if (existingLogo) existingLogo.remove();

        const logoImage = document.createElement("img");

        logoImage.className = "business-logo";

        logoImage.src = logo;

        logoImage.alt = name ? name + " logo" : "Business logo";

        logoImage.style.width = "45px";

        logoImage.style.height = "45px";

        logoImage.style.objectFit = "contain";

        logoImage.style.verticalAlign = "middle";

        logoImage.style.marginRight = "10px";

        heading.prepend(logoImage);

    }


    // TAGLINE

    updateText("#footerTagline", settings.tagline);


    // COPYRIGHT

    const copyright = document.getElementById("copyrightText");

    if (copyright && name) {

        copyright.textContent =
            "© " + new Date().getFullYear() +
            " " + name +
            ". All rights reserved.";

    }


    // EMAIL

    const emailLink = document.getElementById("businessEmailLink");

    if (emailLink && settings.businessEmail) {

        emailLink.textContent = settings.businessEmail;

        emailLink.href = "mailto:" + settings.businessEmail;

    }


    // PHONE

    const phoneLink = document.getElementById("businessPhoneLink");

    if (phoneLink && settings.businessPhone) {

        phoneLink.textContent = settings.businessPhone;

        phoneLink.href =
            "tel:" + settings.businessPhone.replace(/\s/g, "");

    }


    // ADDRESS

    const addressCard = document.getElementById("businessAddressCard");

    const addressText = document.getElementById("businessAddressText");

    if (addressCard && addressText && settings.businessAddress) {

        addressText.textContent = settings.businessAddress;

        addressCard.hidden = false;

    }


    // INSTAGRAM

    const instagramLink =
        document.getElementById("businessInstagramLink");

    if (instagramLink && settings.instagramLink) {

        instagramLink.href = settings.instagramLink;

    }

}


// ==========================================
// 5. HOMEPAGE CONTENT
// ==========================================

function applyHomepageContent(settings) {

    // HERO SECTION

    updateText(".hero-content span", settings.heroLabel);

    updateText(".hero-content h2", settings.heroHeading);

    const heroHeading = document.querySelector(".hero-content h2");

    if (heroHeading && settings.heroHeading) {

        heroHeading.style.whiteSpace = "pre-line";

    }

    updateText(".hero-content p", settings.heroDescription);


    const heroImage = document.querySelector(".hero-image img");

    if (heroImage && settings.heroImage) {

        heroImage.src = settings.heroImage;

        heroImage.alt = settings.businessName
            ? settings.businessName + " homepage image"
            : "Business homepage image";

    }


    // ABOUT SECTION

    updateText(".about-heading p", settings.aboutDescription);

    updateText(
        ".about-card:nth-child(1) h3",
        settings.aboutCard1Title
    );

    updateText(
        ".about-card:nth-child(1) p",
        settings.aboutCard1Description
    );

    updateText(
        ".about-card:nth-child(2) h3",
        settings.aboutCard2Title
    );

    updateText(
        ".about-card:nth-child(2) p",
        settings.aboutCard2Description
    );


    // MENU SECTION

    updateText(".menu-heading > h2", settings.menuHeading);

    updateText(".menu-heading > p", settings.menuDescription);


    // CONTACT BANNER

    updateText(".contact-text h2", settings.bannerHeading);

    updateText(".contact-text p", settings.bannerDescription);


    // CONTACT SECTION

    updateText(".contact-heading h2", settings.contactHeading);

    updateText(
        ".contact-details .contact-card:nth-child(1) h3",
        settings.emailCardTitle
    );

    updateText(
        ".contact-details .contact-card:nth-child(2) h3",
        settings.phoneCardTitle
    );

}


// ==========================================
// 6. DYNAMIC MENU
// ==========================================

function renderDynamicMenu(products) {

    const menuContainer = document.getElementById("menuCards");

    if (!menuContainer) {

        console.error("Menu container was not found.");

        return;

    }


    menuContainer.replaceChildren();


    // NO PRODUCTS

    if (!products.length) {

        const emptyMessage = document.createElement("div");

        emptyMessage.className = "menu-empty-state";

        emptyMessage.style.textAlign = "center";

        emptyMessage.style.width = "100%";

        emptyMessage.style.padding = "45px 20px";

        emptyMessage.style.gridColumn = "1 / -1";


        const heading = document.createElement("h3");

        heading.textContent = "Our menu is coming soon!";

        heading.style.marginBottom = "12px";


        const description = document.createElement("p");

        description.textContent =
            "We're preparing something special. Please check back soon.";


        emptyMessage.appendChild(heading);

        emptyMessage.appendChild(description);

        menuContainer.appendChild(emptyMessage);

        return;

    }


    // DISPLAY PRODUCTS

    products.forEach(product => {

        const card = document.createElement("a");

        card.className = "menu-card";

        card.href =
            "drink-details.html?product=" +
            encodeURIComponent(product.id ?? "");


        const image = document.createElement("img");

        image.src = product.image || "";

        image.alt = product.name || "Product";

        image.loading = "lazy";

        image.onerror = function() {

            this.style.display = "none";

        };


        const info = document.createElement("div");

        info.className = "menu-info";


        const name = document.createElement("h3");

        name.textContent = product.name || "Unnamed product";


        const details = document.createElement("span");

        details.textContent = "View details →";


        info.appendChild(name);

        info.appendChild(details);

        card.appendChild(image);

        card.appendChild(info);

        menuContainer.appendChild(card);

    });


    console.log("Loaded products:", products.length);

}


// ==========================================
// 7. CUSTOMER GREETING
// ==========================================

async function loadCustomerGreeting(settings) {

    const welcomeName = document.getElementById("welcomeName");

    const welcomeHeading =
        document.querySelector(".welcome-section h2");


    if (!welcomeName || !welcomeHeading) return;


    // NO HARDCODED SUPABASE CREDENTIALS.

    const supabaseURL = settings.supabaseUrl;

    const supabaseKey = settings.supabasePublishableKey;


    if (!supabaseURL || !supabaseKey || !window.supabase) {

        welcomeHeading.textContent =
            "Welcome to " + (settings.businessName || "our business") + ".";

        return;

    }


    try {

        const client = window.supabase.createClient(
            supabaseURL,
            supabaseKey
        );


        const {
            data: { user },
            error
        } = await client.auth.getUser();


        if (error) {

            console.error("Could not get customer:", error);

        }


        if (user) {

            welcomeName.textContent =
                user.user_metadata?.full_name || "there";

        } else {

            welcomeHeading.textContent =
                "Welcome to " +
                (settings.businessName || "our business") +
                ".";

        }

    } catch (error) {

        console.error("Customer greeting error:", error);

    }

}


// ==========================================
// 8. CONTACT FORM
// EMAILJS REMOVED COMPLETELY
// ==========================================

function setupContactForm() {

    const form = document.querySelector(".contact-form");

    if (!form) return;


    form.addEventListener("submit", function(event) {

        event.preventDefault();

        alert(
            "Our online messaging service is not available yet. " +
            "Please contact the business using the email or phone number provided."
        );

    });

}


// ==========================================
// 9. START HOMEPAGE
// ==========================================

async function startHomepage() {

    console.log("Café homepage is starting.");


    try {

        // INITIALISE THE SHARED CONNECTION

        const connection = window.CafeConnection;

        if (
            connection &&
            typeof connection.initialize === "function"
        ) {

            await connection.initialize();

        }


        // LOAD SAVED DATA

        const [settings, products] = await Promise.all([

            getCafeSettings(),

            getCafeProducts()

        ]);


        console.log("Business settings loaded:", settings);

        console.log("Products loaded:", products.length);


        // APPLY BUSINESS INFORMATION

        applyBusinessInformation(settings);


        // APPLY HOMEPAGE CONTENT

        applyHomepageContent(settings);


        // DISPLAY PRODUCTS

        renderDynamicMenu(products);


        // CUSTOMER GREETING

        await loadCustomerGreeting(settings);


        // CONTACT FORM

        setupContactForm();


        console.log("Café homepage loaded successfully.");

    } catch (error) {

        console.error("Homepage loading failed:", error);

    }

}


// ==========================================
// 10. WAIT FOR PAGE TO LOAD
// ==========================================

if (document.readyState === "loading") {

    document.addEventListener(
        "DOMContentLoaded",
        startHomepage
    );

} else {

    startHomepage();

}
