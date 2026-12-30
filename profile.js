
document.addEventListener("DOMContentLoaded", async () => {

    // ==========================================
    // 1. SELECT PROFILE ELEMENTS
    // ==========================================

    const guestProfile = document.getElementById("guestProfile");
    const customerProfile = document.getElementById("customerProfile");

    const profileName = document.getElementById("profileName");
    const displayName = document.getElementById("displayName");
    const displayEmail = document.getElementById("displayEmail");
    const displayPhone = document.getElementById("displayPhone");

    const editProfileBtn = document.getElementById("editProfileBtn");
    const editProfileForm = document.getElementById("editProfileForm");
    const cancelEditBtn = document.getElementById("cancelEditBtn");

    const editName = document.getElementById("editName");
    const editPhone = document.getElementById("editPhone");

    const signOutBtn = document.getElementById("signOutBtn");
    const logoutModal = document.getElementById("logoutModal");
    const cancelLogout = document.getElementById("cancelLogout");
    const confirmLogoutBtn = document.getElementById("confirmLogout");

    const rewardsProfileLink =
        document.getElementById("rewardsProfileLink");


    // ==========================================
    // 2. CHECK SHARED CONNECTION
    // ==========================================

    if (!window.CafeConnection) {

        console.error("CafeConnection has not loaded.");

        alert("The profile connection could not load. Please refresh.");

        return;
    }


    // ==========================================
    // 3. LOAD BUSINESS SETTINGS
    // ==========================================

    const settings = window.CafeConnection.getLocalSettings();

    const businessName =
        settings.businessName || "My Business";

    const siteBusinessName =
        document.getElementById("siteBusinessName");

    const footerBusinessName =
        document.getElementById("footerBusinessName");

    if (siteBusinessName) {
        siteBusinessName.textContent = businessName;
    }

    if (footerBusinessName) {
        footerBusinessName.textContent = businessName;
    }

    document.title = `My Profile | ${businessName}`;


    // ==========================================
    // 4. OPTIONAL REWARDS VISIBILITY
    // ==========================================

    function updateRewardsVisibility() {

        const enabled = settings.rewardsEnabled === true;

        if (rewardsProfileLink) {
            rewardsProfileLink.hidden = !enabled;
        }
    }

    updateRewardsVisibility();


    // ==========================================
    // 5. LOCAL PREVIEW MODE
    // ==========================================

    if (window.CafeConnection.isLocalMode()) {

        if (guestProfile) {
            guestProfile.hidden = false;
        }

        if (customerProfile) {
            customerProfile.hidden = true;
        }

        return;
    }


    // ==========================================
    // 6. GET SUPABASE CLIENT
    // ==========================================

    let supabase;

    try {

        supabase = await window.CafeConnection.getSupabase();

    } catch (error) {

        console.error("Connection error:", error);

        alert("Could not connect to your account. Please try again.");

        return;
    }


    // ==========================================
    // 7. GET CURRENT CUSTOMER
    // ==========================================

    let { data, error } = await supabase.auth.getUser();

    if (error) {

        console.error("Could not retrieve user:", error.message);

        alert("Could not load your profile. Please try again.");

        return;
    }

    let user = data.user;


    // ==========================================
    // 8. SHOW GUEST OR CUSTOMER PROFILE
    // ==========================================

    if (!user) {

        if (guestProfile) {
            guestProfile.hidden = false;
        }

        if (customerProfile) {
            customerProfile.hidden = true;
        }

        return;
    }

    if (guestProfile) {
        guestProfile.hidden = true;
    }

    if (customerProfile) {
        customerProfile.hidden = false;
    }


    // ==========================================
    // 9. DISPLAY CUSTOMER DETAILS
    // ==========================================

    function displayCustomerDetails() {

        const name =
            user.user_metadata?.full_name || "Customer";

        const phone =
            user.user_metadata?.phone || "Not added yet";

        if (profileName) {
            profileName.textContent = name;
        }

        if (displayName) {
            displayName.textContent = name;
        }

        if (displayEmail) {
            displayEmail.textContent = user.email || "";
        }

        if (displayPhone) {
            displayPhone.textContent = phone;
        }
    }

    displayCustomerDetails();


    // ==========================================
    // 10. OPEN EDIT PROFILE
    // ==========================================

    if (editProfileBtn) {

        editProfileBtn.addEventListener("click", () => {

            if (!editProfileForm) return;

            editProfileForm.hidden = false;

            if (editName) {
                editName.value =
                    user.user_metadata?.full_name || "";
            }

            if (editPhone) {
                editPhone.value =
                    user.user_metadata?.phone || "";
            }
        });
    }


    // ==========================================
    // 11. CANCEL PROFILE EDITING
    // ==========================================

    if (cancelEditBtn) {

        cancelEditBtn.addEventListener("click", () => {

            if (editProfileForm) {
                editProfileForm.hidden = true;
            }
        });
    }


    // ==========================================
    // 12. SAVE PROFILE CHANGES
    // ==========================================

    if (editProfileForm) {

        editProfileForm.addEventListener("submit", async (event) => {

            event.preventDefault();

            const newName = editName?.value.trim() || "";
            const newPhone = editPhone?.value.trim() || "";

            if (!newName) {

                alert("Please enter your full name.");

                return;
            }

            try {

                const { data, error } = await supabase.auth.updateUser({

                    data: {
                        full_name: newName,
                        phone: newPhone
                    }

                });

                if (error) {
                    throw error;
                }

                user = data.user;

                displayCustomerDetails();

                editProfileForm.hidden = true;

                alert("Your profile has been updated successfully!");

            } catch (error) {

                console.error("Profile update error:", error);

                alert(
                    error.message || "Could not update your profile."
                );
            }
        });
    }


    // ==========================================
    // 13. OPEN LOGOUT CONFIRMATION
    // ==========================================

    if (signOutBtn) {

        signOutBtn.addEventListener("click", () => {

            if (logoutModal) {
                logoutModal.hidden = false;
            }
        });
    }


    // ==========================================
    // 14. CANCEL LOGOUT
    // ==========================================

    if (cancelLogout) {

        cancelLogout.addEventListener("click", () => {

            if (logoutModal) {
                logoutModal.hidden = true;
            }
        });
    }


    // ==========================================
    // 15. CONFIRM LOGOUT
    // ==========================================

    if (confirmLogoutBtn) {

        confirmLogoutBtn.addEventListener("click", async () => {

            try {

                const { error } = await supabase.auth.signOut();

                if (error) {
                    throw error;
                }

                window.location.href = "index.html";

            } catch (error) {

                console.error("Logout error:", error);

                alert(
                    error.message || "Could not sign out. Please try again."
                );
            }
        });
    }

});
