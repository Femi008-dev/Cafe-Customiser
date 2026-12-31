
/* ============================================
   CAFE CUSTOMISER
   SHARED CONNECTION & AUTHENTICATION SYSTEM

   PLATFORM AUTHENTICATION:
   - Uses Café Customiser platform Supabase.

   LOCAL MODE:
   - Business data stays in browser storage.
   - Local Mode is the default.

   SUPABASE OAUTH:
   - Owner authorises Café Customiser.
   - Owner selects their Supabase project.
   - OAuth tokens remain encrypted server-side.

   PUBLIC MODE:
   - Uses cafe-data-gateway.
   - Gateway must respond successfully.
   - Local data is checked before migration.
   - Existing remote data is protected.

   IMPORTANT:
   - Logging out never deletes business settings
     or products.
   - Customer authentication is separate.
   - Public customer order submission is not
     implemented in this connection system yet.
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

    const GATEWAY_FUNCTION = "cafe-data-gateway";
    const OAUTH_FUNCTION = "supabase-oauth";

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
    // 2. STORAGE HELPERS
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
    // 3. PLATFORM SUPABASE CONFIGURATION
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
        const config =
            window.CAFE_PUBLIC_CONFIG || {};

        const supabaseUrl =
            normaliseSupabaseUrl(
                config.supabaseUrl
            );

        const supabasePublishableKey =
            String(
                config.supabasePublishableKey || ""
            ).trim();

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
    // 4. MODE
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
    // 5. PLATFORM SUPABASE CLIENT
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
    // 6. OWNER AUTHENTICATION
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
            throw new Error(
                "Please log in to continue."
            );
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
                        full_name: String(
                            fullName || ""
                        ).trim()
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

        // Login succeeds even if the optional
        // buyer Supabase connection is unavailable.
        await refreshConnectionMode();

        return data;
    }

    async function signOut() {
        const client = await getPlatformSupabase();

        const { error } =
            await client.auth.signOut();

        if (error) throw error;

        // Reset connection mode only.
        // DO NOT delete business settings/products.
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

    async function sendPasswordReset(
        email,
        redirectTo
    ) {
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
            await client.auth.updateUser({
                password
            });

        if (error) throw error;

        return data;
    }

    // ==========================================
    // 7. SUPABASE OAUTH
    // ==========================================

    async function invokeOAuth(body) {
        const client = await getPlatformSupabase();

        const { data, error } =
            await client.functions.invoke(
                OAUTH_FUNCTION,
                { body }
            );

        if (error) {
            console.error(
                "Supabase OAuth error:",
                error
            );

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

        if (
            data.success === false ||
            data.error
        ) {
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

            selectedProject:
                data.selected_project || null
        };
    }

    async function selectSupabaseProject(projectRef) {
        await requireOwner();

        const ref = String(projectRef || "")
            .trim();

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
    // 8. SECURE GATEWAY REQUEST
    // ==========================================

    async function invokeGateway(
        action,
        payload = {}
    ) {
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
            console.error(
                "Café Customiser gateway error:",
                error
            );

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

        if (
            data.success === false ||
            data.error
        ) {
            throw new Error(
                data.error ||
                data.message ||
                "The secure data request was unsuccessful."
            );
        }

        return data;
    }

    async function callPublicGateway(
        action,
        payload = {}
    ) {
        if (!isPublicMode()) {
            throw new Error(
                "Public Mode is not enabled. Your information is still stored locally."
            );
        }

        return await invokeGateway(
            action,
            payload
        );
    }

    // ==========================================
    // 9. LOCAL DATA MIGRATION
    // ==========================================

    function getMigrationKey(
        ownerId,
        projectRef
    ) {
        return (
            "cafePublicMigration:" +
            ownerId +
            ":" +
            projectRef
        );
    }

    async function migrateLocalData(
        ownerId,
        projectRef
    ) {
        const migrationKey = getMigrationKey(
            ownerId,
            projectRef
        );

        // Preserve and inspect browser data first.
        // Never remove these records during migration.

        const hasLocalSettings = hasStorage(
            STORAGE_KEYS.settings
        );

        const hasLocalProducts = hasStorage(
            STORAGE_KEYS.products
        );

        const localSettings = readStorage(
            STORAGE_KEYS.settings,
            {}
        );

        const localProducts = readStorage(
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

        // Check that the selected project is reachable.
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

        // Protect existing remote data.
        if (remoteHasData) {
            localStorage.setItem(
                migrationKey,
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

        // Do not permanently mark an empty browser
        // as migrated. The owner may add data later.
        if (!localHasData) {
            return {
                migrated: false,
                conflict: false,
                message:
                    "Your Supabase project is connected. No existing browser data needs migrating."
            };
        }

        // Transfer local settings if available.
        if (
            hasLocalSettings &&
            hasObjectContent(localSettings)
        ) {
            await invokeGateway(
                "save_settings",
                {
                    settings: localSettings
                }
            );
        }

        // Transfer local products if available.
        if (
            hasLocalProducts &&
            localProducts.length > 0
        ) {
            await invokeGateway(
                "save_products",
                {
                    products: localProducts
                }
            );
        }

        // Mark complete only after successful saves.
        localStorage.setItem(
            migrationKey,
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
    // 10. DETECT CONNECTION AND MODE
    // ==========================================

    async function refreshConnectionMode() {
        // Always begin in Local Mode.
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

            // Check whether a buyer project has
            // actually been selected.
            const data = await invokeOAuth({
                action: "list_projects"
            });

            const selectedProject =
                data.selected_project || null;

            // No selected project = Local Mode.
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

            if (
                !/^[a-z0-9]{20}$/.test(
                    selectedProject.ref
                )
            ) {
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

            // Verify gateway access and safely
            // migrate browser data if appropriate.
            const migrationResult =
                await migrateLocalData(
                    user.id,
                    selectedProject.ref
                );

            // Enable Public Mode only after the
            // gateway checks have succeeded.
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

            // Any connection failure returns
            // the system to browser storage.
            currentMode = "local";

            setConnectionStatus({
                connected: false,
                project: null,
                message:
                    "Supabase is unavailable. Your business data will use browser storage.",
                error:
                    error.message ||
                    "The connection could not be completed.",
                migration: "failed"
            });

            return "local";
        }
    }

    // ==========================================
    // 11. INITIALISE CONNECTION
    // ==========================================

    async function initialize() {
        if (initializationPromise) {
            return initializationPromise;
        }

        initializationPromise = (async function () {
            await getPlatformSupabase();

            // Local Mode is the starting point.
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
    // 12. BUSINESS SETTINGS
    // ==========================================

    async function getSettings() {
        if (isLocalMode()) {
            return readStorage(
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
        return readStorage(
            STORAGE_KEYS.settings,
            {}
        );
    }

    async function saveSettings(settings) {
        if (!isPlainObject(settings)) {
            throw new Error(
                "Invalid business settings."
            );
        }

        if (isLocalMode()) {
            writeStorage(
                STORAGE_KEYS.settings,
                settings
            );

            return settings;
        }

        const result = await callPublicGateway(
            "save_settings",
            { settings }
        );

        return result.settings || settings;
    }

    // ==========================================
    // 13. PRODUCTS
    // ==========================================

    async function getProducts() {
        if (isLocalMode()) {
            return readStorage(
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
            writeStorage(
                STORAGE_KEYS.products,
                products
            );

            return products;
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
    // 14. CART
    // ==========================================

    function getCart() {
        return readStorage(
            STORAGE_KEYS.cart,
            []
        );
    }

    function saveCart(cart) {
        if (!Array.isArray(cart)) {
            throw new Error(
                "Your cart must be an array."
            );
        }

        writeStorage(
            STORAGE_KEYS.cart,
            cart
        );

        return cart;
    }

    function clearCart() {
        removeStorage(STORAGE_KEYS.cart);
    }

    // ==========================================
    // 15. CURRENT ORDER
    // ==========================================

    function getCurrentOrder() {
        return readStorage(
            STORAGE_KEYS.currentOrder,
            null
        );
    }

    function saveCurrentOrder(order) {
        writeStorage(
            STORAGE_KEYS.currentOrder,
            order
        );

        return order;
    }

    function clearCurrentOrder() {
        removeStorage(
            STORAGE_KEYS.currentOrder
        );
    }

    // ==========================================
    // 16. LOCAL ORDERS
    // ==========================================

    function getLocalOrders() {
        return readStorage(
            STORAGE_KEYS.orders,
            []
        );
    }

    function saveLocalOrders(orders) {
        if (!Array.isArray(orders)) {
            throw new Error(
                "Orders must be supplied as an array."
            );
        }

        writeStorage(
            STORAGE_KEYS.orders,
            orders
        );

        return orders;
    }

    // ==========================================
    // 17. CREATE ORDER
    // ==========================================

    async function saveOrder(order) {
        if (!isPlainObject(order)) {
            throw new Error(
                "Invalid order information."
            );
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
    // 18. READ PUBLIC ORDERS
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
    // 19. UPDATE ORDER STATUS
    // ==========================================

    async function updateOrderStatus(
        orderId,
        status
    ) {
        if (isLocalMode()) {
            const orders = getLocalOrders();

            const updatedOrders = orders.map(
                order => {
                    const matches =
                        String(order.id) ===
                            String(orderId) ||
                        String(order.orderNumber) ===
                            String(orderId) ||
                        String(order.order_number) ===
                            String(orderId);

                    return matches
                        ? { ...order, status }
                        : order;
                }
            );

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
    // 20. EXPOSE SHARED CONNECTION API
    // ==========================================

    window.CafeConnection = {
        // Initialisation and connection status
        initialize,
        refreshConnectionMode,
        getConnectionStatus,

        getMode,
        isPublicMode,
        isLocalMode,

        // Platform Supabase
        getSupabase,
        getPlatformSupabase,
        getPlatformConfig,

        // OAuth
        invokeOAuth,
        startSupabaseConnection,
        listSupabaseProjects,
        selectSupabaseProject,

        // Authentication
        signUp,
        signIn,
        signOut,
        getCurrentUser,
        sendPasswordReset,
        updatePassword,

        // Owner verification
        getOwnerStatus,
        isOwner,
        requireOwner,

        // Gateway
        callPublicGateway,

        // Settings
        getSettings,
        getLocalSettings,
        saveSettings,

        // Products
        getProducts,
        saveProducts,

        // Cart
        getCart,
        saveCart,
        clearCart,

        // Current order
        getCurrentOrder,
        saveCurrentOrder,
        clearCurrentOrder,

        // Orders
        getLocalOrders,
        saveLocalOrders,
        saveOrder,
        getPublicOrders,
        updateOrderStatus
    };

})();
