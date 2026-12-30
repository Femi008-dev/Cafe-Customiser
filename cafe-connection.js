
/* ============================================
   CAFE CUSTOMISER
   SHARED CONNECTION & AUTHENTICATION SYSTEM

   OWNER AUTHENTICATION:
   - Always uses Café Customiser platform Supabase.
   - Same owner account in Local and Public Mode.

   LOCAL MODE:
   - Business data stays in browser storage.

   PUBLIC MODE:
   - Uses the buyer's saved project details.
   - Buyer Secret Key is never stored in localStorage.
   - Owner data operations use cafe-data-gateway.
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
        currentOrder: "brewCurrentOrder",
        services: "cafeServiceSettingsDraft"
    };

    let platformClient = null;
    let buyerClient = null;
    let platformConfigIdentifier = "";
    let buyerConfigIdentifier = "";

    const GATEWAY_FUNCTION = "cafe-data-gateway";

    // ==========================================
    // 2. STORAGE HELPERS
    // ==========================================

    function readStorage(key, fallback) {
        try {
            const value = localStorage.getItem(key);
            return value === null ? fallback : JSON.parse(value);
        } catch (error) {
            console.error("Storage read failed:", key, error);
            return fallback;
        }
    }

    function writeStorage(key, value) {
        localStorage.setItem(key, JSON.stringify(value));
    }

    function removeStorage(key) {
        localStorage.removeItem(key);
    }

    function makeId() {
        if (crypto.randomUUID) {
            return crypto.randomUUID();
        }

        return Date.now().toString(36) +
            Math.random().toString(36).slice(2);
    }

    function normaliseEmail(email) {
        return String(email || "").trim().toLowerCase();
    }

    // ==========================================
    // 3. SUPABASE CONFIGURATION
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

    // Always the Café Customiser platform project.
    function getPlatformConfig() {
        const config = window.CAFE_PUBLIC_CONFIG || {};

        const supabaseUrl = normaliseSupabaseUrl(
            config.supabaseUrl
        );

        const supabasePublishableKey = String(
            config.supabasePublishableKey || ""
        ).trim();

        if (
            !supabaseUrl ||
            !supabasePublishableKey ||
            !isValidSupabaseUrl(supabaseUrl)
        ) {
            throw new Error(
                "Your Café Customiser platform Supabase configuration is missing or invalid."
            );
        }

        return {
            supabaseUrl,
            supabasePublishableKey
        };
    }

    function getSavedServiceSettings() {
        return readStorage(STORAGE_KEYS.services, {});
    }

    // Only non-secret buyer details are stored here.
    function getPublicConfig() {
        const saved = getSavedServiceSettings();

        const supabaseUrl = normaliseSupabaseUrl(
            saved.supabaseUrl
        );

        const supabasePublishableKey = String(
            saved.supabasePublishableKey || ""
        ).trim();

        if (
            !supabaseUrl ||
            !supabasePublishableKey ||
            !isValidSupabaseUrl(supabaseUrl)
        ) {
            return null;
        }

        return {
            supabaseUrl,
            supabasePublishableKey
        };
    }

    // ==========================================
    // 4. MODE DETECTION
    // ==========================================

    function getMode() {
        return getPublicConfig() ? "public" : "local";
    }

    function isPublicMode() {
        return getMode() === "public";
    }

    function isLocalMode() {
        return getMode() === "local";
    }

    // ==========================================
    // 5. CREATE SUPABASE CLIENTS
    // ==========================================

    async function loadSupabaseLibrary() {
        return import(
            "https://esm.sh/@supabase/supabase-js@2"
        );
    }

    // Central platform client: owner authentication.
    async function getPlatformSupabase() {
        const config = getPlatformConfig();

        const identifier =
            config.supabaseUrl + "|" +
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

    // Buyer client: public-facing, non-secret client.
    async function getSupabase() {
        const config = getPublicConfig();

        if (!config) {
            return null;
        }

        const identifier =
            config.supabaseUrl + "|" +
            config.supabasePublishableKey;

        if (
            buyerClient &&
            buyerConfigIdentifier === identifier
        ) {
            return buyerClient;
        }

        const library = await loadSupabaseLibrary();

        buyerClient = library.createClient(
            config.supabaseUrl,
            config.supabasePublishableKey,
            {
                auth: {
                    persistSession: false,
                    autoRefreshToken: false,
                    detectSessionInUrl: false
                }
            }
        );

        buyerConfigIdentifier = identifier;

        return buyerClient;
    }

    async function initialize() {
        await getPlatformSupabase();

        if (isPublicMode()) {
            await getSupabase();
        }

        return true;
    }

    // ==========================================
    // 6. PLATFORM OWNER AUTHENTICATION
    // ==========================================

    async function signUp({
        email,
        password,
        fullName = "",
        emailRedirectTo
    }) {
        if (!email || !password) {
            throw new Error("Email and password are required.");
        }

        if (password.length < 8) {
            throw new Error(
                "Your password must contain at least 8 characters."
            );
        }

        const client = await getPlatformSupabase();

        const { data, error } = await client.auth.signUp({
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

        return data;
    }

    async function signOut() {
        const client = await getPlatformSupabase();

        const { error } = await client.auth.signOut();

        if (error) throw error;

        return true;
    }

    async function getCurrentUser() {
        const client = await getPlatformSupabase();

        const { data, error } = await client.auth.getUser();

        if (error || !data.user) {
            return null;
        }

        return data.user;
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

        const { data, error } = await client.auth.updateUser({
            password
        });

        if (error) throw error;

        return data;
    }

    // ==========================================
    // 7. CONNECT BUYER'S SUPABASE PROJECT
    // ==========================================

    async function connectBuyerProject({
        supabaseUrl,
        supabasePublishableKey,
        supabaseSecretKey
    }) {
        const cleanUrl = normaliseSupabaseUrl(supabaseUrl);

        const publishableKey = String(
            supabasePublishableKey || ""
        ).trim();

        const secretKey = String(
            supabaseSecretKey || ""
        ).trim();

        if (!cleanUrl || !isValidSupabaseUrl(cleanUrl)) {
            throw new Error("Enter a valid Supabase project URL.");
        }

        if (!publishableKey) {
            throw new Error("Enter your Supabase Publishable Key.");
        }

        if (!secretKey) {
            throw new Error("Enter your Supabase Secret Key.");
        }

        const user = await getCurrentUser();

        if (!user) {
            throw new Error(
                "Please log in to your Café Customiser owner account first."
            );
        }

        const client = await getPlatformSupabase();

        const { data: sessionData, error: sessionError } =
            await client.auth.getSession();

        if (sessionError) throw sessionError;

        if (!sessionData.session?.access_token) {
            throw new Error(
                "Your owner session has expired. Please log in again."
            );
        }

        // Secret key is sent directly to the secure
        // connect-buyer-project Edge Function.
        // It is never stored in browser storage.

        const { data, error } = await client.functions.invoke(
            "connect-buyer-project",
            {
                body: {
                    projectUrl: cleanUrl,
                    publishableKey,
                    secretKey
                }
            }
        );

        if (error) {
            throw new Error(
                error.message ||
                "Could not connect your Supabase project."
            );
        }

        if (!data || data.success !== true) {
            throw new Error(
                data?.error ||
                "The Supabase connection could not be confirmed."
            );
        }

        // Store only non-secret connection details.
        const existing = getSavedServiceSettings();

        writeStorage(STORAGE_KEYS.services, {
            ...existing,
            supabaseUrl: cleanUrl,
            supabasePublishableKey: publishableKey
        });

        buyerClient = null;
        buyerConfigIdentifier = "";

        return data;
    }

    // ==========================================
    // 8. OWNER VERIFICATION
    // ==========================================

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

    // ==========================================
    // 9. SECURE PUBLIC DATA GATEWAY
    // ==========================================

    /*
      Owner data requests go through the platform
      cafe-data-gateway Edge Function.

      The gateway:
      1. Verifies the platform owner's access token.
      2. Finds the buyer connection belonging to that user.
      3. Decrypts the buyer Secret Key on the server.
      4. Performs the requested operation server-side.

      The browser never receives the buyer Secret Key.
    */

    async function callPublicGateway(action, payload = {}) {
        if (!isPublicMode()) {
            throw new Error(
                "The secure gateway is only available in Public Mode."
            );
        }

        await requireOwner();

        const client = await getPlatformSupabase();

        const { data, error } = await client.functions.invoke(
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

        if (data.success === false || data.error) {
            throw new Error(
                data.error ||
                "The secure data request was unsuccessful."
            );
        }

        // The gateway returns its operation result in data.
        return Object.prototype.hasOwnProperty.call(data, "data")
            ? data.data
            : data;
    }

    // ==========================================
    // 10. BUSINESS SETTINGS
    // ==========================================

    async function getSettings() {
        if (isLocalMode()) {
            return readStorage(STORAGE_KEYS.settings, {});
        }

        const result = await callPublicGateway(
            "get_settings"
        );

        return result || {};
    }

    async function getLocalSettings() {
        return readStorage(STORAGE_KEYS.settings, {});
    }

    async function saveSettings(settings) {
        if (isLocalMode()) {
            writeStorage(STORAGE_KEYS.settings, settings);

            return settings;
        }

        await requireOwner();

        const result = await callPublicGateway(
            "save_settings",
            { settings }
        );

        return result || settings;
    }

    // ==========================================
    // 11. PRODUCTS
    // ==========================================

    async function getProducts() {
        if (isLocalMode()) {
            return readStorage(STORAGE_KEYS.products, []);
        }

        const result = await callPublicGateway(
            "get_products"
        );

        return Array.isArray(result) ? result : [];
    }

    async function saveProducts(products) {
        if (!Array.isArray(products)) {
            throw new Error(
                "Products must be supplied as an array."
            );
        }

        if (isLocalMode()) {
            writeStorage(STORAGE_KEYS.products, products);

            return products;
        }

        await requireOwner();

        const result = await callPublicGateway(
            "save_products",
            { products }
        );

        return Array.isArray(result) ? result : products;
    }

    // ==========================================
    // 12. CART
    // ==========================================

    function getCart() {
        return readStorage(STORAGE_KEYS.cart, []);
    }

    function saveCart(cart) {
        writeStorage(STORAGE_KEYS.cart, cart);

        return cart;
    }

    function clearCart() {
        removeStorage(STORAGE_KEYS.cart);
    }

    // ==========================================
    // 13. CURRENT ORDER
    // ==========================================

    function getCurrentOrder() {
        return readStorage(STORAGE_KEYS.currentOrder, null);
    }

    function saveCurrentOrder(order) {
        writeStorage(STORAGE_KEYS.currentOrder, order);

        return order;
    }

    function clearCurrentOrder() {
        removeStorage(STORAGE_KEYS.currentOrder);
    }

    // ==========================================
    // 14. LOCAL ORDERS
    // ==========================================

    function getLocalOrders() {
        return readStorage(STORAGE_KEYS.orders, []);
    }

    function saveLocalOrders(orders) {
        writeStorage(STORAGE_KEYS.orders, orders);

        return orders;
    }

    // ==========================================
    // 15. CREATE ORDER
    // ==========================================

    async function saveOrder(order) {
        if (isLocalMode()) {
            const orders = getLocalOrders();

            orders.unshift(order);

            saveLocalOrders(orders);

            return order;
        }

        /*
          Customer order submission must use a separate
          customer-facing operation.

          The owner gateway requires a Café Customiser
          owner session. A customer must not be required
          to log in to the owner's platform account.
        */

        throw new Error(
            "Public customer order submission has not been connected yet. Your order has not been submitted."
        );
    }

    // ==========================================
    // 16. READ PUBLIC ORDERS
    // ==========================================

    async function getPublicOrders() {
        await requireOwner();

        const result = await callPublicGateway(
            "get_orders"
        );

        return Array.isArray(result) ? result : [];
    }

    // ==========================================
    // 17. UPDATE ORDER STATUS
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

        await requireOwner();

        return await callPublicGateway(
            "update_order_status",
            {
                orderId,
                status
            }
        );
    }

    // ==========================================
    // 18. EXPOSE SHARED CONNECTION API
    // ==========================================

    window.CafeConnection = {
        // Mode
        initialize,
        getMode,
        isPublicMode,
        isLocalMode,

        // Supabase
        getSupabase,
        getPlatformSupabase,
        getPublicConfig,
        getPlatformConfig,

        // Buyer project connection
        connectBuyerProject,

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
