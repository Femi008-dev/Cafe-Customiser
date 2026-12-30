
document.addEventListener("DOMContentLoaded", () => {

    // ======================================
    // 1. INITIAL SETUP
    // ======================================

    const connection = window.CafeConnection;

    const stampCount = document.getElementById("stampCount");
    const stampGrid = document.getElementById("stampGrid");
    const progressMessage = document.getElementById("progressMessage");
    const progressFill = document.getElementById("progressFill");
    const rewardStatus = document.getElementById("rewardStatus");
    const redeemRewardBtn = document.getElementById("redeemRewardBtn");
    const rewardsHistory = document.getElementById("rewardsHistory");

    const rewardsProgramName =
        document.getElementById("rewardsProgramName");

    const stampTargetDisplay =
        document.getElementById("stampTarget");

    const rewardDisplayNameElement =
        document.getElementById("rewardDisplayName");

    const rewardNote =
        document.getElementById("rewardNote");

    if (!connection) {
        console.error("CafeConnection has not loaded.");
        return;
    }


    // ======================================
    // 2. GET BUSINESS SETTINGS
    // ======================================

    const settings = connection.getLocalSettings();

    const businessName =
        settings.businessName || "My Business";

    const rewardsEnabled =
        settings.rewardsEnabled === true;

    const rewardTarget =
        Number(settings.rewardStampTarget) || 10;

    const rewardProgram =
        settings.rewardProgramName || "Loyalty Rewards";

    const rewardItemName =
        settings.rewardItemName || "reward";

    const rewardDisplayName =
        settings.rewardDisplayName || `Free ${rewardItemName}`;

    const rewardDescription =
        settings.rewardDescription || "";

    const rewardRules =
        settings.rewardRules || "";


    // ======================================
    // 3. CHECK WHETHER REWARDS ARE ENABLED
    // ======================================

    if (!rewardsEnabled) {

        document.title = `Rewards Unavailable | ${businessName}`;

        alert(
            "This business has not enabled a Rewards Programme."
        );

        window.location.replace("home.html");

        return;
    }


    // ======================================
    // 4. CHECK REQUIRED PAGE ELEMENTS
    // ======================================

    if (
        !stampCount ||
        !stampGrid ||
        !progressMessage ||
        !progressFill ||
        !rewardStatus ||
        !redeemRewardBtn ||
        !rewardsHistory
    ) {

        console.error("Rewards page elements are missing.");

        return;
    }


    // ======================================
    // 5. DISPLAY BUSINESS INFORMATION
    // ======================================

    document.title = `${rewardProgram} | ${businessName}`;

    const siteBusinessName =
        document.getElementById("siteBusinessName");

    if (siteBusinessName) {
        siteBusinessName.textContent = businessName;
    }

    if (rewardsProgramName) {
        rewardsProgramName.textContent = rewardProgram;
    }

    if (stampTargetDisplay) {
        stampTargetDisplay.textContent = rewardTarget;
    }

    if (rewardDisplayNameElement) {
        rewardDisplayNameElement.textContent = rewardDisplayName;
    }

    if (rewardNote) {

        rewardNote.textContent = rewardDescription ||
            `Collect ${rewardTarget} stamps to receive ${rewardDisplayName}.`;

    }


    // ======================================
    // 6. PUBLIC MODE CHECK
    // ======================================

    if (connection.isPublicMode()) {

        stampCount.textContent = "—";

        progressMessage.textContent =
            "Your online rewards account will appear here once the rewards database is connected.";

        rewardStatus.textContent =
            "Online rewards are not activated yet.";

        progressFill.style.width = "0%";

        redeemRewardBtn.disabled = true;

        rewardsHistory.innerHTML = `
            <p class="no-rewards">
                Your online reward activity will appear here.
            </p>
        `;

        return;
    }


    // ======================================
    // 7. LOCAL REWARDS STORAGE
    // ======================================

    const REWARDS_KEY = "brewRewards";

    function getSavedRewards() {

        try {

            const saved = JSON.parse(
                localStorage.getItem(REWARDS_KEY)
            );

            return {

                stamps: Math.max(
                    0,
                    Number(saved?.stamps) || 0
                ),

                processedOrders:
                    Array.isArray(saved?.processedOrders)
                        ? saved.processedOrders
                        : [],

                history:
                    Array.isArray(saved?.history)
                        ? saved.history
                        : []

            };

        } catch (error) {

            console.error("Could not read rewards:", error);

            return {
                stamps: 0,
                processedOrders: [],
                history: []
            };
        }
    }

    let rewardsData = getSavedRewards();


    // ======================================
    // 8. GET COMPLETED ORDERS
    // ======================================

    function getOrders() {

        return connection.getLocalOrders() || [];

    }


    // ======================================
    // 9. SAVE REWARDS
    // ======================================

    function saveRewards() {

        try {

            localStorage.setItem(
                REWARDS_KEY,
                JSON.stringify(rewardsData)
            );

        } catch (error) {

            console.error("Could not save rewards:", error);

            alert(
                "Your rewards could not be saved. " +
                "Please check your browser storage."
            );

        }
    }


    // ======================================
    // 10. CREATE STAMP CIRCLES
    // ======================================

    function createStampCircles() {

        stampGrid.innerHTML = "";

        for (let i = 1; i <= rewardTarget; i++) {

            const stamp = document.createElement("div");

            stamp.className = "stamp";

            stamp.textContent = i;

            stampGrid.appendChild(stamp);

        }
    }


    // ======================================
    // 11. AWARD STAMPS FOR COMPLETED ORDERS
    // ======================================

    function calculateRewards() {

        const orders = getOrders();

        let rewardsChanged = false;

        orders.forEach(order => {

            const status = String(order.status || "")
                .toLowerCase()
                .trim();

            // Only completed orders qualify.
            if (status !== "completed") {
                return;
            }

            const orderID = String(
                order.orderNumber || order.id || ""
            );

            if (!orderID) {
                return;
            }

            // Prevent duplicate stamps.
            if (
                rewardsData.processedOrders.includes(orderID)
            ) {
                return;
            }

            // Count product quantities.
            const productCount = (
                Array.isArray(order.items)
                    ? order.items
                    : []
            ).reduce((total, item) => {

                return total + Math.max(
                    0,
                    Number(item.quantity) || 0
                );

            }, 0);

            if (productCount <= 0) {
                return;
            }

            // Current earning rule:
            // One stamp per product unit purchased.
            rewardsData.stamps += productCount;

            rewardsData.processedOrders.push(orderID);

            rewardsData.history.unshift({

                message:
                    `${productCount} reward stamp` +
                    `${productCount === 1 ? "" : "s"} earned`,

                date: new Date().toLocaleDateString("en-NG"),

                orderNumber: orderID

            });

            rewardsChanged = true;

        });

        if (rewardsChanged) {
            saveRewards();
        }
    }


    // ======================================
    // 12. UPDATE STAMP DISPLAY
    // ======================================

    function updateStampDisplay() {

        const currentStamps =
            rewardsData.stamps % rewardTarget;

        const hasReward =
            rewardsData.stamps >= rewardTarget;

        const displayStamps = hasReward
            ? rewardTarget
            : currentStamps;


        // Update number.
        stampCount.textContent = displayStamps;


        // Update circles.
        const stamps =
            stampGrid.querySelectorAll(".stamp");

        stamps.forEach((stamp, index) => {

            if (index < displayStamps) {

                stamp.classList.add("collected");

                stamp.textContent = "✓";

            } else {

                stamp.classList.remove("collected");

                stamp.textContent = index + 1;

            }

        });


        // Update progress bar.
        const progress =
            (displayStamps / rewardTarget) * 100;

        progressFill.style.width = `${progress}%`;


        // Update progress message.
        if (hasReward) {

            progressMessage.textContent =
                `Congratulations! You've unlocked ${rewardDisplayName}!`;

        } else if (currentStamps === 0) {

            progressMessage.textContent =
                `Start collecting stamps towards ${rewardDisplayName}!`;

        } else {

            const remaining =
                rewardTarget - currentStamps;

            progressMessage.textContent =
                `You're ${remaining} stamp${remaining === 1 ? "" : "s"} away from ${rewardDisplayName}!`;

        }


        // Update reward status.
        if (hasReward) {

            rewardStatus.textContent =
                `You've earned ${rewardDisplayName}! You can redeem it now.`;

            redeemRewardBtn.disabled = false;

        } else {

            const remaining =
                rewardTarget - currentStamps;

            rewardStatus.textContent =
                `${remaining} more stamp${remaining === 1 ? "" : "s"} until you earn ${rewardDisplayName}.`;

            redeemRewardBtn.disabled = true;

        }
    }


    // ======================================
    // 13. DISPLAY REWARDS HISTORY
    // ======================================

    function displayRewardsHistory() {

        rewardsHistory.innerHTML = "";

        if (rewardsData.history.length === 0) {

            const emptyMessage =
                document.createElement("p");

            emptyMessage.className = "no-rewards";

            emptyMessage.textContent =
                "Your reward activity will appear here.";

            rewardsHistory.appendChild(emptyMessage);

            return;
        }

        rewardsData.history.forEach(activity => {

            const historyItem =
                document.createElement("div");

            historyItem.className =
                "reward-history-item";

            const message =
                document.createElement("p");

            message.textContent =
                activity.message;

            const date =
                document.createElement("span");

            date.textContent =
                activity.date;

            historyItem.appendChild(message);

            historyItem.appendChild(date);

            rewardsHistory.appendChild(historyItem);

        });
    }


    // ======================================
    // 14. REDEEM REWARD
    // ======================================

    redeemRewardBtn.addEventListener("click", () => {

        if (rewardsData.stamps < rewardTarget) {
            return;
        }

        const confirmed = confirm(
            `Would you like to redeem ${rewardDisplayName}?`
        );

        if (!confirmed) {
            return;
        }

        // Deduct the required stamps.
        rewardsData.stamps -= rewardTarget;

        // Record redemption.
        rewardsData.history.unshift({

            message: `${rewardDisplayName} redeemed`,

            date: new Date().toLocaleDateString("en-NG")

        });

        // Save.
        saveRewards();

        // Refresh the page display.
        updateStampDisplay();

        displayRewardsHistory();

        alert(
            `Congratulations! You've redeemed ${rewardDisplayName}!`
        );

    });


    // ======================================
    // 15. INITIALISE REWARDS PAGE
    // ======================================

    createStampCircles();

    calculateRewards();

    updateStampDisplay();

    displayRewardsHistory();

});
