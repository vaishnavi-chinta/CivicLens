const path = require("path");
const mongoose = require("mongoose");

require("dotenv").config({ path: path.join(__dirname, "..", "..", ".env") });

function safeMessage(err) {
    const message = err && err.message ? err.message : "Unknown database error";
    return message.replace(/mongodb(\+srv)?:\/\/\S+/gi, "mongodb://[redacted]");
}

async function connectDB() {
    const uri = process.env.MONGODB_URI;
    if (!uri) {
        throw new Error("MONGODB_URI is not set in server/.env");
    }

    mongoose.set("strictQuery", true);
    await mongoose.connect(uri, {
        dbName: process.env.MONGODB_DB || "civiclens",
        serverSelectionTimeoutMS: 15000,
    });

    console.log(`MongoDB connected (database: ${mongoose.connection.name})`);
}

module.exports = connectDB;
module.exports.safeMessage = safeMessage;
