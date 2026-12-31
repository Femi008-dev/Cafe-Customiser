
/* ============================================
   CAFE CUSTOMISER
   SHARED CONNECTION & AUTHENTICATION SYSTEM

   LOCAL MODE:
   - IndexedDB is the primary storage for
     business settings and products.
   - localStorage remains a compatibility backup.

   PUBLIC MODE:
   - Uses cafe-data-gateway.
   - Existing remote data is protected.

   BUSINESS ID:
   - Created through the owner gateway.
   - Permanently linked to the existing owner.
   - Preserved when business settings change.

   IMPORTANT:
   - Logging out never deletes business data.
   - Customer authentication is separate.
   - Public customer order submission is not
     implemented yet.
============================================ */

(function () {
    "use strict";

    // ==========================================
    // 1. STORAGE KEYS
    // ==========================================

    const STORAGE_KEYS = {
        settings: "cafeSettingsDraft",
        products: "cafeProductsDraft",
        cart: "brewCart",
        orders: "brewOrdersLocal",
        currentOrder: "brewCurrentOrder"
    };

    const DATABASE_NAME = "CafeCustomiserDatabase";
    const DATABASE_VERSION = 1;
    const OBJECT_STORE = "businessData";

    const GATEWAY_FUNCTION = "cafe-data-gateway";
    const OAUTH_FUNCTION = "supabase-oauth";

    let databasePromise = null;

    let platformClient = null;
    let platformConfigIdentifier = "";
    let currentMode = "local";
    let initializationPromise = null;

    let connectionStatus = {
        mode: "local",
        connected: false,
        project: null,
        message: "Your business data is stored locally.",
        error: null,
        migration: "not_started"
    };

    // ==========================================
    // 2. INDEXEDDB STORAGE
    // ==========================================

    function openDatabase() {

        if (!("indexedDB" in window)) {
            return Promise.reject(
                new Error(
                    "This browser does not support IndexedDB."
                )
            );
        }

        if (databasePromise) {
            return databasePromise;
        }

        databasePromise = new Promise((resolve, reject) => {

            const request = indexedDB.open(
                DATABASE_NAME,
                DATABASE_VERSION
            );

            request.onupgradeneeded = event => {

                const db = event.target.result;

                if (!db.objectStoreNames.contains(OBJECT_STORE)) {
                    db.createObjectStore(OBJECT_STORE);
                }
            };

            request.onsuccess = () => {
                resolve(request.result);
            };

            request.onerror = () => {
                databasePromise = null;

                reject(
                    request.error ||
                    new Error("Could not open local database.")
                );
            };

            request.onblocked = () => {
                databasePromise = null;

                reject(
                    new Error(
                        "The local database is blocked. Close other Café Customiser tabs and try again."
                    )
                );
            };
        });

        return databasePromise;
    }

    async function readPersistentStorage(key, fallback) {

        const db = await openDatabase();

        return new Promise((resolve, reject) => {

            const transaction = db.transaction(
                OBJECT_STORE,
                "readonly"
            );

            const store = transaction.objectStore(OBJECT_STORE);
            const request = store.get(key);

            request.onsuccess = () => {

                if (request.result !== undefined) {
                    resolve(request.result);
                    return;
                }

                const oldData = readStorage(key, fallback);

                resolve(oldData);
            };

            request.onerror = () => {
                reject(
                    request.error ||
                    new Error("Could not read saved business data.")
                );
            };
        });
    }

    async function writePersistentStorage(key, value) {

        const db = await openDatabase();

        return new Promise((resolve, reject) => {

            const transaction = db.transaction(
                OBJECT_STORE,
                "readwrite"
            );

            const store = transaction.objectStore(OBJECT_STORE);

            store.put(value, key);

            transaction.oncomplete = () => {

                try {
                    localStorage.setItem(
                        key,
                        JSON.stringify(value)
                    );
                } catch (error) {
                    console.warn(
                        "Local compatibility backup failed:",
                        error
                    );
                }

                resolve(value);
            };

            transaction.onerror = () => {
                reject(
                    transaction.error ||
                    new Error("Could not save business data.")
                );
            };

            transaction.onabort = () => {
                reject(
                    transaction.error ||
                    new Error("The business data save was interrupted.")
                );
            };
        });
    }

    async function removePersistentStorage(key) {

        const db = await openDatabase();

        return new Promise((resolve, reject) => {

            const transaction = db.transaction(
                OBJECT_STORE,
                "readwrite"
            );

            transaction.objectStore(OBJECT_STORE).delete(key);

            transaction.oncomplete = () => {
                resolve(true);
            };

            transaction.onerror = () => {
                reject(transaction.error);
            };
        });
    }

    async function requestPersistentBrowserStorage() {

        if (
            navigator.storage &&
            typeof navigator.storage.persist === "function"
        ) {
            try {
                const granted = await navigator.storage.persist();

                console.info(
                    "Persistent browser storage:",
                    granted ? "Granted" : "Not granted"
                );

                return granted;

            } catch (error) {
                console.warn(
                    "Could not request persistent storage:",
                    error
                );
            }
        }

        return false;
    }

    // ==========================================
    // 3. LEGACY STORAGE HELPERS
    // ==========================================

    function readStorage(key, fallback) {

        try {

            const value = localStorage.getItem(key);

            return value === null
                ? fallback
                : JSON.parse(value);

        } catch (error) {

            console.error(
                "Storage read failed:",
                key,
                error
            );

            return fallback;
        }
    }

    function writeStorage(key, value) {

        localStorage.setItem(
            key,
            JSON.stringify(value)
        );
    }

    function removeStorage(key) {
        localStorage.removeItem(key);
    }

    function hasStorage(key) {
        return localStorage.getItem(key) !== null;
    }

    function normaliseEmail(email) {
        return String(email || "")
            .trim()
            .toLowerCase();
    }

    function isPlainObject(value) {
        return (
            value !== null &&
            typeof value === "object" &&
            !Array.isArray(value)
        );
    }

    function hasObjectContent(value) {
        return (
            isPlainObject(value) &&
            Object.keys(value).length > 0
        );
    }

    function setConnectionStatus(updates) {

        connectionStatus = {
            ...connectionStatus,
            ...updates,
            mode: currentMode
        };
    }

    function getConnectionStatus() {

        return {
            ...connectionStatus,
            mode: currentMode,
            project: connectionStatus.project
                ? { ...connectionStatus.project }
                : null
        };
    }

    // ==========================================
    // 4. PLATFORM SUPABASE CONFIGURATION
    // ==========================================

    function normaliseSupabaseUrl(url) {

        return String(url || "")
            .trim()
            .replace(/\/+$/, "")
            .replace(/\/rest\/v1$/i, "");
    }

    function isValidSupabaseUrl(url) {

        try {

            const parsed = new URL(url);

            return (
                parsed.protocol === "https:" &&
                parsed.hostname.endsWith(".supabase.co")
            );

        } catch {
            return false;
        }
    }

    function getPlatformConfig() {

        const config = window.CAFE_PUBLIC_CONFIG || {};

        const supabaseUrl =
            normaliseSupabaseUrl(config.supabaseUrl);

        const supabasePublishableKey =
            String(config.supabasePublishableKey || "").trim();

        if (
            !supabaseUrl ||
            !supabasePublishableKey ||
            !isValidSupabaseUrl(supabaseUrl)
        ) {
            throw new Error(
                "Your Café Customiser platform Supabase configuration is missing or invalid. Check cafe-config.js."
            );
        }

        return {
            supabaseUrl,
            supabasePublishableKey
        };
    }

    // ==========================================
    // 5. MODE
    // ==========================================

    function getMode() {
        return currentMode;
    }

    function isPublicMode() {
        return currentMode === "public";
    }

    function isLocalMode() {
        return currentMode === "local";
    }

    // ==========================================
    // 6. PLATFORM SUPABASE CLIENT
    // ==========================================

    async function loadSupabaseLibrary() {

        return import(
            "https://esm.sh/@supabase/supabase-js@2"
        );
    }

    async function getPlatformSupabase() {

        const config = getPlatformConfig();

        const identifier =
            config.supabaseUrl +
            "|" +
            config.supabasePublishableKey;

        if (
            platformClient &&
            platformConfigIdentifier === identifier
        ) {
            return platformClient;
        }

        const library = await loadSupabaseLibrary();

        platformClient = library.createClient(
            config.supabaseUrl,
            config.supabasePublishableKey,
            {
                auth: {
                    persistSession: true,
                    autoRefreshToken: true,
                    detectSessionInUrl: true
                }
            }
        );

        platformConfigIdentifier = identifier;

        return platformClient;
    }

    async function getSupabase() {
        return await getPlatformSupabase();
    }

    // ==========================================
    // 7. OWNER AUTHENTICATION
    // ==========================================

    async function getCurrentUser() {

        const client = await getPlatformSupabase();

        const { data, error } =
            await client.auth.getUser();

        if (error || !data.user) {
            return null;
        }

        return data.user;
    }

    async function getOwnerStatus() {

        const user = await getCurrentUser();

        if (!user) {
            return {
                authenticated: false,
                isOwner: false,
                user: null,
                ownerId: null,
                mode: getMode()
            };
        }

        return {
            authenticated: true,
            isOwner: true,
            user,
            ownerId: user.id,
            mode: getMode()
        };
    }

    async function isOwner() {

        const status = await getOwnerStatus();

        return status.isOwner === true;
    }

    async function requireOwner() {

        const status = await getOwnerStatus();

        if (!status.authenticated) {
            throw new Error("Please log in to continue.");
        }

        if (!status.isOwner) {
            throw new Error(
                "This account does not have owner permissions."
            );
        }

        return status.user;
    }

    async function signUp({
        email,
        password,
        fullName = "",
        emailRedirectTo
    }) {

        if (!email || !password) {
            throw new Error(
                "Email and password are required."
            );
        }

        if (password.length < 8) {
            throw new Error(
                "Your password must contain at least 8 characters."
            );
        }

        const client = await getPlatformSupabase();

        const { data, error } =
            await client.auth.signUp({
                email: normaliseEmail(email),
                password,
                options: {
                    data: {
                        full_name: String(fullName || "").trim()
                    },
                    emailRedirectTo
                }
            });

        if (error) throw error;

        return data;
    }

    async function signIn(email, password) {

        const client = await getPlatformSupabase();

        const { data, error } =
            await client.auth.signInWithPassword({
                email: normaliseEmail(email),
                password
            });

        if (error) throw error;

        currentMode = "local";

        setConnectionStatus({
            connected: false,
            project: null,
            message: "Checking your Supabase connection...",
            error: null,
            migration: "checking"
        });

        await refreshConnectionMode();

        return data;
    }

    async function signOut() {

        const client = await getPlatformSupabase();

        const { error } = await client.auth.signOut();

        if (error) throw error;

        currentMode = "local";
        initializationPromise = null;

        connectionStatus = {
            mode: "local",
            connected: false,
            project: null,
            message: "You are signed out.",
            error: null,
            migration: "not_started"
        };

        return true;
    }

    async function sendPasswordReset(email, redirectTo) {

        const client = await getPlatformSupabase();

        const { error } =
            await client.auth.resetPasswordForEmail(
                normaliseEmail(email),
                { redirectTo }
            );

        if (error) throw error;

        return true;
    }

    async function updatePassword(password) {

        if (!password || password.length < 8) {
            throw new Error(
                "Your password must contain at least 8 characters."
            );
        }

        const client = await getPlatformSupabase();

        const { data, error } =
            await client.auth.updateUser({ password });

        if (error) throw error;

        return data;
    }

    // ==========================================
    // 8. SUPABASE OAUTH
    // ==========================================

    async function invokeOAuth(body) {

        const client = await getPlatformSupabase();

        const { data, error } =
            await client.functions.invoke(
                OAUTH_FUNCTION,
                { body }
            );

        if (error) {
            throw new Error(
                error.message ||
                "The Supabase connection request failed."
            );
        }

        if (!data) {
            throw new Error(
                "Supabase returned an empty response."
            );
        }

        if (data.success === false || data.error) {
            throw new Error(
                data.error ||
                data.message ||
                "The Supabase request was unsuccessful."
            );
        }

        return data;
    }

    async function startSupabaseConnection() {

        await requireOwner();

        const data = await invokeOAuth({
            action: "start"
        });

        if (!data.authorization_url) {
            throw new Error(
                "Supabase did not return an authorisation URL."
            );
        }

        return data.authorization_url;
    }

    async function listSupabaseProjects() {

        await requireOwner();

        const data = await invokeOAuth({
            action: "list_projects"
        });

        return {
            projects: Array.isArray(data.projects)
                ? data.projects
                : [],
            selectedProject: data.selected_project || null
        };
    }

    async function selectSupabaseProject(projectRef) {

        await requireOwner();

        const ref = String(projectRef || "").trim();

        if (!/^[a-z0-9]{20}$/.test(ref)) {
            throw new Error(
                "Please select a valid Supabase project."
            );
        }

        const data = await invokeOAuth({
            action: "select_project",
            project_ref: ref
        });

        const selectedProject =
            data.selected_project || data;

        await refreshConnectionMode();

        return selectedProject;
    }

    // ==========================================
    // 9. SECURE GATEWAY
    // ==========================================

    async function invokeGateway(action, payload = {}) {

        await requireOwner();

        const client = await getPlatformSupabase();

        const { data, error } =
            await client.functions.invoke(
                GATEWAY_FUNCTION,
                {
                    body: {
                        action,
                        payload
                    }
                }
            );

        if (error) {
            throw new Error(
                error.message ||
                "The secure data request could not be completed."
            );
        }

        if (!data) {
            throw new Error(
                "The secure gateway returned an empty response."
            );
        }

        if (data.success === false || data.error) {
            throw new Error(
                data.error ||
                data.message ||
                "The secure data request was unsuccessful."
            );
        }

        return data;
    }

    async function callPublicGateway(action, payload = {}) {

        if (!isPublicMode()) {
            throw new Error(
                "Public Mode is not enabled. Your information is still stored locally."
            );
        }

        return await invokeGateway(action, payload);
    }

    // ==========================================
    // 10. LOCAL DATA MIGRATION
    // ==========================================

    function getMigrationKey(ownerId, projectRef) {

        return (
            "cafePublicMigration:" +
            ownerId +
            ":" +
            projectRef
        );
    }

    async function migrateLocalData(ownerId, projectRef) {

        const localSettings = await readPersistentStorage(
            STORAGE_KEYS.settings,
            {}
        );

        const localProducts = await readPersistentStorage(
            STORAGE_KEYS.products,
            []
        );

        if (!isPlainObject(localSettings)) {
            throw new Error(
                "Your local business settings could not be checked safely."
            );
        }

        if (!Array.isArray(localProducts)) {
            throw new Error(
                "Your local products could not be checked safely."
            );
        }

        const remoteSettingsResult =
            await invokeGateway("get_settings");

        const remoteProductsResult =
            await invokeGateway("get_products");

        const remoteSettings =
            remoteSettingsResult.settings || {};

        const remoteProducts =
            Array.isArray(remoteProductsResult.products)
                ? remoteProductsResult.products
                : [];

        const remoteHasData =
            hasObjectContent(remoteSettings) ||
            remoteProducts.length > 0;

        if (remoteHasData) {

            localStorage.setItem(
                getMigrationKey(ownerId, projectRef),
                "complete"
            );

            return {
                migrated: false,
                conflict: true,
                message:
                    "Your Supabase project already contains business data. Your browser copy has been preserved."
            };
        }

        const localHasData =
            hasObjectContent(localSettings) ||
            localProducts.length > 0;

        if (!localHasData) {
            return {
                migrated: false,
                conflict: false,
                message:
                    "Your Supabase project is connected. No existing browser data needs migrating."
            };
        }

        if (hasObjectContent(localSettings)) {
            await invokeGateway(
                "save_settings",
                { settings: localSettings }
            );
        }

        if (localProducts.length > 0) {
            await invokeGateway(
                "save_products",
                { products: localProducts }
            );
        }

        localStorage.setItem(
            getMigrationKey(ownerId, projectRef),
            "complete"
        );

        return {
            migrated: true,
            conflict: false,
            message:
                "Your browser settings and products have been transferred to Supabase."
        };
    }

    // ==========================================
    // 11. CONNECTION MODE
    // ==========================================

    async function refreshConnectionMode() {

        currentMode = "local";

        setConnectionStatus({
            connected: false,
            project: null,
            message:
                "Your business data is stored in this browser.",
            error: null,
            migration: "checking"
        });

        try {

            const user = await getCurrentUser();

            if (!user) {

                setConnectionStatus({
                    connected: false,
                    project: null,
                    message:
                        "Please log in to configure your business.",
                    error: null,
                    migration: "not_started"
                });

                return "local";
            }

            const data = await invokeOAuth({
                action: "list_projects"
            });

            const selectedProject =
                data.selected_project || null;

            if (
                !selectedProject ||
                !selectedProject.ref
            ) {

                currentMode = "local";

                setConnectionStatus({
                    connected: false,
                    project: null,
                    message:
                        "No Supabase project is connected. Your business data is stored in this browser.",
                    error: null,
                    migration: "not_started"
                });

                return "local";
            }

            if (!/^[a-z0-9]{20}$/.test(selectedProject.ref)) {
                throw new Error(
                    "The selected Supabase project is invalid."
                );
            }

            setConnectionStatus({
                connected: false,
                project: selectedProject,
                message:
                    "Checking your selected Supabase project...",
                error: null,
                migration: "checking"
            });

            const migrationResult =
                await migrateLocalData(
                    user.id,
                    selectedProject.ref
                );

            currentMode = "public";

            setConnectionStatus({
                connected: true,
                project: selectedProject,
                message: migrationResult.message,
                error: null,
                migration: migrationResult.conflict
                    ? "conflict"
                    : migrationResult.migrated
                        ? "complete"
                        : "checked"
            });

            return "public";

        } catch (error) {

            console.error(
                "Connection check failed. Using Local Mode:",
                error
            );

            currentMode = "local";

            setConnectionStatus({
                connected: false,
                project: null,
                message:
                    "Supabase is unavailable. Your business data will use browser storage.",
                error: error.message || "Connection check failed.",
                migration: "failed"
            });

            return "local";
        }
    }

    // ==========================================
    // 12. INITIALISE
    // ==========================================

    async function initialize() {

        if (initializationPromise) {
            return initializationPromise;
        }

        initializationPromise = (async function () {

            await openDatabase();
            await requestPersistentBrowserStorage();

            await getPlatformSupabase();

            currentMode = "local";

            const user = await getCurrentUser();

            if (!user) {

                setConnectionStatus({
                    connected: false,
                    project: null,
                    message:
                        "Please log in to configure your business.",
                    error: null,
                    migration: "not_started"
                });

                return true;
            }

            await refreshConnectionMode();

            return true;

        })();

        try {

            return await initializationPromise;

        } catch (error) {

            initializationPromise = null;
            currentMode = "local";

            setConnectionStatus({
                connected: false,
                project: null,
                message:
                    "The platform connection could not be initialised.",
                error: error.message,
                migration: "failed"
            });

            throw error;
        }
    }

    // ==========================================
    // 13. BUSINESS SETTINGS + BUSINESS ID
    // ==========================================

    async function getSettings() {

        if (isLocalMode()) {

            return await readPersistentStorage(
                STORAGE_KEYS.settings,
                {}
            );
        }

        const result = await callPublicGateway(
            "get_settings"
        );

        return result.settings || {};
    }

    async function getLocalSettings() {

        return await readPersistentStorage(
            STORAGE_KEYS.settings,
            {}
        );
    }

    async function saveSettings(settings) {

        if (!isPlainObject(settings)) {
            throw new Error("Invalid business settings.");
        }

        const businessName = String(
            settings.businessName || ""
        ).trim();

        if (!businessName) {
            throw new Error(
                "Please enter your business name before saving."
            );
        }

        /*
         * FIRST:
         * Ask the owner gateway to create or retrieve
         * this owner's permanent Business ID.
         *
         * This works in both Local Mode and Public Mode.
         */

        const businessResult = await invokeGateway(
            "get_or_create_business",
            {
                businessName
            }
        );

        const businessId =
            businessResult?.business?.businessId;

        if (!businessId) {
            throw new Error(
                "Your Business ID could not be created. Please try saving again."
            );
        }

        /*
         * Attach the permanent Business ID to
         * the business settings.
         */

        const updatedSettings = {
            ...settings,
            businessId
        };

        /*
         * LOCAL MODE:
         * Save the settings and Business ID
         * to IndexedDB and localStorage backup.
         */

        if (isLocalMode()) {

            return await writePersistentStorage(
                STORAGE_KEYS.settings,
                updatedSettings
            );
        }

        /*
         * PUBLIC MODE:
         * Save the settings and Business ID
         * to the buyer's connected Supabase project.
         */

        const result = await callPublicGateway(
            "save_settings",
            {
                settings: updatedSettings
            }
        );

        return {
            ...(result.settings || updatedSettings),
            businessId
        };
    }

    // ==========================================
    // 14. PRODUCTS
    // ==========================================

    async function getProducts() {

        if (isLocalMode()) {

            return await readPersistentStorage(
                STORAGE_KEYS.products,
                []
            );
        }

        const result = await callPublicGateway(
            "get_products"
        );

        return Array.isArray(result.products)
            ? result.products
            : [];
    }

    async function saveProducts(products) {

        if (!Array.isArray(products)) {
            throw new Error(
                "Products must be supplied as an array."
            );
        }

        if (isLocalMode()) {

            return await writePersistentStorage(
                STORAGE_KEYS.products,
                products
            );
        }

        const result = await callPublicGateway(
            "save_products",
            { products }
        );

        return Array.isArray(result.products)
            ? result.products
            : products;
    }

    // ==========================================
    // 15. CART
    // ==========================================

    function getCart() {
        return readStorage(STORAGE_KEYS.cart, []);
    }

    function saveCart(cart) {

        if (!Array.isArray(cart)) {
            throw new Error(
                "Your cart must be an array."
            );
        }

        writeStorage(STORAGE_KEYS.cart, cart);

        return cart;
    }

    function clearCart() {
        removeStorage(STORAGE_KEYS.cart);
    }

    // ==========================================
    // 16. CURRENT ORDER
    // ==========================================

    function getCurrentOrder() {
        return readStorage(STORAGE_KEYS.currentOrder, null);
    }

    function saveCurrentOrder(order) {

        writeStorage(
            STORAGE_KEYS.currentOrder,
            order
        );

        return order;
    }

    function clearCurrentOrder() {
        removeStorage(STORAGE_KEYS.currentOrder);
    }

    // ==========================================
    // 17. LOCAL ORDERS
    // ==========================================

    function getLocalOrders() {
        return readStorage(STORAGE_KEYS.orders, []);
    }

    function saveLocalOrders(orders) {

        if (!Array.isArray(orders)) {
            throw new Error(
                "Orders must be supplied as an array."
            );
        }

        writeStorage(STORAGE_KEYS.orders, orders);

        return orders;
    }

    // ==========================================
    // 18. CREATE ORDER
    // ==========================================

    async function saveOrder(order) {

        if (!isPlainObject(order)) {
            throw new Error("Invalid order information.");
        }

        if (isLocalMode()) {

            const orders = getLocalOrders();

            orders.unshift(order);

            saveLocalOrders(orders);

            return order;
        }

        throw new Error(
            "Public customer order submission has not been connected yet. Your order has not been submitted."
        );
    }

    // ==========================================
    // 19. READ PUBLIC ORDERS
    // ==========================================

    async function getPublicOrders() {

        const result = await callPublicGateway(
            "get_orders"
        );

        return Array.isArray(result.orders)
            ? result.orders
            : [];
    }

    // ==========================================
    // 20. UPDATE ORDER STATUS
    // ==========================================

    async function updateOrderStatus(orderId, status) {

        if (isLocalMode()) {

            const orders = getLocalOrders();

            const updatedOrders = orders.map(order => {

                const matches =
                    String(order.id) === String(orderId) ||
                    String(order.orderNumber) === String(orderId) ||
                    String(order.order_number) === String(orderId);

                return matches
                    ? { ...order, status }
                    : order;
            });

            saveLocalOrders(updatedOrders);

            return updatedOrders;
        }

        return await callPublicGateway(
            "update_order_status",
            {
                orderId,
                status
            }
        );
    }

    // ==========================================
    // 21. EXPOSE API
    // ==========================================

    window.CafeConnection = {

        initialize,
        refreshConnectionMode,
        getConnectionStatus,

        getMode,
        isPublicMode,
        isLocalMode,

        getSupabase,
        getPlatformSupabase,
        getPlatformConfig,

        invokeOAuth,
        startSupabaseConnection,
        listSupabaseProjects,
        selectSupabaseProject,

        signUp,
        signIn,
        signOut,
        getCurrentUser,
        sendPasswordReset,
        updatePassword,

        getOwnerStatus,
        isOwner,
        requireOwner,

        callPublicGateway,

        getSettings,
        getLocalSettings,
        saveSettings,

        getProducts,
        saveProducts,

        getCart,
        saveCart,
        clearCart,

        getCurrentOrder,
        saveCurrentOrder,
        clearCurrentOrder,

        getLocalOrders,
        saveLocalOrders,
        saveOrder,
        getPublicOrders,
        updateOrderStatus
    };

})();
