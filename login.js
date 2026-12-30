
document.addEventListener("DOMContentLoaded", function () {

    // ==========================================
    // 1. SELECT THE SCREENS
    // ==========================================

    const welcomeScreen = document.querySelector(".welcome-card");
    const signinScreen = document.querySelector("#signinScreen");
    const signupScreen = document.querySelector("#signupScreen");

    // ==========================================
    // 2. SELECT THE BUTTONS
    // ==========================================

    const getStartedBtn = document.querySelector("#getStartedBtn");
    const createAccountBtn = document.querySelector("#createAccountBtn");
    const backToSigninBtn = document.querySelector("#backToSigninBtn");
    const guestBtn = document.querySelector("#guestBtn");

    // ==========================================
    // 3. SELECT THE FORMS
    // ==========================================

    const signupForm = document.querySelector("#signupForm");
    const signinForm = document.querySelector("#signinForm");

    // ==========================================
    // 4. CHECK REQUIRED ELEMENTS
    // ==========================================

    if (
        !welcomeScreen ||
        !signinScreen ||
        !signupScreen ||
        !getStartedBtn ||
        !createAccountBtn ||
        !backToSigninBtn ||
        !guestBtn ||
        !signupForm ||
        !signinForm
    ) {
        console.error("Some login page elements could not be found.");
        return;
    }

    // ==========================================
    // 5. GET THE SHARED SUPABASE CONNECTION
    // ==========================================

    async function getCustomerSupabase() {

        if (!window.CafeConnection) {
            throw new Error(
                "The café connection file has not loaded. Please refresh the page."
            );
        }

        if (!window.CafeConnection.isPublicMode()) {
            throw new Error(
                "Customer accounts are not activated in local preview mode. Connect your Supabase project and activate public mode first."
            );
        }

        return await window.CafeConnection.getSupabase();
    }

    // ==========================================
    // 6. CUSTOMER SIGN UP
    // ==========================================

    signupForm.addEventListener("submit", async function (event) {

        event.preventDefault();

        const fullName = signupForm.elements.fullName.value.trim();
        const email = signupForm.elements.email.value.trim();
        const password = signupForm.elements.password.value;

        if (!fullName || !email || !password) {
            alert("Please complete all the required fields.");
            return;
        }

        try {

            const supabase = await getCustomerSupabase();

            const { data, error } = await supabase.auth.signUp({

                email: email,

                password: password,

                options: {

                    emailRedirectTo:
                        `${window.location.origin}/home.html`,

                    data: {
                        full_name: fullName
                    }

                }

            });

            if (error) {
                throw error;
            }

            alert(
                "Account created successfully! Please check your email to confirm your account."
            );

            signupForm.reset();

            signupScreen.hidden = true;
            signinScreen.hidden = false;

        } catch (error) {

            console.error("Customer signup error:", error);

            alert(
                error.message || "Unable to create your account. Please try again."
            );

        }

    });

    // ==========================================
    // 7. CUSTOMER SIGN IN
    // ==========================================

    signinForm.addEventListener("submit", async function (event) {

        event.preventDefault();

        const email = signinForm.elements.email.value.trim();
        const password = signinForm.elements.password.value;

        if (!email || !password) {
            alert("Please enter your email and password.");
            return;
        }

        try {

            const supabase = await getCustomerSupabase();

            const { data, error } = await supabase.auth.signInWithPassword({

                email: email,

                password: password

            });

            if (error) {
                throw error;
            }

            alert("Welcome!");

            window.location.href = "home.html";

        } catch (error) {

            console.error("Customer login error:", error);

            alert(
                error.message || "Unable to sign in. Please check your details."
            );

        }

    });

    // ==========================================
    // 8. WELCOME SCREEN TO SIGN IN
    // ==========================================

    getStartedBtn.addEventListener("click", function () {

        welcomeScreen.hidden = true;
        signinScreen.hidden = false;

    });

    // ==========================================
    // 9. SIGN IN TO SIGN UP
    // ==========================================

    createAccountBtn.addEventListener("click", function () {

        signinScreen.hidden = true;
        signupScreen.hidden = false;

    });

    // ==========================================
    // 10. SIGN UP BACK TO SIGN IN
    // ==========================================

    backToSigninBtn.addEventListener("click", function () {

        signupScreen.hidden = true;
        signinScreen.hidden = false;

    });

    // ==========================================
    // 11. CONTINUE AS GUEST
    // ==========================================

    guestBtn.addEventListener("click", async function () {

        try {

            // In public mode, sign out any existing customer first.
            // In local preview mode, no Supabase account is needed.

            if (
                window.CafeConnection &&
                window.CafeConnection.isPublicMode()
            ) {

                const supabase =
                    await window.CafeConnection.getSupabase();

                const { error } = await supabase.auth.signOut();

                if (error) {
                    throw error;
                }

            }

            window.location.href = "home.html";

        } catch (error) {

            console.error("Guest access error:", error);

            alert(
                error.message || "Unable to continue as a guest."
            );

        }

    });

});
