
document.addEventListener("DOMContentLoaded", async () => {

    "use strict";

    // ==========================================
    // 1. STORAGE AND INITIAL SETTINGS
    // ==========================================

    const SETTINGS_KEY = "cafeSettingsDraft";
    const PRODUCTS_KEY = "cafeProductsDraft";
    const SERVICE_SETTINGS_KEY = "cafeServiceSettingsDraft";

    const connection = window.CafeConnection;

    if (!connection) {
        alert("The website connection system could not load. Please check cafe-config.js and cafe-connection.js.");
        return;
    }

    function getElement(id) {
        return document.getElementById(id);
    }

    function getValue(id) {
        const element = getElement(id);
        return element ? element.value.trim() : "";
    }

    function setValue(id, value) {
        const element = getElement(id);

        if (element) {
            element.value = value ?? "";
        }
    }

    function showMessage(element, message, color) {
        if (!element) return;

        element.textContent = message;

        if (color) {
            element.style.color = color;
        }
    }

    function formatMoney(amount) {
        return "₦" + Number(amount || 0).toLocaleString("en-NG");
    }

    function makeId() {
        return (
            Date.now().toString() +
            Math.random().toString(16).slice(2)
        );
    }

    function validPrice(value) {
        return (
            value !== "" &&
            Number.isFinite(Number(value)) &&
            Number(value) > 0
        );
    }

    function readServiceDraft() {
        try {
            return JSON.parse(
                localStorage.getItem(SERVICE_SETTINGS_KEY) || "{}"
            );
        } catch (error) {
            console.error("Could not read service settings:", error);
            return {};
        }
    }

    function saveServiceDraft(data) {
        localStorage.setItem(
            SERVICE_SETTINGS_KEY,
            JSON.stringify(data)
        );
    }

    // ==========================================
    // 2. LOAD SETTINGS AND PRODUCTS
    // ==========================================

    let settings = {};
    let products = [];

    try {
        settings = await connection.getSettings() || {};
        products = await connection.getProducts() || [];
    } catch (error) {
        console.error("Could not load saved data:", error);

        alert(
            "Your saved settings could not be loaded. " +
            "Please check your connection and try again."
        );

        return;
    }

    if (!Array.isArray(products)) {
        products = [];
    }

    let uploadedLogo = settings.businessLogo || "";
    let uploadedHeroImage = settings.heroImage || "";
    let uploadedProductImage = "";
    let editingProductId = null;

    // ==========================================
    // 3. BUSINESS INFORMATION
    // ==========================================

    const businessName = getElement("businessName");
    const businessType = getElement("businessType");
    const tagline = getElement("tagline");

    const businessLogo = getElement("businessLogo");
    const logoPreview = getElement("logoPreview");
    const logoPlaceholder = getElement("logoPlaceholder");

    const businessEmail = getElement("businessEmail");
    const businessPhone = getElement("businessPhone");
    const instagramLink = getElement("instagramLink");
    const businessAddress = getElement("businessAddress");

    const deliveryFee = getElement("deliveryFee");

    const saveSettingsBtn = getElement("saveSettingsBtn");
    const saveMessage = getElement("saveMessage");

    // ==========================================
    // 4. REWARDS PROGRAMME ELEMENTS
    // ==========================================

    const rewardsEnabled = getElement("rewardsEnabled");
    const rewardsOptions = getElement("rewardsOptions");

    const rewardProgramName = getElement("rewardProgramName");
    const rewardStampTarget = getElement("rewardStampTarget");
    const rewardItemName = getElement("rewardItemName");
    const rewardDisplayName = getElement("rewardDisplayName");
    const rewardDescription = getElement("rewardDescription");
    const rewardRules = getElement("rewardRules");

    // ==========================================
    // 5. RESTORE REWARDS SETTINGS
    // ==========================================

    function restoreRewardsSettings() {

        const enabled = settings.rewardsEnabled === true;

        if (rewardsEnabled) {
            rewardsEnabled.value = String(enabled);
        }

        setValue(
            "rewardProgramName",
            settings.rewardProgramName || "Loyalty Rewards"
        );

        setValue(
            "rewardStampTarget",
            settings.rewardStampTarget ?? 10
        );

        setValue("rewardItemName", settings.rewardItemName || "");
        setValue("rewardDisplayName", settings.rewardDisplayName || "");
        setValue("rewardDescription", settings.rewardDescription || "");
        setValue("rewardRules", settings.rewardRules || "");

        updateRewardsVisibility();
    }

    // ==========================================
    // 6. SHOW OR HIDE REWARDS OPTIONS
    // ==========================================

    function updateRewardsVisibility() {

        if (!rewardsEnabled || !rewardsOptions) return;

        rewardsOptions.hidden = rewardsEnabled.value !== "true";
    }

    if (rewardsEnabled) {
        rewardsEnabled.addEventListener("change", updateRewardsVisibility);
    }

    // ==========================================
    // 7. SERVICE CONNECTION ELEMENTS
    // ==========================================

    const supabaseUrl = getElement("supabaseUrl");
    const supabasePublishableKey = getElement("supabasePublishableKey");

    // This field is deliberately NOT saved in localStorage.
    const supabaseSecretKey = getElement("supabaseSecretKey");

    const emailjsPublicKey = getElement("emailjsPublicKey");
    const emailjsServiceId = getElement("emailjsServiceId");
    const emailjsTemplateId = getElement("emailjsTemplateId");

    const saveServiceSettingsBtn = getElement("saveServiceSettingsBtn");
    const serviceSaveMessage = getElement("serviceSaveMessage");

    function getServiceSettings() {
        return {
            supabaseUrl: getValue("supabaseUrl"),
            supabasePublishableKey: getValue("supabasePublishableKey"),
            emailjsPublicKey: getValue("emailjsPublicKey"),
            emailjsServiceId: getValue("emailjsServiceId"),
            emailjsTemplateId: getValue("emailjsTemplateId")
        };
    }

    function restoreServiceSettings() {

        const serviceDraft = readServiceDraft();

        setValue("supabaseUrl", serviceDraft.supabaseUrl);
        setValue("supabasePublishableKey", serviceDraft.supabasePublishableKey);

        setValue("emailjsPublicKey", serviceDraft.emailjsPublicKey);
        setValue("emailjsServiceId", serviceDraft.emailjsServiceId);
        setValue("emailjsTemplateId", serviceDraft.emailjsTemplateId);

        // Never restore a Secret Key from browser storage.
        if (supabaseSecretKey) {
            supabaseSecretKey.value = "";
        }
    }

    // ==========================================
    // 8. HOMEPAGE CONTENT
    // ==========================================

    const homepageFields = [
        "heroLabel",
        "heroHeading",
        "heroDescription",
        "aboutDescription",
        "aboutCard1Title",
        "aboutCard1Description",
        "aboutCard2Title",
        "aboutCard2Description",
        "menuHeading",
        "menuDescription",
        "bannerHeading",
        "bannerDescription",
        "contactHeading",
        "emailCardTitle",
        "phoneCardTitle"
    ];

    function restoreHomepageFields() {
        homepageFields.forEach(id => {
            setValue(id, settings[id]);
        });
    }

    // ==========================================
    // 9. IMAGE FILE READER
    // ==========================================

    function handleImageUpload(input, callback, maxSize, errorMessage) {

        if (!input) return;

        input.addEventListener("change", function () {

            const file = this.files[0];

            if (!file) return;

            if (!file.type.startsWith("image/")) {
                alert("Please choose a valid image.");
                this.value = "";
                return;
            }

            if (file.size > maxSize) {
                alert(errorMessage);
                this.value = "";
                return;
            }

            const reader = new FileReader();

            reader.onload = event => {
                callback(event.target.result);
            };

            reader.onerror = () => {
                alert("The image could not be loaded. Please try again.");
            };

            reader.readAsDataURL(file);
        });
    }

    // ==========================================
    // 10. HERO IMAGE
    // ==========================================

    const heroImage = getElement("heroImage");
    const heroImagePreview = getElement("heroImagePreview");

    function displayHeroImage(image) {

        if (!heroImagePreview) return;

        if (!image) {
            heroImagePreview.src = "";
            heroImagePreview.hidden = true;
            return;
        }

        heroImagePreview.src = image;
        heroImagePreview.hidden = false;
    }

    displayHeroImage(uploadedHeroImage);

    handleImageUpload(
        heroImage,
        image => {
            uploadedHeroImage = image;
            displayHeroImage(image);
        },
        1.5 * 1024 * 1024,
        "Your homepage image must be smaller than 1.5MB."
    );

    // ==========================================
    // 11. RESTORE BUSINESS INFORMATION
    // ==========================================

    setValue("businessName", settings.businessName);
    setValue("businessType", settings.businessType || "Coffee Shop");
    setValue("tagline", settings.tagline);

    setValue("businessEmail", settings.businessEmail);
    setValue("businessPhone", settings.businessPhone);
    setValue("instagramLink", settings.instagramLink);
    setValue("businessAddress", settings.businessAddress);

    setValue("deliveryFee", settings.deliveryFee ?? "");

    // ==========================================
    // 12. BUSINESS LOGO
    // ==========================================

    function displayLogo(image) {

        if (!logoPreview) return;

        if (!image) {
            logoPreview.style.display = "none";
            logoPreview.src = "";

            if (logoPlaceholder) {
                logoPlaceholder.style.display = "block";
            }

            return;
        }

        logoPreview.src = image;
        logoPreview.style.display = "block";

        if (logoPlaceholder) {
            logoPlaceholder.style.display = "none";
        }
    }

    displayLogo(uploadedLogo);

    handleImageUpload(
        businessLogo,
        image => {
            uploadedLogo = image;
            displayLogo(image);
        },
        1.5 * 1024 * 1024,
        "Your logo must be smaller than 1.5MB."
    );

    // ==========================================
    // 13. SAVE MAIN WEBSITE SETTINGS
    // ==========================================

    if (saveSettingsBtn) {

        saveSettingsBtn.addEventListener("click", async () => {

            if (!getValue("businessName")) {
                alert("Please enter your business name.");
                businessName?.focus();
                return;
            }

            const feeValue = getValue("deliveryFee");
            const feeAmount = feeValue === "" ? 0 : Number(feeValue);

            if (!Number.isFinite(feeAmount) || feeAmount < 0) {
                alert("Please enter a valid delivery fee.");
                deliveryFee?.focus();
                return;
            }

            const newSettings = {
                ...settings,

                businessName: getValue("businessName"),
                businessType: getValue("businessType") || "Other",
                tagline: getValue("tagline"),

                businessLogo: uploadedLogo,

                businessEmail: getValue("businessEmail"),
                businessPhone: getValue("businessPhone"),
                instagramLink: getValue("instagramLink"),
                businessAddress: getValue("businessAddress"),

                deliveryFee: feeAmount,
                heroImage: uploadedHeroImage,

                rewardsEnabled: rewardsEnabled?.value === "true",

                rewardProgramName:
                    getValue("rewardProgramName") || "Loyalty Rewards",

                rewardStampTarget:
                    Number(getValue("rewardStampTarget")) || 10,

                rewardItemName: getValue("rewardItemName"),
                rewardDisplayName: getValue("rewardDisplayName"),
                rewardDescription: getValue("rewardDescription"),
                rewardRules: getValue("rewardRules")
            };

            homepageFields.forEach(id => {
                newSettings[id] = getValue(id);
            });

            if (newSettings.rewardsEnabled) {

                const targetValue = getValue("rewardStampTarget");

                if (
                    targetValue === "" ||
                    !Number.isInteger(Number(targetValue)) ||
                    Number(targetValue) < 1 ||
                    Number(targetValue) > 100
                ) {
                    alert("Please enter a stamp target between 1 and 100.");
                    rewardStampTarget?.focus();
                    return;
                }

                if (!newSettings.rewardItemName) {
                    alert("Please enter the reward customers will receive.");
                    rewardItemName?.focus();
                    return;
                }

                if (!newSettings.rewardDisplayName) {
                    alert("Please enter a name to display for the reward.");
                    rewardDisplayName?.focus();
                    return;
                }
            }

            const originalText = saveSettingsBtn.textContent;

            saveSettingsBtn.disabled = true;
            saveSettingsBtn.textContent = "Saving...";

            try {

                await connection.saveSettings(newSettings);

                settings = newSettings;

                showMessage(
                    saveMessage,
                    "Settings saved successfully!",
                    "#477A45"
                );

                setTimeout(() => {
                    window.location.href = "home.html";
                }, 700);

            } catch (error) {

                console.error("Settings save failed:", error);

                alert(
                    "Your settings could not be saved. " +
                    "Please check your connection and try again."
                );

                saveSettingsBtn.disabled = false;
                saveSettingsBtn.textContent = originalText;
            }
        });
    }

    // 
    // ==========================================
    // 14. SAVE SERVICE SETTINGS
    // ==========================================

    if (saveServiceSettingsBtn) {

        saveServiceSettingsBtn.addEventListener("click", async () => {

            showMessage(serviceSaveMessage, "");

            const serviceSettings = getServiceSettings();
            const previousSettings = readServiceDraft();

            const secretKey = supabaseSecretKey
                ? supabaseSecretKey.value.trim()
                : "";

            const hasUrl = Boolean(serviceSettings.supabaseUrl);
            const hasPublishableKey = Boolean(
                serviceSettings.supabasePublishableKey
            );

            const hasEmailPublicKey = Boolean(
                serviceSettings.emailjsPublicKey
            );

            const hasEmailServiceId = Boolean(
                serviceSettings.emailjsServiceId
            );

            const hasEmailTemplateId = Boolean(
                serviceSettings.emailjsTemplateId
            );

            const hasEmailDetails =
                hasEmailPublicKey ||
                hasEmailServiceId ||
                hasEmailTemplateId;

            const hasAnyInput =
                hasUrl ||
                hasPublishableKey ||
                secretKey ||
                hasEmailDetails;

            if (!hasAnyInput && !Object.keys(previousSettings).length) {
                showMessage(
                    serviceSaveMessage,
                    "Please enter your Supabase or EmailJS connection details.",
                    "#B13D32"
                );
                return;
            }

            if (hasUrl !== hasPublishableKey) {
                showMessage(
                    serviceSaveMessage,
                    "Please enter both your Supabase Project URL and Publishable Key.",
                    "#B13D32"
                );
                return;
            }

            if (hasUrl) {
                try {
                    const parsedUrl = new URL(serviceSettings.supabaseUrl);

                    if (
                        parsedUrl.protocol !== "https:" ||
                        !parsedUrl.hostname.endsWith(".supabase.co")
                    ) {
                        throw new Error("Invalid URL");
                    }
                } catch (error) {
                    showMessage(
                        serviceSaveMessage,
                        "Please enter a valid Supabase Project URL.",
                        "#B13D32"
                    );
                    return;
                }
            }

            const emailFieldsCount = [
                hasEmailPublicKey,
                hasEmailServiceId,
                hasEmailTemplateId
            ].filter(Boolean).length;

            if (emailFieldsCount > 0 && emailFieldsCount < 3) {
                showMessage(
                    serviceSaveMessage,
                    "Please complete all three EmailJS fields.",
                    "#B13D32"
                );
                return;
            }

            const previousUrl = previousSettings.supabaseUrl || "";
            const previousKey =
                previousSettings.supabasePublishableKey || "";

            const connectionChanged =
                serviceSettings.supabaseUrl !== previousUrl ||
                serviceSettings.supabasePublishableKey !== previousKey;

            const wantsSupabaseConnection =
                hasUrl || hasPublishableKey || Boolean(secretKey);

            if (wantsSupabaseConnection && (!hasUrl || !hasPublishableKey)) {
                showMessage(
                    serviceSaveMessage,
                    "Enter your Supabase Project URL and Publishable Key.",
                    "#B13D32"
                );
                return;
            }

            if (
                wantsSupabaseConnection &&
                (connectionChanged || secretKey) &&
                !secretKey
            ) {
                showMessage(
                    serviceSaveMessage,
                    "Enter your Supabase Secret Key to connect or update this project.",
                    "#B13D32"
                );
                return;
            }

            if (secretKey && typeof connection.connectBuyerProject !== "function") {
                showMessage(
                    serviceSaveMessage,
                    "Your connection system needs updating before a project can be connected.",
                    "#B13D32"
                );
                return;
            }

            // Preserve existing Supabase details when the owner
            // is only updating EmailJS settings.
            const safeSettings = {
                supabaseUrl: hasUrl
                    ? serviceSettings.supabaseUrl
                    : previousUrl,

                supabasePublishableKey: hasPublishableKey
                    ? serviceSettings.supabasePublishableKey
                    : previousKey,

                emailjsPublicKey: serviceSettings.emailjsPublicKey,
                emailjsServiceId: serviceSettings.emailjsServiceId,
                emailjsTemplateId: serviceSettings.emailjsTemplateId
            };

            const originalText = saveServiceSettingsBtn.textContent;

            saveServiceSettingsBtn.disabled = true;
            saveServiceSettingsBtn.textContent = "Saving...";

            try {

                // CONNECT OR UPDATE THE BUYER PROJECT
                if (secretKey) {

                    const currentUser = await connection.getCurrentUser();

                    if (!currentUser) {
                        throw new Error(
                            "Please log in to your Café Customiser owner account first."
                        );
                    }

                    const result = await connection.connectBuyerProject({
                        supabaseUrl: safeSettings.supabaseUrl,
                        supabasePublishableKey:
                            safeSettings.supabasePublishableKey,
                        supabaseSecretKey: secretKey
                    });

                    if (!result || result.success !== true) {
                        throw new Error(
                            result?.message ||
                            "Your Supabase project could not be connected."
                        );
                    }
                }

                // SAVE ONLY NON-SECRET INFORMATION
                saveServiceDraft(safeSettings);

                if (supabaseSecretKey) {
                    supabaseSecretKey.value = "";
                }

                if (secretKey) {
                    showMessage(
                        serviceSaveMessage,
                        "Supabase project connected successfully. Your Secret Key was not saved in this browser.",
                        "#477A45"
                    );
                } else if (hasEmailDetails) {
                    showMessage(
                        serviceSaveMessage,
                        "Your EmailJS settings have been saved successfully.",
                        "#477A45"
                    );
                } else {
                    showMessage(
                        serviceSaveMessage,
                        "Your saved connection settings have been preserved.",
                        "#477A45"
                    );
                }

            } catch (error) {

                console.error("Service settings save failed:", error);

                showMessage(
                    serviceSaveMessage,
                    error.message ||
                    "Your connection details could not be saved.",
                    "#B13D32"
                );

            } finally {

                saveServiceSettingsBtn.disabled = false;
                saveServiceSettingsBtn.textContent = originalText;
            }
        });
    }


    // ==========================================
    // 15. PRODUCT MANAGER ELEMENTS
    // ==========================================

    const addProductBtn = getElement("addProductBtn");
    const productForm = getElement("productForm");
    const productFormTitle = getElement("productFormTitle");
    const productList = getElement("productList");

    const productName = getElement("productName");
    const productDescription = getElement("productDescription");

    const pricingType = getElement("pricingType");
    const fixedPrice = getElement("fixedPrice");

    const fixedPriceSection = getElement("fixedPriceSection");
    const sizePriceSection = getElement("sizePriceSection");

    const smallPrice = getElement("smallPrice");
    const mediumPrice = getElement("mediumPrice");
    const largePrice = getElement("largePrice");

    const productCategory = getElement("productCategory");
    const productImage = getElement("productImage");
    const productImagePreview = getElement("productImagePreview");

    const saveProductBtn = getElement("saveProductBtn");
    const cancelProductBtn = getElement("cancelProductBtn");

    const customisationGroupsContainer = getElement("customisationGroups");
    const addGroupButton = getElement("addCustomisationGroupBtn");

    // ==========================================
    // 16. PRICING TYPE DISPLAY
    // ==========================================

    function updatePricingDisplay() {

        const type = pricingType?.value || "fixed";

        if (fixedPriceSection) {
            fixedPriceSection.hidden = type !== "fixed";
        }

        if (sizePriceSection) {
            sizePriceSection.hidden = type !== "sizes";
        }
    }

    if (pricingType) {
        pricingType.addEventListener("change", updatePricingDisplay);
    }

    updatePricingDisplay();

    // ==========================================
    // 17. CUSTOMISATION BUILDER STYLES
    // ==========================================

    const customisationStyles = document.createElement("style");

    customisationStyles.textContent = `

        .customisation-builder {
            margin: 25px 0;
            padding: 20px;
            background: #FFFFFF;
            border: 1px solid #E5D7C5;
            border-radius: 12px;
        }

        .customisation-builder h3 {
            color: #713D25;
            font-size: 19px;
            margin-bottom: 8px;
        }

        .customisation-intro,
        .builder-intro {
            color: #806B5D;
            font-size: 13px;
            line-height: 1.6;
            margin-bottom: 18px;
        }

        .customisation-group {
            background: #FFFCF8;
            border: 1px solid #E5D7C5;
            border-radius: 10px;
            padding: 15px;
            margin-bottom: 15px;
        }

        .customisation-group-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 10px;
            margin-bottom: 15px;
        }

        .customisation-group-header strong {
            color: #493126;
            font-size: 14px;
        }

        .customisation-group input[type="text"],
        .customisation-option input[type="number"] {
            width: 100%;
            min-width: 0;
            padding: 11px;
            border: 1px solid #D2AD91;
            border-radius: 7px;
            background: white;
            color: #493126;
            font-family: inherit;
            font-size: 13px;
            box-sizing: border-box;
        }

        .customisation-option {
            display: grid;
            grid-template-columns: minmax(0, 1fr) 100px;
            gap: 10px;
            align-items: center;
            margin-top: 12px;
        }

        .customisation-option-footer {
            display: flex;
            justify-content: space-between;
            align-items: center;
            flex-wrap: wrap;
            gap: 10px;
            margin-top: 10px;
        }

        .customisation-free {
            display: flex;
            align-items: center;
            gap: 7px;
            color: #806B5D;
            font-size: 12px;
        }

        .customisation-free input {
            accent-color: #713D25;
        }

        .customisation-builder button {
            cursor: pointer;
            font-family: inherit;
            transition: .2s ease;
        }

        .customisation-add-option {
            border: 1px solid #D2AD91;
            background: transparent;
            color: #713D25;
            border-radius: 7px;
            padding: 9px 12px;
            font-size: 12px;
            font-weight: bold;
        }

        .customisation-add-group,
        .outline-action-btn {
            width: 100%;
            border: 1px dashed #A98569;
            background: transparent;
            color: #713D25;
            border-radius: 9px;
            padding: 13px;
            font-size: 13px;
            font-weight: bold;
        }

        .customisation-remove {
            border: none;
            background: transparent;
            color: #B13D32;
            font-size: 12px;
            padding: 7px;
        }

        .customisation-builder button:hover {
            opacity: .75;
        }

        .customisation-option input:disabled {
            background: #F1EAE3;
            color: #927B6B;
        }

        @media(max-width: 420px) {
            .customisation-builder {
                padding: 14px;
            }

            .customisation-option {
                grid-template-columns: minmax(0, 1fr) 85px;
                gap: 7px;
            }
        }

        .product-item-price {
            line-height: 1.6;
            overflow-wrap: anywhere;
        }

    `;

    document.head.appendChild(customisationStyles);

    // ==========================================
    // 18. CREATE CUSTOMISATION OPTION
    // ==========================================

    function createCustomisationOption(option = {}) {

        const wrapper = document.createElement("div");
        wrapper.className = "customisation-option-wrapper";

        const row = document.createElement("div");
        row.className = "customisation-option";

        const nameInput = document.createElement("input");
        nameInput.type = "text";
        nameInput.className = "customisation-option-name";
        nameInput.placeholder = "e.g. Chocolate frosting";
        nameInput.value = option.name || "";
        nameInput.setAttribute("aria-label", "Option name");

        const priceInput = document.createElement("input");
        priceInput.type = "number";
        priceInput.min = "0";
        priceInput.step = "1";
        priceInput.placeholder = "Extra price";
        priceInput.value = option.isFree ? "0" : (option.price ?? "");
        priceInput.setAttribute("aria-label", "Option price");

        row.appendChild(nameInput);
        row.appendChild(priceInput);

        const footer = document.createElement("div");
        footer.className = "customisation-option-footer";

        const freeLabel = document.createElement("label");
        freeLabel.className = "customisation-free";

        const freeCheckbox = document.createElement("input");
        freeCheckbox.type = "checkbox";
        freeCheckbox.checked = Boolean(option.isFree);

        const freeText = document.createElement("span");
        freeText.textContent = "Free option";

        freeLabel.appendChild(freeCheckbox);
        freeLabel.appendChild(freeText);

        const removeButton = document.createElement("button");
        removeButton.type = "button";
        removeButton.className = "customisation-remove";
        removeButton.textContent = "Remove option";

        footer.appendChild(freeLabel);
        footer.appendChild(removeButton);

        wrapper.appendChild(row);
        wrapper.appendChild(footer);

        freeCheckbox.addEventListener("change", () => {

            if (freeCheckbox.checked) {
                priceInput.value = "0";
                priceInput.disabled = true;
            } else {
                priceInput.disabled = false;
                priceInput.value = "";
            }
        });

        if (freeCheckbox.checked) {
            priceInput.disabled = true;
        }

        removeButton.addEventListener("click", () => {
            wrapper.remove();
        });

        return wrapper;
    }

    // ==========================================
    // 19. CREATE CUSTOMISATION GROUP
    // ==========================================

    function createCustomisationGroup(group = {}) {

        const card = document.createElement("div");
        card.className = "customisation-group";

        const header = document.createElement("div");
        header.className = "customisation-group-header";

        const heading = document.createElement("strong");
        heading.textContent = "Customisation Group";

        const removeGroup = document.createElement("button");
        removeGroup.type = "button";
        removeGroup.className = "customisation-remove";
        removeGroup.textContent = "Remove group";

        header.appendChild(heading);
        header.appendChild(removeGroup);

        const titleInput = document.createElement("input");
        titleInput.type = "text";
        titleInput.className = "customisation-group-title";
        titleInput.placeholder = "e.g. Choose your toppings";
        titleInput.value = group.title || "";
        titleInput.setAttribute("aria-label", "Customisation group name");

        const optionsContainer = document.createElement("div");
        optionsContainer.className = "customisation-options-list";

        const addOptionButton = document.createElement("button");
        addOptionButton.type = "button";
        addOptionButton.className = "customisation-add-option";
        addOptionButton.textContent = "+ Add Option";

        card.appendChild(header);
        card.appendChild(titleInput);
        card.appendChild(optionsContainer);
        card.appendChild(addOptionButton);

        const existingOptions = Array.isArray(group.options)
            ? group.options
            : [];

        if (existingOptions.length) {
            existingOptions.forEach(option => {
                optionsContainer.appendChild(createCustomisationOption(option));
            });
        } else {
            optionsContainer.appendChild(createCustomisationOption());
        }

        addOptionButton.addEventListener("click", () => {
            optionsContainer.appendChild(createCustomisationOption());
        });

        removeGroup.addEventListener("click", () => {
            card.remove();
        });

        return card;
    }

    // ==========================================
    // 20. ADD CUSTOMISATION GROUP
    // ==========================================

    if (addGroupButton && customisationGroupsContainer) {

        addGroupButton.addEventListener("click", () => {
            customisationGroupsContainer.appendChild(
                createCustomisationGroup()
            );
        });
    }

    // ==========================================
    // 21. READ CUSTOMISATION GROUPS
    // ==========================================

    function getCustomisationGroups() {

        const groups = [];

        if (!customisationGroupsContainer) {
            return groups;
        }

        const groupCards =
            customisationGroupsContainer.querySelectorAll(
                ".customisation-group"
            );

        for (const card of groupCards) {

            const titleInput = card.querySelector(
                ".customisation-group-title"
            );

            const title = titleInput.value.trim();

            const optionWrappers =
                card.querySelectorAll(".customisation-option-wrapper");

            const options = [];

            for (const wrapper of optionWrappers) {

                const nameInput = wrapper.querySelector(
                    ".customisation-option-name"
                );

                const priceInput = wrapper.querySelector(
                    'input[type="number"]'
                );

                const freeCheckbox = wrapper.querySelector(
                    'input[type="checkbox"]'
                );

                const name = nameInput.value.trim();
                const isFree = freeCheckbox.checked;

                if (!name && priceInput.value === "" && !isFree) {
                    continue;
                }

                if (!name) {
                    alert("Please enter a name for each customisation option.");
                    nameInput.focus();
                    return null;
                }

                const price = isFree ? 0 : Number(priceInput.value);

                if (
                    !isFree &&
                    (
                        priceInput.value === "" ||
                        !Number.isFinite(price) ||
                        price < 0
                    )
                ) {
                    alert("Please enter a valid option price or mark it as free.");
                    priceInput.focus();
                    return null;
                }

                options.push({
                    id: makeId(),
                    name,
                    price,
                    isFree
                });
            }

            if (!title && options.length === 0) {
                continue;
            }

            if (!title) {
                alert("Please give your customisation group a name.");
                titleInput.focus();
                return null;
            }

            if (options.length === 0) {
                alert("Please add at least one option to " + title + ".");
                return null;
            }

            groups.push({
                id: makeId(),
                title,
                options
            });
        }

        return groups;
    }

    // ==========================================
    // 22. PRODUCT IMAGE UPLOAD
    // ==========================================

    handleImageUpload(
        productImage,
        image => {

            uploadedProductImage = image;

            if (productImagePreview) {
                productImagePreview.src = image;
                productImagePreview.hidden = false;
            }
        },
        1.5 * 1024 * 1024,
        "Please choose an image smaller than 1.5MB."
    );

    // ==========================================
    // 23. RESET PRODUCT FORM
    // ==========================================

    function resetProductForm() {

        setValue("productName", "");
        setValue("productDescription", "");

        setValue("fixedPrice", "");
        setValue("smallPrice", "");
        setValue("mediumPrice", "");
        setValue("largePrice", "");

        setValue("pricingType", "fixed");
        setValue("productCategory", "");

        if (productImage) {
            productImage.value = "";
        }

        uploadedProductImage = "";

        if (productImagePreview) {
            productImagePreview.src = "";
            productImagePreview.hidden = true;
        }

        if (customisationGroupsContainer) {
            customisationGroupsContainer.innerHTML = "";
        }

        editingProductId = null;

        if (productFormTitle) {
            productFormTitle.textContent = "Add New Product";
        }

        if (saveProductBtn) {
            saveProductBtn.textContent = "Save Product";
        }

        updatePricingDisplay();
    }

    // ==========================================
    // 24. OPEN PRODUCT FORM
    // ==========================================

    if (addProductBtn && productForm) {

        addProductBtn.addEventListener("click", () => {

            resetProductForm();

            productForm.hidden = false;

            productForm.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });

            productName?.focus();
        });
    }

    // ==========================================
    // 25. CLOSE PRODUCT FORM
    // ==========================================

    if (cancelProductBtn && productForm) {

        cancelProductBtn.addEventListener("click", () => {

            resetProductForm();
            productForm.hidden = true;
        });
    }

    // ==========================================
    // 26. PRODUCT PRICE DISPLAY
    // ==========================================

    function getProductPriceDescription(product) {

        const type = product.pricingType ||
            (product.price ? "fixed" : "sizes");

        if (type === "fixed") {
            return formatMoney(product.price);
        }

        const prices = product.prices || {};

        const availablePrices = [
            prices.small,
            prices.medium,
            prices.large
        ].filter(price =>
            price !== undefined &&
            price !== null &&
            Number(price) > 0
        );

        if (!availablePrices.length) {
            return "No price set";
        }

        if (availablePrices.length === 1) {
            return formatMoney(availablePrices[0]);
        }

        return (
            formatMoney(Math.min(...availablePrices)) +
            " – " +
            formatMoney(Math.max(...availablePrices))
        );
    }

    // ==========================================
    // 27. RENDER PRODUCTS
    // ==========================================

    function renderProducts() {

        if (!productList) return;

        productList.innerHTML = "";

        if (!products.length) {

            const emptyMessage = document.createElement("p");

            emptyMessage.id = "emptyProductsMessage";
            emptyMessage.textContent =
                "You haven't added any products yet.";

            productList.appendChild(emptyMessage);

            return;
        }

        products.forEach(product => {

            const card = document.createElement("div");
            card.className = "product-item";

            const image = document.createElement("img");
            image.src = product.image || "";
            image.alt = product.name || "Product image";

            const details = document.createElement("div");
            details.className = "product-item-details";

            const name = document.createElement("h4");
            name.textContent = product.name || "Untitled product";

            const price = document.createElement("p");
            price.className = "product-item-price";
            price.textContent = getProductPriceDescription(product);

            const category = document.createElement("p");
            category.textContent = product.category || "";

            const groups = Array.isArray(product.customisations)
                ? product.customisations
                : [];

            const customisationInfo = document.createElement("p");

            customisationInfo.textContent =
                groups.length +
                (groups.length === 1
                    ? " customisation group"
                    : " customisation groups");

            const editButton = document.createElement("button");
            editButton.type = "button";
            editButton.textContent = "Edit";

            const deleteButton = document.createElement("button");
            deleteButton.type = "button";
            deleteButton.textContent = "Delete";

            editButton.addEventListener("click", () => {
                editProduct(product.id);
            });

            deleteButton.addEventListener("click", () => {
                deleteProduct(product.id);
            });

            details.appendChild(name);
            details.appendChild(price);
            details.appendChild(category);
            details.appendChild(customisationInfo);
            details.appendChild(editButton);
            details.appendChild(deleteButton);

            card.appendChild(image);
            card.appendChild(details);

            productList.appendChild(card);
        });
    }

    // ==========================================
    // 28. GET EXISTING PRODUCT PRICE TYPE
    // ==========================================

    function getSavedPricingType(product) {

        if (product.pricingType) {
            return product.pricingType;
        }

        if (product.prices) {
            return "sizes";
        }

        if (product.price !== undefined) {
            return "fixed";
        }

        return "sizes";
    }

    // ==========================================
    // 29. SAVE NEW OR EDITED PRODUCT
    // ==========================================

    if (saveProductBtn) {

        saveProductBtn.addEventListener("click", async () => {

            const name = getValue("productName");
            const description = getValue("productDescription");
            const category = getValue("productCategory");

            if (!name) {
                alert("Please enter the product name.");
                productName?.focus();
                return;
            }

            if (!category) {
                alert("Please enter a product category.");
                productCategory?.focus();
                return;
            }

            const type = pricingType?.value || "fixed";

            let priceData = {};

            if (type === "fixed") {

                if (!validPrice(fixedPrice.value)) {
                    alert("Please enter a valid product price.");
                    fixedPrice?.focus();
                    return;
                }

                priceData = {
                    pricingType: "fixed",
                    price: Number(fixedPrice.value)
                };

            } else {

                const sizeValues = {
                    small: smallPrice?.value.trim() || "",
                    medium: mediumPrice?.value.trim() || "",
                    large: largePrice?.value.trim() || ""
                };

                const enteredSizes = Object.entries(sizeValues)
                    .filter(([, value]) => value !== "");

                if (!enteredSizes.length) {
                    alert("Please enter at least one size and its price.");
                    smallPrice?.focus();
                    return;
                }

                for (const [size, value] of enteredSizes) {

                    if (!validPrice(value)) {
                        alert("Please enter a valid price for " + size + ".");
                        getElement(size + "Price")?.focus();
                        return;
                    }
                }

                const prices = {};

                enteredSizes.forEach(([size, value]) => {
                    prices[size] = Number(value);
                });

                priceData = {
                    pricingType: "sizes",
                    prices
                };
            }

            const existingProduct = products.find(product =>
                String(product.id) === String(editingProductId)
            );

            const image = uploadedProductImage ||
                (existingProduct ? existingProduct.image : "");

            if (!image) {
                alert("Please upload a product image.");
                return;
            }

            const customisations = getCustomisationGroups();

            if (customisations === null) return;

            const productData = {
                id: editingProductId || makeId(),
                name,
                description,
                ...priceData,
                category,
                image,
                customisations
            };

            const previousProducts = products;

            let updatedProducts;

            if (editingProductId) {

                updatedProducts = products.map(product =>
                    String(product.id) === String(editingProductId)
                        ? productData
                        : product
                );

            } else {

                updatedProducts = [
                    ...products,
                    productData
                ];
            }

            const originalText = saveProductBtn.textContent;

            saveProductBtn.disabled = true;
            saveProductBtn.textContent = "Saving...";

            try {

                await connection.saveProducts(updatedProducts);

                products = updatedProducts;

                renderProducts();
                resetProductForm();

                if (productForm) {
                    productForm.hidden = true;
                }

                alert("Product saved successfully!");

            } catch (error) {

                console.error("Product save failed:", error);

                products = previousProducts;

                alert(
                    "The product could not be saved. " +
                    "Please check your connection and try again. " +
                    "If the image is large, try a smaller image."
                );

            } finally {

                saveProductBtn.disabled = false;
                saveProductBtn.textContent = originalText;
            }
        });
    }

    // ==========================================
    // 30. EDIT PRODUCT
    // ==========================================

    function editProduct(id) {

        const product = products.find(item =>
            String(item.id) === String(id)
        );

        if (!product) return;

        editingProductId = product.id;

        setValue("productName", product.name);
        setValue("productDescription", product.description);
        setValue("productCategory", product.category);

        const type = getSavedPricingType(product);

        setValue("pricingType", type);

        if (type === "fixed") {

            setValue("fixedPrice", product.price ?? "");

        } else {

            const prices = product.prices || {};

            setValue("smallPrice", prices.small ?? "");
            setValue("mediumPrice", prices.medium ?? "");
            setValue("largePrice", prices.large ?? "");
        }

        updatePricingDisplay();

        uploadedProductImage = product.image || "";

        if (productImagePreview) {
            productImagePreview.src = product.image || "";
            productImagePreview.hidden = !product.image;
        }

        if (productImage) {
            productImage.value = "";
        }

        if (customisationGroupsContainer) {

            customisationGroupsContainer.innerHTML = "";

            const groups = Array.isArray(product.customisations)
                ? product.customisations
                : [];

            groups.forEach(group => {
                customisationGroupsContainer.appendChild(
                    createCustomisationGroup(group)
                );
            });
        }

        if (productFormTitle) {
            productFormTitle.textContent = "Edit Product";
        }

        if (saveProductBtn) {
            saveProductBtn.textContent = "Update Product";
        }

        productForm.hidden = false;

        productForm.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    }

    // ==========================================
    // 31. DELETE PRODUCT
    // ==========================================

    async function deleteProduct(id) {

        const product = products.find(item =>
            String(item.id) === String(id)
        );

        if (!product) return;

        const confirmed = confirm(
            "Are you sure you want to delete " +
            product.name + "?"
        );

        if (!confirmed) return;

        const previousProducts = products;

        const updatedProducts = products.filter(item =>
            String(item.id) !== String(id)
        );

        try {

            await connection.saveProducts(updatedProducts);

            products = updatedProducts;

            if (String(editingProductId) === String(id)) {
                resetProductForm();

                if (productForm) {
                    productForm.hidden = true;
                }
            }

            renderProducts();

        } catch (error) {

            console.error("Product deletion failed:", error);

            products = previousProducts;

            alert("The product could not be deleted. Please try again.");
        }
    }

    // ==========================================
    // 32. FINISH LOADING THE SETTINGS PAGE
    // ==========================================

    restoreRewardsSettings();
    restoreServiceSettings();
    restoreHomepageFields();

    renderProducts();

});
