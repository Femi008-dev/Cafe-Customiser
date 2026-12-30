
// ==========================================
// BREW & CO. CAFÉ TEMPLATE
// HOMEPAGE JAVASCRIPT
// ==========================================


// ==========================================
// 1. DEFAULT SERVICE SETTINGS
// ==========================================

const DEFAULT_SUPABASE_URL =
    "https://xezckwugiwprkmvllpgs.supabase.co";

const DEFAULT_SUPABASE_KEY =
    "sb_publishable_U6QYIBt8WgMMib1EsUlYiA_dr8fkhFu";

const DEFAULT_EMAILJS_PUBLIC_KEY =
    "l6ig6OD59Qq8rt1dF";

const DEFAULT_EMAILJS_SERVICE_ID =
    "service_5ifng7h";

const DEFAULT_EMAILJS_TEMPLATE_ID =
    "template_4yy39t8";


// ==========================================
// 2. READ SAVED SETTINGS
// ==========================================

function getCafeSettings() {

    try {

        return JSON.parse(
            localStorage.getItem("cafeSettingsDraft")
        ) || {};

    } catch (error) {

        console.error("Settings could not be read:", error);

        return {};

    }

}


// ==========================================
// 3. READ SAVED PRODUCTS
// ==========================================

function getCafeProducts() {

    try {

        const savedProducts = JSON.parse(
            localStorage.getItem("cafeProductsDraft")
        );

        return Array.isArray(savedProducts)
            ? savedProducts
            : [];

    } catch (error) {

        console.error("Products could not be read:", error);

        return [];

    }

}


// ==========================================
// 4. UPDATE HOMEPAGE TEXT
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
// 5. BUSINESS NAME, LOGO AND CONTACT DETAILS
// ==========================================

function applyBusinessInformation(settings) {

    const name = settings.businessName?.trim();

    const logo = settings.businessLogo;

    const heading =
        document.getElementById("siteBusinessName");

    const footerName =
        document.getElementById("footerBusinessName");


    if (name) {

        if (heading) {

            heading.textContent = name;

        }

        if (footerName) {

            footerName.textContent = name;

        }

        document.title = name;

    }


    // BUSINESS LOGO

    if (heading && logo) {

        const logoImage = document.createElement("img");

        logoImage.src = logo;

        logoImage.alt = name
            ? name + " logo"
            : "Business logo";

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

    const copyright =
        document.getElementById("copyrightText");

    if (copyright && name) {

        copyright.textContent =
            "© " +
            new Date().getFullYear() +
            " " +
            name +
            ". All rights reserved.";

    }


    // EMAIL

    const emailLink =
        document.getElementById("businessEmailLink");

    if (emailLink && settings.businessEmail) {

        emailLink.textContent = settings.businessEmail;

        emailLink.href =
            "mailto:" + settings.businessEmail;

    }


    // PHONE

    const phoneLink =
        document.getElementById("businessPhoneLink");

    if (phoneLink && settings.businessPhone) {

        phoneLink.textContent = settings.businessPhone;

        phoneLink.href =
            "tel:" + settings.businessPhone.replace(/\s/g, "");

    }


    // ADDRESS

    const addressCard =
        document.getElementById("businessAddressCard");

    const addressText =
        document.getElementById("businessAddressText");

    if (
        addressCard &&
        addressText &&
        settings.businessAddress
    ) {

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
// 6. HOMEPAGE CONTENT
// ==========================================

function applyHomepageContent(settings) {


    // HERO SECTION

    updateText(".hero-content span", settings.heroLabel);

    updateText(".hero-content h2", settings.heroHeading);

    const heroHeading =
        document.querySelector(".hero-content h2");

    if (heroHeading && settings.heroHeading) {

        heroHeading.style.whiteSpace = "pre-line";

    }

    updateText(".hero-content p", settings.heroDescription);


    const heroImage =
        document.querySelector(".hero-image img");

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
// 7. DYNAMIC MENU
// ==========================================

function renderDynamicMenu() {

    const menuContainer =
        document.getElementById("menuCards");

    if (!menuContainer) {

        console.error("Menu container was not found.");

        return;

    }


    // GET SAVED PRODUCTS

    const products = getCafeProducts();


    // CLEAR THE MENU FIRST

    menuContainer.replaceChildren();


    // ======================================
    // NO PRODUCTS: SHOW COMING SOON MESSAGE
    // ======================================

    if (products.length === 0) {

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


        console.log("No products have been added yet.");

        return;

    }


    // ======================================
    // PRODUCTS EXIST: DISPLAY ALL OF THEM
    // ======================================

    products.forEach(product => {

        const card = document.createElement("a");

        card.className = "menu-card";


        // PRODUCT LINK

        card.href =
            "drink-details.html?product=" +
            encodeURIComponent(product.id ?? "");


        // PRODUCT IMAGE

        const image = document.createElement("img");

        image.src = product.image || "";

        image.alt = product.name || "Product";

        image.loading = "lazy";

        image.onerror = function() {

            this.style.display = "none";

        };


        // PRODUCT INFORMATION

        const info = document.createElement("div");

        info.className = "menu-info";


        const name = document.createElement("h3");

        name.textContent =
            product.name || "Unnamed product";


        const details = document.createElement("span");

        details.textContent = "View details →";


        // BUILD PRODUCT CARD

        info.appendChild(name);

        info.appendChild(details);

        card.appendChild(image);

        card.appendChild(info);


        // ADD TO HOMEPAGE

        menuContainer.appendChild(card);

    });


    console.log(
        "Café menu successfully loaded:",
        products.length,
        "products"
    );

}


// ==========================================
// 8. SUPABASE CUSTOMER GREETING
// ==========================================

async function loadCustomerGreeting(settings) {

    const welcomeName =
        document.getElementById("welcomeName");

    const welcomeHeading =
        document.querySelector(".welcome-section h2");


    if (!welcomeName || !welcomeHeading) return;


    const supabaseURL =
        settings.supabaseUrl || DEFAULT_SUPABASE_URL;

    const supabaseKey =
        settings.supabasePublishableKey || DEFAULT_SUPABASE_KEY;


    if (
        !window.supabase ||
        !supabaseURL ||
        !supabaseKey
    ) {

        return;

    }


    try {

        const client = window.supabase.createClient(
            supabaseURL,
            supabaseKey
        );


        const { data: { user }, error } =
            await client.auth.getUser();


        if (error) {

            console.error("Could not get user:", error);

        }


        if (user) {

            welcomeName.textContent =
                user.user_metadata?.full_name || "there";

        } else {

            welcomeHeading.textContent =
                "Welcome to " +
                (settings.businessName || "Brew & Co.") +
                ".";

        }


    } catch (error) {

        console.error("Customer greeting error:", error);

    }

}


// ==========================================
// 9. EMAILJS CONTACT FORM
// ==========================================

function setupContactForm(settings) {

    const form =
        document.querySelector(".contact-form");

    const successPopup =
        document.getElementById("successPopup");

    const closePopup =
        document.getElementById("closePopup");


    if (!form || !successPopup || !closePopup) {

        return;

    }


    const publicKey =
        settings.emailjsPublicKey ||
        DEFAULT_EMAILJS_PUBLIC_KEY;

    const serviceID =
        settings.emailjsServiceId ||
        DEFAULT_EMAILJS_SERVICE_ID;

    const templateID =
        settings.emailjsTemplateId ||
        DEFAULT_EMAILJS_TEMPLATE_ID;


    if (!window.emailjs) {

        console.error("EmailJS has not loaded.");

        return;

    }


    emailjs.init({

        publicKey: publicKey

    });


    form.addEventListener("submit", function(event) {

        event.preventDefault();


        emailjs.sendForm(
            serviceID,
            templateID,
            form

        ).then(() => {

            successPopup.style.display = "flex";

            form.reset();

        }).catch(error => {

            console.error("EmailJS error:", error);

            alert(
                "Message could not be sent. Please try again."
            );

        });

    });


    closePopup.addEventListener("click", () => {

        successPopup.style.display = "none";

    });

}


// ==========================================
// 10. START HOMEPAGE
// ==========================================

function startHomepage() {

    console.log("Brew homepage is running.");


    // LOAD SETTINGS

    const settings = getCafeSettings();


    console.log("Loaded café settings:", settings);


    // APPLY BUSINESS INFORMATION

    applyBusinessInformation(settings);


    // APPLY HOMEPAGE CONTENT

    applyHomepageContent(settings);


    // LOAD PRODUCTS OR EMPTY MENU MESSAGE

    renderDynamicMenu();


    // LOAD CUSTOMER GREETING

    loadCustomerGreeting(settings);


    // SET UP CONTACT FORM

    setupContactForm(settings);

}


// ==========================================
// 11. WAIT FOR PAGE TO LOAD
// ==========================================

if (document.readyState === "loading") {

    document.addEventListener(
        "DOMContentLoaded",
        startHomepage
    );

} else {

    startHomepage();

}
