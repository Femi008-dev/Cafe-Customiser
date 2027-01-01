
document.addEventListener("DOMContentLoaded", async () => {

    "use strict";

    // ==========================================
    // 1. INITIAL SETUP
    // ==========================================

    const connection = window.CafeConnection;

    if (!connection) {
        alert(
            "The website connection system could not load. " +
            "Please check cafe-config.js and cafe-connection.js."
        );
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
        if (element) element.value = value ?? "";
    }

    function showMessage(element, message, color) {
        if (!element) return;
        element.textContent = message;
        if (color) element.style.color = color;
    }

    function formatMoney(amount) {
        return "₦" + Number(amount || 0).toLocaleString("en-NG");
    }

    function makeId() {
        return Date.now().toString() +
            Math.random().toString(16).slice(2);
    }

    function validPrice(value) {
        return (
            value !== "" &&
            Number.isFinite(Number(value)) &&
            Number(value) > 0
        );
    }

    // ==========================================
    // 2. DATA STATE
    // ==========================================

    let settings = {};
    let products = [];

    let uploadedLogo = "";
    let uploadedHeroImage = "";
    let uploadedProductImage = "";
    let editingProductId = null;

    let connectionReadySuccessfully = false;

    // ==========================================
    // 3. LOAD LOCAL DATA FIRST
    // ==========================================

    try {

        // Local IndexedDB is read first.
        // This does not wait for OAuth project checks.

        settings = await connection.getLocalSettings() || {};

        // At this point connection mode has not
        // been changed by background initialisation.
        products = await connection.getProducts() || [];

        if (
            !settings ||
            typeof settings !== "object" ||
            Array.isArray(settings)
        ) {
            settings = {};
        }

        if (!Array.isArray(products)) {
            products = [];
        }

    } catch (error) {

        console.error("Local data loading failed:", error);

        alert(
            "Your local business data could not be loaded. " +
            "Please refresh the page and try again."
        );

        return;
    }

    // ==========================================
    // 4. START CONNECTION CHECK IN BACKGROUND
    // ==========================================

    const connectionReady = connection.initialize();

    // Public data is loaded after the connection
    // mode has been confirmed.
    //
    // Save operations wait for this promise so
    // they cannot accidentally overwrite remote data.

    const publicDataReady = connectionReady.then(async () => {

        connectionReadySuccessfully = true;

        if (connection.isPublicMode()) {

            try {

                const remoteSettings = await connection.getSettings();
                const remoteProducts = await connection.getProducts();

                settings =
                    remoteSettings &&
                    typeof remoteSettings === "object" &&
                    !Array.isArray(remoteSettings)
                        ? remoteSettings
                        : {};

                products = Array.isArray(remoteProducts)
                    ? remoteProducts
                    : [];

                // Refresh the visible form with remote data.
                restoreAllSettings();
                renderProducts();

            } catch (error) {

                console.error(
                    "Could not retrieve public business data:",
                    error
                );

                throw new Error(
                    "Your connected Supabase data could not be loaded. " +
                    "Please refresh the page and try again."
                );
            }
        }

        return true;

    }).catch(error => {

        console.error(
            "Connection initialisation failed:",
            error
        );

        connectionReadySuccessfully = false;

        throw error;
    });

    async function waitForConnection() {

        try {

            await publicDataReady;

            return connectionReadySuccessfully;

        } catch (error) {

            console.error("Connection is not ready:", error);

            alert(
                error.message ||
                "Your storage connection could not be confirmed."
            );

            return false;
        }
    }

    // ==========================================
    // 5. BUSINESS INFORMATION ELEMENTS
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
    // 6. PAYMENT SETTINGS
    // ==========================================

    const paymentMethod = getElement("paymentMethod");

    const paystackSettings = getElement("paystackSettings");
    const bankTransferSettings = getElement("bankTransferSettings");

    const paystackEmail = getElement("paystackEmail");
    const paystackConnectionStatus =
        getElement("paystackConnectionStatus");

    const connectPaystackBtn = getElement("connectPaystackBtn");

    const bankName = getElement("bankName");
    const accountName = getElement("accountName");
    const accountNumber = getElement("accountNumber");
    const transferInstructions =
        getElement("transferInstructions");

    function updatePaymentVisibility() {

        const selectedMethod = paymentMethod?.value || "none";

        if (paystackSettings) {
            paystackSettings.hidden = !(
                selectedMethod === "paystack" ||
                selectedMethod === "both"
            );
        }

        if (bankTransferSettings) {
            bankTransferSettings.hidden = !(
                selectedMethod === "bank_transfer" ||
                selectedMethod === "both"
            );
        }
    }

    function restorePaymentSettings() {

        setValue(
            "paymentMethod",
            settings.paymentMethod || "none"
        );

        setValue(
            "paystackEmail",
            settings.paystackEmail || ""
        );

        setValue(
            "bankName",
            settings.bankName || ""
        );

        setValue(
            "accountName",
            settings.accountName || ""
        );

        setValue(
            "accountNumber",
            settings.accountNumber || ""
        );

        setValue(
            "transferInstructions",
            settings.transferInstructions || ""
        );

        updatePaymentVisibility();

        if (paystackConnectionStatus) {
            paystackConnectionStatus.textContent =
                "Checking Paystack connection...";
        }
    }

    if (paymentMethod) {
        paymentMethod.addEventListener(
            "change",
            updatePaymentVisibility
        );
    }

    // ==========================================
    // 7. REWARDS PROGRAMME
    // ==========================================

    const rewardsEnabled = getElement("rewardsEnabled");
    const rewardsOptions = getElement("rewardsOptions");

    function updateRewardsVisibility() {

        if (!rewardsEnabled || !rewardsOptions) return;

        rewardsOptions.hidden =
            rewardsEnabled.value !== "true";
    }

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

        setValue(
            "rewardItemName",
            settings.rewardItemName || ""
        );

        setValue(
            "rewardDisplayName",
            settings.rewardDisplayName || ""
        );

        setValue(
            "rewardDescription",
            settings.rewardDescription || ""
        );

        setValue(
            "rewardRules",
            settings.rewardRules || ""
        );

        updateRewardsVisibility();
    }

    if (rewardsEnabled) {
        rewardsEnabled.addEventListener(
            "change",
            updateRewardsVisibility
        );
    }

    // ==========================================
    // 8. SUPABASE CONNECTION ELEMENTS
    // ==========================================

    const supabaseConnectionStatus =
        getElement("supabaseConnectionStatus");

    const connectSupabaseBtn =
        getElement("connectSupabaseBtn");

    const supabaseProjectSelection =
        getElement("supabaseProjectSelection");

    const supabaseProjectSelect =
        getElement("supabaseProjectSelect");

    const selectSupabaseProjectBtn =
        getElement("selectSupabaseProjectBtn");

    const supabaseOAuthMessage =
        getElement("supabaseOAuthMessage");

    let availableSupabaseProjects = [];
    let selectedSupabaseProject = null;

    // ==========================================
    // 9. SUPABASE OAUTH HELPERS
    // ==========================================

    async function getPlatformClient() {

        if (
            typeof connection.getPlatformSupabase !== "function"
        ) {
            throw new Error(
                "The platform Supabase connection is unavailable."
            );
        }

        return await connection.getPlatformSupabase();
    }

    async function invokeOAuth(action, extra = {}) {

        const platform = await getPlatformClient();

        const { data, error } =
            await platform.functions.invoke(
                "supabase-oauth",
                {
                    body: {
                        action,
                        ...extra
                    }
                }
            );

        if (error) {

            let message =
                error.message ||
                "The Supabase connection request failed.";

            if (
                error.context &&
                typeof error.context.json === "function"
            ) {
                try {

                    const details = await error.context.json();

                    message =
                        details.error ||
                        details.message ||
                        message;

                } catch {
                    console.warn(
                        "Could not read OAuth error details."
                    );
                }
            }

            throw new Error(message);
        }

        if (!data) {
            throw new Error(
                "Supabase returned an empty response."
            );
        }

        if (data.error || data.success === false) {
            throw new Error(
                data.error ||
                data.message ||
                "The Supabase request was unsuccessful."
            );
        }

        return data;
    }

    function setSupabaseStatus(
        message,
        color = "#477A45"
    ) {

        if (!supabaseConnectionStatus) return;

        supabaseConnectionStatus.textContent = message;
        supabaseConnectionStatus.style.color = color;
    }

    function setSupabaseMessage(
        message,
        color = "#477A45"
    ) {
        showMessage(
            supabaseOAuthMessage,
            message,
            color
        );
    }

    // ==========================================
    // 10. CONNECT SUPABASE ACCOUNT
    // ==========================================

    async function connectSupabaseAccount() {

        if (connectSupabaseBtn) {
            connectSupabaseBtn.disabled = true;
            connectSupabaseBtn.textContent = "Connecting...";
        }

        setSupabaseMessage(
            "Opening Supabase authorization..."
        );

        try {

            const result = await invokeOAuth("start");

            if (!result.authorization_url) {
                throw new Error(
                    "Supabase did not return an authorisation URL."
                );
            }

            window.location.href =
                result.authorization_url;

        } catch (error) {

            console.error(
                "Supabase OAuth start failed:",
                error
            );

            setSupabaseMessage(
                error.message,
                "#B13D32"
            );

            if (connectSupabaseBtn) {
                connectSupabaseBtn.disabled = false;
                connectSupabaseBtn.textContent =
                    "Connect My Supabase Account";
            }
        }
    }

    if (connectSupabaseBtn) {
        connectSupabaseBtn.addEventListener(
            "click",
            connectSupabaseAccount
        );
    }

    // ==========================================
    // 11. LOAD SUPABASE PROJECTS
    // ==========================================

    async function loadSupabaseProjects() {

        if (!supabaseProjectSelect) return;

        setSupabaseMessage(
            "Retrieving your Supabase projects..."
        );

        try {

            const result =
                await invokeOAuth("list_projects");

            availableSupabaseProjects =
                Array.isArray(result.projects)
                    ? result.projects
                    : [];

            selectedSupabaseProject =
                result.selected_project || null;

            supabaseProjectSelect.innerHTML = "";

            const placeholder =
                document.createElement("option");

            placeholder.value = "";
            placeholder.textContent = "Select a project";

            supabaseProjectSelect.appendChild(
                placeholder
            );

            availableSupabaseProjects.forEach(project => {

                const option =
                    document.createElement("option");

                option.value = project.ref;

                option.textContent =
                    `${project.name || "Unnamed project"} (${project.ref})`;

                supabaseProjectSelect.appendChild(option);
            });

            if (selectedSupabaseProject?.ref) {

                supabaseProjectSelect.value =
                    selectedSupabaseProject.ref;

                setSupabaseStatus(
                    "Connected project: " +
                    (
                        selectedSupabaseProject.name ||
                        selectedSupabaseProject.ref
                    )
                );

            } else {

                setSupabaseStatus(
                    "Your Supabase account is connected. Choose a project."
                );
            }

            if (supabaseProjectSelection) {
                supabaseProjectSelection.hidden = false;
            }

            setSupabaseMessage(
                availableSupabaseProjects.length
                    ? "Choose the Supabase project you want Café Customiser to use."
                    : "No projects were found in your Supabase account.",
                availableSupabaseProjects.length
                    ? "#477A45"
                    : "#B13D32"
            );

        } catch (error) {

            console.error(
                "Could not load Supabase projects:",
                error
            );

            setSupabaseMessage(
                error.message,
                "#B13D32"
            );
        }
    }

    // ==========================================
    // 12. SELECT SUPABASE PROJECT
    // ==========================================

    async function selectSupabaseProject() {

        const projectRef =
            supabaseProjectSelect?.value;

        if (!projectRef) {

            setSupabaseMessage(
                "Please select a project first.",
                "#B13D32"
            );

            return;
        }

        if (selectSupabaseProjectBtn) {
            selectSupabaseProjectBtn.disabled = true;
            selectSupabaseProjectBtn.textContent = "Saving...";
        }

        try {

            const result = await invokeOAuth(
                "select_project",
                {
                    project_ref: projectRef
                }
            );

            selectedSupabaseProject =
                result.selected_project ||
                availableSupabaseProjects.find(
                    project => project.ref === projectRef
                );

            if (
                typeof connection.refreshConnectionMode ===
                "function"
            ) {
                await connection.refreshConnectionMode();
            }

            // Reload the selected project's saved data.
            settings = await connection.getSettings() || {};
            products = await connection.getProducts() || [];

            restoreAllSettings();
            renderProducts();

            setSupabaseStatus(
                "Selected Supabase project: " +
                (
                    selectedSupabaseProject?.name ||
                    projectRef
                )
            );

            setSupabaseMessage(
                "Your Supabase project selection has been saved."
            );

        } catch (error) {

            console.error(
                "Supabase project selection failed:",
                error
            );

            setSupabaseMessage(
                error.message,
                "#B13D32"
            );

        } finally {

            if (selectSupabaseProjectBtn) {
                selectSupabaseProjectBtn.disabled = false;

                selectSupabaseProjectBtn.textContent =
                    "Use This Project";
            }
        }
    }

    if (selectSupabaseProjectBtn) {
        selectSupabaseProjectBtn.addEventListener(
            "click",
            selectSupabaseProject
        );
    }

    // ==========================================
    // 13. HANDLE OAUTH RETURN
    // ==========================================

    async function checkSupabaseOAuthReturn() {

        const params =
            new URLSearchParams(window.location.search);

        const connected =
            params.get("supabase_connected");

        const error = params.get("error");

        if (error) {

            setSupabaseMessage(
                "Supabase authorization failed: " + error,
                "#B13D32"
            );

            return;
        }

        // Only retrieve the project list after
        // a real OAuth return.
        //
        // Normal settings visits do not need this request.

        if (connected === "1") {

            setSupabaseMessage(
                "Your Supabase account has been authorized."
            );

            await loadSupabaseProjects();

            params.delete("supabase_connected");

            const cleanUrl =
                window.location.pathname +
                (
                    params.toString()
                        ? "?" + params.toString()
                        : ""
                );

            window.history.replaceState(
                {},
                "",
                cleanUrl
            );
        }
    }

    // ==========================================
    // 14. HOMEPAGE CONTENT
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
    // 15. IMAGE UPLOAD
    // ==========================================

    function handleImageUpload(
        input,
        callback,
        maxSize,
        errorMessage
    ) {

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
                alert(
                    "The image could not be loaded. Please try again."
                );
            };

            reader.readAsDataURL(file);
        });
    }

    // ==========================================
    // 16. HERO IMAGE
    // ==========================================

    const heroImage = getElement("heroImage");
    const heroImagePreview =
        getElement("heroImagePreview");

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

    // ==========================================
    // 17. BUSINESS LOGO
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

    // ==========================================
    // 18. RESTORE BUSINESS INFORMATION
    // ==========================================

    function restoreBusinessInformation() {

        setValue(
            "businessName",
            settings.businessName
        );

        setValue(
            "businessType",
            settings.businessType || "Coffee Shop"
        );

        setValue(
            "tagline",
            settings.tagline
        );

        setValue(
            "businessEmail",
            settings.businessEmail
        );

        setValue(
            "businessPhone",
            settings.businessPhone
        );

        setValue(
            "instagramLink",
            settings.instagramLink
        );

        setValue(
            "businessAddress",
            settings.businessAddress
        );

        setValue(
            "deliveryFee",
            settings.deliveryFee ?? ""
        );

        uploadedLogo =
            settings.businessLogo || "";

        uploadedHeroImage =
            settings.heroImage || "";

        displayLogo(uploadedLogo);
        displayHeroImage(uploadedHeroImage);
    }

    // ==========================================
    // 19. RESTORE ALL SETTINGS
    // ==========================================

    function restoreAllSettings() {

        restoreBusinessInformation();
        restorePaymentSettings();
        restoreRewardsSettings();
        restoreHomepageFields();
    }

    // Initial display from local data.
    restoreAllSettings();

    handleImageUpload(
        heroImage,
        image => {

            uploadedHeroImage = image;

            displayHeroImage(image);
        },
        1.5 * 1024 * 1024,
        "Your homepage image must be smaller than 1.5MB."
    );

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
    // 20. SAVE MAIN WEBSITE SETTINGS
    // ==========================================

    if (saveSettingsBtn) {

        saveSettingsBtn.addEventListener(
            "click",
            async () => {

                if (!getValue("businessName")) {

                    alert("Please enter your business name.");

                    businessName?.focus();

                    return;
                }

                const feeValue = getValue("deliveryFee");

                const feeAmount =
                    feeValue === ""
                        ? 0
                        : Number(feeValue);

                if (
                    !Number.isFinite(feeAmount) ||
                    feeAmount < 0
                ) {

                    alert("Please enter a valid delivery fee.");

                    deliveryFee?.focus();

                    return;
                }

                const selectedPaymentMethod =
                    paymentMethod?.value || "none";

                if (
                    ![
                        "none",
                        "paystack",
                        "bank_transfer",
                        "both"
                    ].includes(selectedPaymentMethod)
                ) {

                    alert("Please select a valid payment method.");

                    paymentMethod?.focus();

                    return;
                }

                const usesBankTransfer =
                    selectedPaymentMethod === "bank_transfer" ||
                    selectedPaymentMethod === "both";

                if (usesBankTransfer) {

                    if (!getValue("bankName")) {

                        alert("Please enter your bank name.");

                        bankName?.focus();

                        return;
                    }

                    if (!getValue("accountName")) {

                        alert("Please enter your account name.");

                        accountName?.focus();

                        return;
                    }

                    const accountNumberValue =
                        getValue("accountNumber");

                    if (!/^\d{10}$/.test(accountNumberValue)) {

                        alert(
                            "Please enter a valid 10-digit bank account number."
                        );

                        accountNumber?.focus();

                        return;
                    }
                }

                const newSettings = {

                    ...settings,

                    businessName:
                        getValue("businessName"),

                    businessType:
                        getValue("businessType") || "Other",

                    tagline:
                        getValue("tagline"),

                    businessLogo:
                        uploadedLogo,

                    businessEmail:
                        getValue("businessEmail"),

                    businessPhone:
                        getValue("businessPhone"),

                    instagramLink:
                        getValue("instagramLink"),

                    businessAddress:
                        getValue("businessAddress"),

                    deliveryFee:
                        feeAmount,

                    heroImage:
                        uploadedHeroImage,

                    paymentMethod:
                        selectedPaymentMethod,

                    paystackEmail:
                        getValue("paystackEmail"),

                    bankName:
                        getValue("bankName"),

                    accountName:
                        getValue("accountName"),

                    accountNumber:
                        getValue("accountNumber"),

                    transferInstructions:
                        getValue("transferInstructions"),

                    rewardsEnabled:
                        rewardsEnabled?.value === "true",

                    rewardProgramName:
                        getValue("rewardProgramName") ||
                        "Loyalty Rewards",

                    rewardStampTarget:
                        Number(
                            getValue("rewardStampTarget")
                        ) || 10,

                    rewardItemName:
                        getValue("rewardItemName"),

                    rewardDisplayName:
                        getValue("rewardDisplayName"),

                    rewardDescription:
                        getValue("rewardDescription"),

                    rewardRules:
                        getValue("rewardRules")
                };

                homepageFields.forEach(id => {
                    newSettings[id] = getValue(id);
                });

                if (newSettings.rewardsEnabled) {

                    const targetValue =
                        getValue("rewardStampTarget");

                    if (
                        targetValue === "" ||
                        !Number.isInteger(Number(targetValue)) ||
                        Number(targetValue) < 1 ||
                        Number(targetValue) > 100
                    ) {

                        alert(
                            "Please enter a stamp target between 1 and 100."
                        );

                        rewardStampTarget?.focus();

                        return;
                    }

                    if (!newSettings.rewardItemName) {

                        alert(
                            "Please enter the reward customers will receive."
                        );

                        rewardItemName?.focus();

                        return;
                    }

                    if (!newSettings.rewardDisplayName) {

                        alert(
                            "Please enter a name to display for the reward."
                        );

                        rewardDisplayName?.focus();

                        return;
                    }
                }

                const originalText =
                    saveSettingsBtn.textContent;

                saveSettingsBtn.disabled = true;
                saveSettingsBtn.textContent = "Saving...";

                try {

                    if (!(await waitForConnection())) {
                        return;
                    }

                    const savedSettings =
                        await connection.saveSettings(
                            newSettings
                        );

                    // CafeConnection handles IndexedDB
                    // and Public Mode persistence.
                    // No duplicate localStorage write.

                    settings = savedSettings;

                    showMessage(
                        saveMessage,
                        "Settings saved successfully!",
                        "#477A45"
                    );

                    setTimeout(() => {
                        window.location.href = "home.html";
                    }, 700);

                } catch (error) {

                    console.error(
                        "Settings save failed:",
                        error
                    );

                    alert(
                        "Your settings could not be saved. " +
                        error.message
                    );

                } finally {

                    saveSettingsBtn.disabled = false;

                    saveSettingsBtn.textContent =
                        originalText;
                }
            }
        );
    }

    // ==========================================
    // 21. PRODUCT MANAGER ELEMENTS
    // ==========================================

    const addProductBtn = getElement("addProductBtn");

    const productForm = getElement("productForm");

    const productFormTitle =
        getElement("productFormTitle");

    const productList = getElement("productList");

    const productName = getElement("productName");

    const productDescription =
        getElement("productDescription");

    const pricingType = getElement("pricingType");

    const fixedPrice = getElement("fixedPrice");

    const fixedPriceSection =
        getElement("fixedPriceSection");

    const sizePriceSection =
        getElement("sizePriceSection");

    const smallPrice = getElement("smallPrice");
    const mediumPrice = getElement("mediumPrice");
    const largePrice = getElement("largePrice");

    const productCategory =
        getElement("productCategory");

    const productImage =
        getElement("productImage");

    const productImagePreview =
        getElement("productImagePreview");

    const saveProductBtn =
        getElement("saveProductBtn");

    const cancelProductBtn =
        getElement("cancelProductBtn");

    const customisationGroupsContainer =
        getElement("customisationGroups");

    const addGroupButton =
        getElement("addCustomisationGroupBtn");

    // ==========================================
    // 22. PRICING DISPLAY
    // ==========================================

    function updatePricingDisplay() {

        const type = pricingType?.value || "fixed";

        if (fixedPriceSection) {
            fixedPriceSection.hidden =
                type !== "fixed";
        }

        if (sizePriceSection) {
            sizePriceSection.hidden =
                type !== "sizes";
        }
    }

    if (pricingType) {
        pricingType.addEventListener(
            "change",
            updatePricingDisplay
        );
    }

    updatePricingDisplay();

    // ==========================================
    // 23. CUSTOMISATION STYLES
    // ==========================================

    const customisationStyles =
        document.createElement("style");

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
    // 24. CREATE CUSTOMISATION OPTION
    // ==========================================

    function createCustomisationOption(option = {}) {

        const wrapper =
            document.createElement("div");

        wrapper.className =
            "customisation-option-wrapper";

        const row =
            document.createElement("div");

        row.className = "customisation-option";

        const nameInput =
            document.createElement("input");

        nameInput.type = "text";

        nameInput.className =
            "customisation-option-name";

        nameInput.placeholder =
            "e.g. Chocolate frosting";

        nameInput.value = option.name || "";

        nameInput.setAttribute(
            "aria-label",
            "Option name"
        );

        const priceInput =
            document.createElement("input");

        priceInput.type = "number";
        priceInput.min = "0";
        priceInput.step = "1";

        priceInput.placeholder =
            "Extra price";

        priceInput.value =
            option.isFree
                ? "0"
                : (option.price ?? "");

        priceInput.setAttribute(
            "aria-label",
            "Option price"
        );

        row.appendChild(nameInput);
        row.appendChild(priceInput);

        const footer =
            document.createElement("div");

        footer.className =
            "customisation-option-footer";

        const freeLabel =
            document.createElement("label");

        freeLabel.className =
            "customisation-free";

        const freeCheckbox =
            document.createElement("input");

        freeCheckbox.type = "checkbox";

        freeCheckbox.checked =
            Boolean(option.isFree);

        const freeText =
            document.createElement("span");

        freeText.textContent = "Free option";

        freeLabel.appendChild(freeCheckbox);
        freeLabel.appendChild(freeText);

        const removeButton =
            document.createElement("button");

        removeButton.type = "button";

        removeButton.className =
            "customisation-remove";

        removeButton.textContent =
            "Remove option";

        footer.appendChild(freeLabel);
        footer.appendChild(removeButton);

        wrapper.appendChild(row);
        wrapper.appendChild(footer);

        freeCheckbox.addEventListener(
            "change",
            () => {

                if (freeCheckbox.checked) {

                    priceInput.value = "0";
                    priceInput.disabled = true;

                } else {

                    priceInput.disabled = false;
                    priceInput.value = "";
                }
            }
        );

        if (freeCheckbox.checked) {
            priceInput.disabled = true;
        }

        removeButton.addEventListener(
            "click",
            () => wrapper.remove()
        );

        return wrapper;
    }

    // ==========================================
    // 25. CREATE CUSTOMISATION GROUP
    // ==========================================

    function createCustomisationGroup(group = {}) {

        const card =
            document.createElement("div");

        card.className =
            "customisation-group";

        const header =
            document.createElement("div");

        header.className =
            "customisation-group-header";

        const heading =
            document.createElement("strong");

        heading.textContent =
            "Customisation Group";

        const removeGroup =
            document.createElement("button");

        removeGroup.type = "button";

        removeGroup.className =
            "customisation-remove";

        removeGroup.textContent =
            "Remove group";

        header.appendChild(heading);
        header.appendChild(removeGroup);

        const titleInput =
            document.createElement("input");

        titleInput.type = "text";

        titleInput.className =
            "customisation-group-title";

        titleInput.placeholder =
            "e.g. Choose your toppings";

        titleInput.value =
            group.title || "";

        titleInput.setAttribute(
            "aria-label",
            "Customisation group name"
        );

        const optionsContainer =
            document.createElement("div");

        optionsContainer.className =
            "customisation-options-list";

        const addOptionButton =
            document.createElement("button");

        addOptionButton.type = "button";

        addOptionButton.className =
            "customisation-add-option";

        addOptionButton.textContent =
            "+ Add Option";

        card.appendChild(header);
        card.appendChild(titleInput);
        card.appendChild(optionsContainer);
        card.appendChild(addOptionButton);

        const existingOptions =
            Array.isArray(group.options)
                ? group.options
                : [];

        if (existingOptions.length) {

            existingOptions.forEach(option => {

                optionsContainer.appendChild(
                    createCustomisationOption(option)
                );
            });

        } else {

            optionsContainer.appendChild(
                createCustomisationOption()
            );
        }

        addOptionButton.addEventListener(
            "click",
            () => {

                optionsContainer.appendChild(
                    createCustomisationOption()
                );
            }
        );

        removeGroup.addEventListener(
            "click",
            () => card.remove()
        );

        return card;
    }

    // ==========================================
    // 26. ADD CUSTOMISATION GROUP
    // ==========================================

    if (
        addGroupButton &&
        customisationGroupsContainer
    ) {

        addGroupButton.addEventListener(
            "click",
            () => {

                customisationGroupsContainer.appendChild(
                    createCustomisationGroup()
                );
            }
        );
    }

    // ==========================================
    // 27. READ CUSTOMISATION GROUPS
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

            const titleInput =
                card.querySelector(
                    ".customisation-group-title"
                );

            const title =
                titleInput.value.trim();

            const optionWrappers =
                card.querySelectorAll(
                    ".customisation-option-wrapper"
                );

            const options = [];

            for (const wrapper of optionWrappers) {

                const nameInput =
                    wrapper.querySelector(
                        ".customisation-option-name"
                    );

                const priceInput =
                    wrapper.querySelector(
                        'input[type="number"]'
                    );

                const freeCheckbox =
                    wrapper.querySelector(
                        'input[type="checkbox"]'
                    );

                const name =
                    nameInput.value.trim();

                const isFree =
                    freeCheckbox.checked;

                if (
                    !name &&
                    priceInput.value === "" &&
                    !isFree
                ) {
                    continue;
                }

                if (!name) {

                    alert(
                        "Please enter a name for each customisation option."
                    );

                    nameInput.focus();

                    return null;
                }

                const price =
                    isFree
                        ? 0
                        : Number(priceInput.value);

                if (
                    !isFree &&
                    (
                        priceInput.value === "" ||
                        !Number.isFinite(price) ||
                        price < 0
                    )
                ) {

                    alert(
                        "Please enter a valid option price or mark it as free."
                    );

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

                alert(
                    "Please give your customisation group a name."
                );

                titleInput.focus();

                return null;
            }

            if (!options.length) {

                alert(
                    "Please add at least one option to " +
                    title + "."
                );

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
    // 28. PRODUCT IMAGE UPLOAD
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
    // 29. RESET PRODUCT FORM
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
            productFormTitle.textContent =
                "Add New Product";
        }

        if (saveProductBtn) {
            saveProductBtn.textContent =
                "Save Product";
        }

        updatePricingDisplay();
    }

    // ==========================================
    // 30. OPEN PRODUCT FORM
    // ==========================================

    if (addProductBtn && productForm) {

        addProductBtn.addEventListener(
            "click",
            () => {

                resetProductForm();

                productForm.hidden = false;

                productForm.scrollIntoView({
                    behavior: "smooth",
                    block: "start"
                });

                productName?.focus();
            }
        );
    }

    // ==========================================
    // 31. CLOSE PRODUCT FORM
    // ==========================================

    if (cancelProductBtn && productForm) {

        cancelProductBtn.addEventListener(
            "click",
            () => {

                resetProductForm();

                productForm.hidden = true;
            }
        );
    }

    // ==========================================
    // 32. PRODUCT PRICE DISPLAY
    // ==========================================

    function getProductPriceDescription(product) {

        const type =
            product.pricingType ||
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
    // 33. RENDER PRODUCTS
    // ==========================================

    function renderProducts() {

        if (!productList) return;

        productList.innerHTML = "";

        if (!products.length) {

            const emptyMessage =
                document.createElement("p");

            emptyMessage.id =
                "emptyProductsMessage";

            emptyMessage.textContent =
                "You haven't added any products yet.";

            productList.appendChild(emptyMessage);

            return;
        }

        products.forEach(product => {

            const card =
                document.createElement("div");

            card.className = "product-item";

            const image =
                document.createElement("img");

            image.src = product.image || "";

            image.alt =
                product.name || "Product image";

            const details =
                document.createElement("div");

            details.className =
                "product-item-details";

            const name =
                document.createElement("h4");

            name.textContent =
                product.name || "Untitled product";

            const price =
                document.createElement("p");

            price.className =
                "product-item-price";

            price.textContent =
                getProductPriceDescription(product);

            const category =
                document.createElement("p");

            category.textContent =
                product.category || "";

            const groups =
                Array.isArray(product.customisations)
                    ? product.customisations
                    : [];

            const customisationInfo =
                document.createElement("p");

            customisationInfo.textContent =
                groups.length +
                (
                    groups.length === 1
                        ? " customisation group"
                        : " customisation groups"
                );

            const editButton =
                document.createElement("button");

            editButton.type = "button";
            editButton.textContent = "Edit";

            const deleteButton =
                document.createElement("button");

            deleteButton.type = "button";
            deleteButton.textContent = "Delete";

            editButton.addEventListener(
                "click",
                () => editProduct(product.id)
            );

            deleteButton.addEventListener(
                "click",
                () => deleteProduct(product.id)
            );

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
    // 34. GET SAVED PRICING TYPE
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
    // 35. SAVE NEW OR EDITED PRODUCT
    // ==========================================

    if (saveProductBtn) {

        saveProductBtn.addEventListener(
            "click",
            async () => {

                const name =
                    getValue("productName");

                const description =
                    getValue("productDescription");

                const category =
                    getValue("productCategory");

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

                const type =
                    pricingType?.value || "fixed";

                let priceData = {};

                if (type === "fixed") {

                    if (!validPrice(fixedPrice.value)) {

                        alert(
                            "Please enter a valid product price."
                        );

                        fixedPrice?.focus();

                        return;
                    }

                    priceData = {
                        pricingType: "fixed",
                        price: Number(fixedPrice.value)
                    };

                } else {

                    const sizeValues = {

                        small:
                            smallPrice?.value.trim() || "",

                        medium:
                            mediumPrice?.value.trim() || "",

                        large:
                            largePrice?.value.trim() || ""
                    };

                    const enteredSizes =
                        Object.entries(sizeValues)
                            .filter(([, value]) => value !== "");

                    if (!enteredSizes.length) {

                        alert(
                            "Please enter at least one size and its price."
                        );

                        smallPrice?.focus();

                        return;
                    }

                    for (const [size, value] of enteredSizes) {

                        if (!validPrice(value)) {

                            alert(
                                "Please enter a valid price for " +
                                size + "."
                            );

                            getElement(
                                size + "Price"
                            )?.focus();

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

                const existingProduct =
                    products.find(product =>
                        String(product.id) ===
                        String(editingProductId)
                    );

                const image =
                    uploadedProductImage ||
                    (
                        existingProduct
                            ? existingProduct.image
                            : ""
                    );

                if (!image) {

                    alert("Please upload a product image.");

                    return;
                }

                const customisations =
                    getCustomisationGroups();

                if (customisations === null) {
                    return;
                }

                const productData = {

                    id:
                        editingProductId || makeId(),

                    name,
                    description,

                    ...priceData,

                    category,
                    image,
                    customisations
                };

                const originalText =
                    saveProductBtn.textContent;

                saveProductBtn.disabled = true;
                saveProductBtn.textContent = "Saving...";

                try {

                    if (!(await waitForConnection())) {
                        return;
                    }

                    // Use the latest product list after
                    // connection initialisation.
                    const updatedProducts =
                        editingProductId
                            ? products.map(product =>
                                String(product.id) ===
                                String(editingProductId)
                                    ? productData
                                    : product
                            )
                            : [...products, productData];

                    await connection.saveProducts(
                        updatedProducts
                    );

                    products = updatedProducts;

                    renderProducts();

                    resetProductForm();

                    if (productForm) {
                        productForm.hidden = true;
                    }

                    alert("Product saved successfully!");

                } catch (error) {

                    console.error(
                        "Product save failed:",
                        error
                    );

                    alert(
                        "The product could not be saved. " +
                        error.message
                    );

                } finally {

                    saveProductBtn.disabled = false;

                    saveProductBtn.textContent =
                        editingProductId
                            ? "Update Product"
                            : originalText;
                }
            }
        );
    }

    // ==========================================
    // 36. EDIT PRODUCT
    // ==========================================

    function editProduct(id) {

        const product =
            products.find(item =>
                String(item.id) === String(id)
            );

        if (!product) return;

        editingProductId = product.id;

        setValue("productName", product.name);

        setValue(
            "productDescription",
            product.description
        );

        setValue(
            "productCategory",
            product.category
        );

        const type =
            getSavedPricingType(product);

        setValue("pricingType", type);

        if (type === "fixed") {

            setValue(
                "fixedPrice",
                product.price ?? ""
            );

        } else {

            const prices =
                product.prices || {};

            setValue(
                "smallPrice",
                prices.small ?? ""
            );

            setValue(
                "mediumPrice",
                prices.medium ?? ""
            );

            setValue(
                "largePrice",
                prices.large ?? ""
            );
        }

        updatePricingDisplay();

        uploadedProductImage =
            product.image || "";

        if (productImagePreview) {

            productImagePreview.src =
                product.image || "";

            productImagePreview.hidden =
                !product.image;
        }

        if (productImage) {
            productImage.value = "";
        }

        if (customisationGroupsContainer) {

            customisationGroupsContainer.innerHTML = "";

            const groups =
                Array.isArray(product.customisations)
                    ? product.customisations
                    : [];

            groups.forEach(group => {

                customisationGroupsContainer.appendChild(
                    createCustomisationGroup(group)
                );
            });
        }

        if (productFormTitle) {
            productFormTitle.textContent =
                "Edit Product";
        }

        if (saveProductBtn) {
            saveProductBtn.textContent =
                "Update Product";
        }

        if (productForm) {

            productForm.hidden = false;

            productForm.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });
        }
    }

    // ==========================================
    // 37. DELETE PRODUCT
    // ==========================================

    async function deleteProduct(id) {

        const product =
            products.find(item =>
                String(item.id) === String(id)
            );

        if (!product) return;

        const confirmed = confirm(
            "Are you sure you want to delete " +
            product.name + "?"
        );

        if (!confirmed) return;

        try {

            if (!(await waitForConnection())) {
                return;
            }

            const updatedProducts =
                products.filter(item =>
                    String(item.id) !== String(id)
                );

            await connection.saveProducts(
                updatedProducts
            );

            products = updatedProducts;

            if (
                String(editingProductId) === String(id)
            ) {

                resetProductForm();

                if (productForm) {
                    productForm.hidden = true;
                }
            }

            renderProducts();

        } catch (error) {

            console.error(
                "Product deletion failed:",
                error
            );

            alert(
                "The product could not be deleted. " +
                error.message
            );
        }
    }

    // ==========================================
    // 38. INITIAL PRODUCT DISPLAY
    // ==========================================

    restoreAllSettings();

    renderProducts();

    // ==========================================
    // 39. SUPABASE STATUS
    // ==========================================

    async function updateSupabaseConnectionDisplay() {

        try {

            await publicDataReady;

            const status =
                connection.getConnectionStatus();

            if (status.connected && status.project) {

                setSupabaseStatus(
                    "Connected project: " +
                    (
                        status.project.name ||
                        status.project.ref
                    )
                );

            } else {

                setSupabaseStatus(
                    "No Supabase project selected. Local Mode is active."
                );
            }

        } catch (error) {

            console.warn(
                "Supabase status could not be refreshed:",
                error
            );
        }
    }

    // ==========================================
    // 40. CHECK OAUTH RETURN ONLY WHEN NEEDED
    // ==========================================

    const urlParams =
        new URLSearchParams(window.location.search);

    const hasOAuthReturn =
        urlParams.has("supabase_connected") ||
        urlParams.has("error");

    if (hasOAuthReturn) {

        checkSupabaseOAuthReturn().catch(error => {

            console.error(
                "Supabase OAuth return failed:",
                error
            );

            setSupabaseMessage(
                error.message,
                "#B13D32"
            );
        });

    } else {

        updateSupabaseConnectionDisplay();
    }

    // ==========================================
    // 41. CHECK PAYSTACK CONNECTION
    // ==========================================

    async function checkPaystackConnection() {

        if (!paystackConnectionStatus) return;

        try {

            const platform =
                await getPlatformClient();

            const { data: sessionData } =
                await platform.auth.getSession();

            const accessToken =
                sessionData?.session?.access_token;

            if (!accessToken) {

                paystackConnectionStatus.textContent =
                    "Please sign in again to check Paystack.";

                return;
            }

            const { data, error } =
                await platform.functions.invoke(
                    "cafe-data-gateway",
                    {
                        body: {
                            action: "get_paystack_status"
                        },
                        headers: {
                            Authorization:
                                "Bearer " + accessToken
                        }
                    }
                );

            if (error) {
                throw error;
            }

            if (!data || data.success === false) {

                throw new Error(
                    data?.error ||
                    "Could not check Paystack connection."
                );
            }

            if (data.connected) {

                paystackConnectionStatus.textContent =
                    "Paystack Connected" +
                    (
                        data.email
                            ? " — " + data.email
                            : ""
                    );

                paystackConnectionStatus.style.color =
                    "#477A45";

                if (paystackEmail && data.email) {
                    paystackEmail.value = data.email;
                }

            } else {

                paystackConnectionStatus.textContent =
                    "Your Paystack account has not been connected yet.";

                paystackConnectionStatus.style.color =
                    "#B13D32";
            }

        } catch (error) {

            console.error(
                "Paystack status check failed:",
                error
            );

            paystackConnectionStatus.textContent =
                "Could not check Paystack connection. Please try again.";

            paystackConnectionStatus.style.color =
                "#B13D32";
        }
    }

    // ==========================================
    // 42. CONNECT PAYSTACK ACCOUNT
    // ==========================================

    async function connectPaystackAccount() {

        const secretKey = window.prompt(
            "Enter your Paystack Secret Key.\n\n" +
            "Use your TEST secret key while testing."
        );

        if (secretKey === null) return;

        const cleanSecretKey =
            secretKey.trim();

        if (!/^sk_(test|live)_/.test(cleanSecretKey)) {

            alert(
                "Please enter a valid Paystack Secret Key."
            );

            return;
        }

        const originalText =
            connectPaystackBtn?.textContent;

        if (connectPaystackBtn) {

            connectPaystackBtn.disabled = true;

            connectPaystackBtn.textContent =
                "Connecting...";
        }

        if (paystackConnectionStatus) {

            paystackConnectionStatus.textContent =
                "Verifying your Paystack account...";

            paystackConnectionStatus.style.color =
                "#806B5D";
        }

        try {

            const platform =
                await getPlatformClient();

            const { data: sessionData } =
                await platform.auth.getSession();

            const accessToken =
                sessionData?.session?.access_token;

            if (!accessToken) {

                throw new Error(
                    "Please sign in to your Café Customiser account again."
                );
            }

            const { data, error } =
                await platform.functions.invoke(
                    "cafe-data-gateway",
                    {
                        body: {
                            action: "connect_paystack",
                            payload: {
                                secretKey: cleanSecretKey,
                                email: getValue("paystackEmail")
                            }
                        },
                        headers: {
                            Authorization:
                                "Bearer " + accessToken
                        }
                    }
                );

            if (error) {

                let message =
                    error.message ||
                    "Paystack connection failed.";

                if (
                    error.context &&
                    typeof error.context.json === "function"
                ) {

                    try {

                        const details =
                            await error.context.json();

                        message =
                            details.error ||
                            details.message ||
                            message;

                    } catch {
                        console.warn(
                            "Could not read Paystack error details."
                        );
                    }
                }

                throw new Error(message);
            }

            if (
                !data ||
                data.success !== true ||
                data.connected !== true
            ) {

                throw new Error(
                    data?.error ||
                    data?.message ||
                    "Paystack could not verify your account."
                );
            }

            if (paystackEmail && data.email) {
                paystackEmail.value = data.email;
            }

            if (paystackConnectionStatus) {

                paystackConnectionStatus.textContent =
                    "Paystack Connected" +
                    (
                        data.email
                            ? " — " + data.email
                            : ""
                    );

                paystackConnectionStatus.style.color =
                    "#477A45";
            }

            alert(
                "Your Paystack account has been connected successfully!"
            );

        } catch (error) {

            console.error(
                "Paystack connection failed:",
                error
            );

            if (paystackConnectionStatus) {

                paystackConnectionStatus.textContent =
                    "Connection failed: " + error.message;

                paystackConnectionStatus.style.color =
                    "#B13D32";
            }

            alert(
                "Paystack connection failed: " +
                error.message
            );

        } finally {

            if (connectPaystackBtn) {

                connectPaystackBtn.disabled = false;

                connectPaystackBtn.textContent =
                    originalText ||
                    "Connect My Paystack Account";
            }
        }
    }

    if (connectPaystackBtn) {

        connectPaystackBtn.addEventListener(
            "click",
            connectPaystackAccount
        );
    }

    // ==========================================
    // 43. BACKGROUND PAYSTACK CHECK
    // ==========================================

    // Do not await this request.
    // It must not hold up the settings interface.

    checkPaystackConnection();

});
