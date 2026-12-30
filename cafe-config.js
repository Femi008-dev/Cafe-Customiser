
/* ============================================
   CAFE CUSTOMISER
   CENTRAL BUSINESS CONFIGURATION
============================================ */

(function () {
    "use strict";

    // ==========================================
    // 1. WEBSITE MODE
    // ==========================================

    // Keep local while we complete and secure
    // the owner and customer systems.

    const APP_MODE = "local";


    // ==========================================
    // 2. SUPABASE CONNECTION
    // ==========================================

    const SUPABASE_URL =
        "https://cpytvevvafcybkppzqde.supabase.co";

    const SUPABASE_PUBLISHABLE_KEY =
        "sb_publishable_n467pzTgWxvNe6lfUufqHg_LZUYUoAW";


    // ==========================================
    // 3. GLOBAL CONFIGURATION
    // ==========================================

    window.CAFE_APP_MODE = APP_MODE;

    window.CAFE_PUBLIC_CONFIG = {
        supabaseUrl: SUPABASE_URL,
        supabasePublishableKey: SUPABASE_PUBLISHABLE_KEY
    };

})();
