const path = require("path");
require("dotenv").config({ path: path.join(__dirname, ".env") });

const app = require("./src/app");
const connectDB = require("./src/config/db");
const seedIssues = require("./src/config/seed");

const PORT = Number(process.env.PORT) || 5000;

function safeMessage(err) {
    const message = err && err.message ? err.message : "Unknown error";
    return message.replace(/mongodb(\+srv)?:\/\/\S+/gi, "mongodb://[redacted]");
}

connectDB()
    .then(() => seedIssues())
    .then(() => {
        app.listen(PORT, () => {
            console.log(`CivicLens server running on port ${PORT}`);
        });
    })
    .catch((err) => {
        console.error(`Failed to start CivicLens server: ${safeMessage(err)}`);
        process.exit(1);
    });
