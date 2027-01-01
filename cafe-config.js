
/* ============================================
   CAFE CUSTOMISER
   CENTRAL BUSINESS CONFIGURATION
============================================ */

(function () {
    "use strict";

    // ==========================================
    // 1. PLATFORM MODE
    // ==========================================

    const APP_MODE = "local";


    // ==========================================
    // 2. PLATFORM SUPABASE
    // ==========================================

    const SUPABASE_URL =
        "https://cpytvevvafcybkppzqde.supabase.co";

    const SUPABASE_PUBLISHABLE_KEY =
        "sb_publishable_n467pzTgWxvNe6lfUufqHg_LZUYUoAW";


    // ==========================================
    // 3. CUSTOMER GATEWAY
    // ==========================================

    const CUSTOMER_GATEWAY_URL =
        "https://cpytvevvafcybkppzqde.supabase.co/functions/v1/cafe-customer-gateway";


    // ==========================================
    // 4. PLATFORM CONFIGURATION
    // ==========================================

    window.CAFE_APP_MODE = APP_MODE;

    window.CAFE_PUBLIC_CONFIG = {
        supabaseUrl: SUPABASE_URL,
        supabasePublishableKey: SUPABASE_PUBLISHABLE_KEY
    };


    // ==========================================
    // 5. CUSTOMER WEBSITE CONFIGURATION
    // ==========================================

    // The deployment system will supply the
    // correct Business ID for each owner's website.
    // Never hardcode one owner's ID here.

    const deploymentConfig =
        window.CAFE_DEPLOYMENT_CONFIG || {};

    window.CAFE_CUSTOMER_CONFIG = {

        gatewayUrl: CUSTOMER_GATEWAY_URL,

        businessId: deploymentConfig.businessId || "",

        supabaseUrl: deploymentConfig.supabaseUrl || "",

        supabasePublishableKey:
            deploymentConfig.supabasePublishableKey || ""

    };

})();
