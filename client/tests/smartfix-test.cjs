
const { Builder, By, until } = require("selenium-webdriver");
const fs = require("fs");
const path = require("path");

const BASE_URL = "http://localhost:5173";

const screenshotDir = path.join(__dirname, "screenshots");

if (!fs.existsSync(screenshotDir)) {
    fs.mkdirSync(screenshotDir, { recursive: true });
}

const results = [];

async function main() {
    const driver = await new Builder()
        .forBrowser("chrome")
        .build();

    async function capture(name) {
        const safeName = name.replace(/[^a-z0-9]/gi, "_");
        const image = await driver.takeScreenshot();

        fs.writeFileSync(
            path.join(screenshotDir, safeName + ".png"),
            image,
            "base64"
        );
    }

    async function test(name, action) {
        console.log("\nTesting:", name);

        try {
            await action();
            await capture(name);

            results.push({
                Module: name,
                Status: "PASS",
                Details: "Test completed successfully"
            });

            console.log("PASS:", name);

        } catch (error) {
            results.push({
                Module: name,
                Status: "FAIL",
                Details: error.message
            });

            console.log("FAIL:", name, error.message);

            try {
                await capture("FAILED_" + name);
            } catch (_) {}
        }
    }

    async function openPage(route) {
        await driver.get(BASE_URL + route);

        await driver.wait(
            until.elementLocated(By.css("body")),
            10000
        );

        await driver.sleep(1000);
    }

    async function login(email, password) {
        await openPage("/login");

        const emailInput = await driver.findElement(
            By.css('input[type="email"]')
        );

        const passwordInput = await driver.findElement(
            By.css('input[type="password"]')
        );

        await emailInput.sendKeys(email);
        await passwordInput.sendKeys(password);

        await driver.findElement(
            By.css('button[type="submit"]')
        ).click();

        await driver.wait(async () => {
            return !(await driver.getCurrentUrl()).includes("/login");
        }, 10000);
    }

    async function checkProtectedPage(route) {
        await openPage(route);

        const currentUrl = await driver.getCurrentUrl();

        if (currentUrl.includes("/login")) {
            throw new Error("Access denied or login required");
        }

        const body = await driver.findElement(By.css("body"));
        const content = await body.getText();

        if (!content.trim()) {
            throw new Error("Page has no visible content");
        }
    }

    try {
        console.log("\n================================");
        console.log(" SMARTFIX SELENIUM TESTING");
        console.log("================================");

        // 1. HOME / DASHBOARD
        await test("01_Home_Dashboard", async () => {
            await openPage("/");

            const body = await driver.findElement(By.css("body"));

            if (!(await body.getText()).trim()) {
                throw new Error("Home page is empty");
            }
        });

        // 2. LOGIN
        await test("02_Login", async () => {
            await openPage("/login");

            await driver.findElement(
                By.css('input[type="email"]')
            );

            await driver.findElement(
                By.css('input[type="password"]')
            );
        });

        // 3. REGISTER
        await test("03_Register", async () => {
            await openPage("/register");

            const inputs = await driver.findElements(
                By.css("form input")
            );

            if (inputs.length < 4) {
                throw new Error("Registration form incomplete");
            }

            await driver.findElement(
                By.css("form select")
            );
        });

        // 4. UNAUTHENTICATED ACCESS CONTROL
        await test("04_Protected_Route_Check", async () => {
            await openPage("/tickets");

            const currentUrl = await driver.getCurrentUrl();

            if (!currentUrl.includes("/login")) {
                throw new Error(
                    "Unauthenticated user was not redirected to login"
                );
            }
        });

        // 5. STUDENT MODULES
        const studentEmail = process.env.SF_STUDENT_EMAIL;
        const studentPassword = process.env.SF_STUDENT_PASSWORD;

        if (studentEmail && studentPassword) {
            await login(studentEmail, studentPassword);

            await test("05_Raise_Ticket", async () => {
                await checkProtectedPage("/raise");
            });

            await test("06_My_Tickets", async () => {
                await checkProtectedPage("/tickets");
            });
        } else {
            results.push({
                Module: "Student Modules",
                Status: "SKIP",
                Details: "Student login credentials not configured"
            });
        }

        // 6. MAINTENANCE STAFF MODULE
        const maintenanceEmail = process.env.SF_MAINT_EMAIL;
        const maintenancePassword = process.env.SF_MAINT_PASSWORD;

        if (maintenanceEmail && maintenancePassword) {
            await login(maintenanceEmail, maintenancePassword);

            await test("07_Staff_Management", async () => {
                await checkProtectedPage("/staff");
            });
        } else {
            results.push({
                Module: "Staff Management",
                Status: "SKIP",
                Details: "Maintenance credentials not configured"
            });
        }

        // 7. ADMIN MODULE
        const adminEmail = process.env.SF_ADMIN_EMAIL;
        const adminPassword = process.env.SF_ADMIN_PASSWORD;

        if (adminEmail && adminPassword) {
            await login(adminEmail, adminPassword);

            await test("08_Admin_Dashboard", async () => {
                await checkProtectedPage("/admin");
            });
        } else {
            results.push({
                Module: "Admin Dashboard",
                Status: "SKIP",
                Details: "Admin credentials not configured"
            });
        }

    } catch (error) {
        console.log("\nAUTOMATION ERROR:", error.message);

        results.push({
            Module: "Automation",
            Status: "FAIL",
            Details: error.message
        });

    } finally {
        // Save JSON report
        fs.writeFileSync(
            path.join(__dirname, "test-report.json"),
            JSON.stringify(results, null, 2)
        );

        // Save readable report
        const report = results.map(item =>
            `${item.Module}: ${item.Status} - ${item.Details}`
        ).join("\n");

        fs.writeFileSync(
            path.join(__dirname, "test-report.txt"),
            report
        );

        console.log("\n========== FINAL REPORT ==========");

        console.table(results);

        console.log(
            "PASSED:",
            results.filter(x => x.Status === "PASS").length
        );

        console.log(
            "FAILED:",
            results.filter(x => x.Status === "FAIL").length
        );

        console.log(
            "SKIPPED:",
            results.filter(x => x.Status === "SKIP").length
        );

        await driver.quit();

        console.log("\nAll available tests completed.");
        console.log("Screenshots folder:", screenshotDir);
    }
}

main();
