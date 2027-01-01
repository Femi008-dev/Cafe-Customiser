
/* ============================================
   CAFE CUSTOMISER
   SHARED CONNECTION & AUTHENTICATION SYSTEM

   LOCAL MODE:
   - IndexedDB is the primary storage for
     business settings and products.
   - Old localStorage data is migrated safely.
   - No duplicate large localStorage backups.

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
     implemented in this owner connection system.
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

    // ==========================================
    // 3. READ PERSISTENT STORAGE
    // ==========================================

    async function readPersistentStorage(key, fallback) {

        const db = await openDatabase();

        const indexedData = await new Promise((resolve, reject) => {

            const transaction = db.transaction(
                OBJECT_STORE,
                "readonly"
            );

            const request = transaction
                .objectStore(OBJECT_STORE)
                .get(key);

            request.onsuccess = () => {
                resolve(request.result);
            };

            request.onerror = () => {
                reject(
                    request.error ||
                    new Error("Could not read saved business data.")
                );
            };
        });

        // IndexedDB already contains the data.
        if (indexedData !== undefined) {
            return indexedData;
        }

        // Recover data from the old localStorage system.
        const oldData = readStorage(key, fallback);

        const oldDataExists = hasStorage(key);

        if (!oldDataExists) {
            return fallback;
        }

        // Migrate the old data into IndexedDB.
        try {

            await new Promise((resolve, reject) => {

                const transaction = db.transaction(
                    OBJECT_STORE,
                    "readwrite"
                );

                transaction.objectStore(OBJECT_STORE)
                    .put(oldData, key);

                transaction.oncomplete = resolve;

                transaction.onerror = () => {
                    reject(
                        transaction.error ||
                        new Error("Storage migration failed.")
                    );
                };

                transaction.onabort = () => {
                    reject(
                        transaction.error ||
                        new Error("Storage migration was interrupted.")
                    );
                };
            });

            // Delete old copy only after successful migration.
            try {
                localStorage.removeItem(key);
            } catch (error) {
                console.warn(
                    "Old localStorage copy could not be removed:",
                    error
                );
            }

        } catch (error) {

            console.warn(
                "Could not migrate old browser data:",
                error
            );

            // Preserve the old data if migration fails.
        }

        return oldData;
    }

    // ==========================================
    // 4. WRITE PERSISTENT STORAGE
    // ==========================================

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

                // IndexedDB is now the primary storage.
                // Remove the previous duplicate copy.
                try {
                    localStorage.removeItem(key);
                } catch (error) {
                    console.warn(
                        "Old localStorage copy could not be removed:",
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

    // ==========================================
    // 5. REMOVE PERSISTENT STORAGE
    // ==========================================

    async function removePersistentStorage(key) {

        const db = await openDatabase();

        return new Promise((resolve, reject) => {

            const transaction = db.transaction(
                OBJECT_STORE,
                "readwrite"
            );

            transaction.objectStore(OBJECT_STORE).delete(key);

            transaction.oncomplete = () => {

                try {
                    localStorage.removeItem(key);
                } catch (error) {
                    console.warn(error);
                }

                resolve(true);
            };

            transaction.onerror = () => {
                reject(transaction.error);
            };

            transaction.onabort = () => {
                reject(transaction.error);
            };
        });
    }

    // ==========================================
    // 6. BROWSER STORAGE PERSISTENCE REQUEST
    // ==========================================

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
    // 7. LEGACY STORAGE HELPERS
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

        try {

            localStorage.setItem(
                key,
                JSON.stringify(value)
            );

            return true;

        } catch (error) {

            console.warn(
                "Browser localStorage is full or unavailable:",
                key,
                error
            );

            return false;
        }
    }

    function removeStorage(key) {

        try {
            localStorage.removeItem(key);
        } catch (error) {
            console.warn("Could not remove local storage:", error);
        }
    }

    function hasStorage(key) {

        try {
            return localStorage.getItem(key) !== null;
        } catch {
            return false;
        }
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
    // 8. PLATFORM SUPABASE CONFIGURATION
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
    // 9. MODE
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
    // 10. PLATFORM SUPABASE CLIENT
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
    // 11. OWNER AUTHENTICATION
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
    // 12. SUPABASE OAUTH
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
    // 13. SECURE OWNER GATEWAY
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

    // 
    // ==========================================
    // 14. LOCAL DATA MIGRATION
    // ==========================================

    function getMigrationKey(ownerId, projectRef) {

        return (
            "cafePublicMigration:" +
            ownerId +
            ":" +
            projectRef
        );
    }

    // Creates a small fingerprint without storing
    // another copy of potentially large product images.
    function createMigrationFingerprint(settings, products) {

        const value = JSON.stringify({
            settings,
            products
        });

        let hash = 2166136261;

        for (let i = 0; i < value.length; i++) {

            hash ^= value.charCodeAt(i);

            hash = Math.imul(hash, 16777619);
        }

        return (
            (hash >>> 0).toString(16) +
            "-" +
            value.length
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

        // Check whether this exact local data was
        // already successfully transferred.
        const migrationKey = getMigrationKey(
            ownerId,
            projectRef
        );

        const fingerprint = createMigrationFingerprint(
            localSettings,
            localProducts
        );

        const previousMigration = await readPersistentStorage(
            migrationKey,
            null
        );

        if (
            previousMigration &&
            previousMigration.status === "complete" &&
            previousMigration.fingerprint === fingerprint
        ) {

            return {
                migrated: false,
                conflict: false,
                message:
                    "Your existing business data has already been transferred to Supabase."
            };
        }

        // Retrieve existing remote data.
        const remoteSettingsResult =
            await invokeGateway("get_settings");

        const remoteProductsResult =
            await invokeGateway("get_products");

        const remoteSettings =
            isPlainObject(remoteSettingsResult.settings)
                ? remoteSettingsResult.settings
                : {};

        const remoteProducts =
            Array.isArray(remoteProductsResult.products)
                ? remoteProductsResult.products
                : [];

        // Determine whether local data exists.
        const localHasSettings =
            hasObjectContent(localSettings);

        const localHasProducts =
            localProducts.length > 0;

        const localHasData =
            localHasSettings || localHasProducts;

        // ======================================
        // MERGE BUSINESS SETTINGS
        // ======================================

        let mergedSettings = {
            ...remoteSettings,
            ...localSettings
        };

        if (localHasSettings) {

            const businessName = String(
                localSettings.businessName ||
                remoteSettings.businessName ||
                ""
            ).trim();

            if (businessName) {

                // Make sure the permanent Business ID
                // exists before saving the migrated settings.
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
                        "Your Business ID could not be confirmed. Your local data has been preserved."
                    );
                }

                mergedSettings.businessId = businessId;
            }

            // Local settings take priority when
            // the same setting exists in both places.
            await invokeGateway(
                "save_settings",
                {
                    settings: mergedSettings
                }
            );
        }

        // ======================================
        // MERGE PRODUCTS
        // ======================================

        if (localHasProducts) {

            const productMap = new Map();

            // Add existing Supabase products first.
            for (const product of remoteProducts) {

                if (!isPlainObject(product)) {
                    throw new Error(
                        "An existing Supabase product could not be read safely."
                    );
                }

                const productId = String(
                    product.id ||
                    product.product_id ||
                    ""
                ).trim();

                if (!productId) {
                    throw new Error(
                        "An existing Supabase product has no ID. Your products have been preserved."
                    );
                }

                productMap.set(
                    productId,
                    {
                        ...product,
                        id: productId
                    }
                );
            }

            // Add local products.
            // If an ID already exists, the local
            // version takes priority.
            for (const product of localProducts) {

                if (!isPlainObject(product)) {
                    throw new Error(
                        "One of your local products is invalid."
                    );
                }

                const productId = String(
                    product.id ||
                    product.product_id ||
                    ""
                ).trim();

                if (!productId) {
                    throw new Error(
                        "One of your local products has no ID. Please check your product list."
                    );
                }

                productMap.set(
                    productId,
                    {
                        ...product,
                        id: productId
                    }
                );
            }

            const mergedProducts = Array.from(
                productMap.values()
            );

            await invokeGateway(
                "save_products",
                {
                    products: mergedProducts
                }
            );
        }

        // ======================================
        // SAVE MIGRATION CONFIRMATION
        // ======================================

        // Only mark complete after all required
        // remote saves have succeeded.
        await writePersistentStorage(
            migrationKey,
            {
                status: "complete",
                fingerprint,
                completedAt: new Date().toISOString()
            }
        );

        if (!localHasData) {

            return {
                migrated: false,
                conflict: false,
                message:
                    "Your Supabase project is connected. There was no local business data to transfer."
            };
        }

        return {
            migrated: true,
            conflict: false,
            message:
                "Your local business settings and products have been successfully transferred and combined with your Supabase data."
        };
    }


    // ==========================================
    // 15. CONNECTION MODE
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
    // 16. INITIALISE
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
    // 17. BUSINESS SETTINGS + BUSINESS ID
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

        // Retrieve or create the permanent Business ID.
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

        const updatedSettings = {
            ...settings,
            businessId
        };

        // LOCAL MODE: IndexedDB only.
        if (isLocalMode()) {

            return await writePersistentStorage(
                STORAGE_KEYS.settings,
                updatedSettings
            );
        }

        // PUBLIC MODE: connected Supabase.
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
    // 18. PRODUCTS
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

        // LOCAL MODE: IndexedDB only.
        if (isLocalMode()) {

            return await writePersistentStorage(
                STORAGE_KEYS.products,
                products
            );
        }

        // PUBLIC MODE: connected Supabase.
        const result = await callPublicGateway(
            "save_products",
            { products }
        );

        return Array.isArray(result.products)
            ? result.products
            : products;
    }

    // ==========================================
    // 19. CART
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
    // 20. CURRENT ORDER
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
    // 21. LOCAL ORDERS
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
    // 22. CREATE ORDER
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
    // 23. READ PUBLIC ORDERS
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
    // 24. UPDATE ORDER STATUS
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
    // 25. EXPOSE API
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
