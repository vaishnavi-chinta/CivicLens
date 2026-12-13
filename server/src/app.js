const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const issueRoutes = require("./routes/issues");
const inspectionRoutes = require("./routes/inspections");
const errorHandler = require("./middleware/errorHandler");

const app = express();

app.use(cors());
app.use(express.json({ limit: "2mb" }));

app.get("/", (req, res) => {
    res.json({
        message: "CivicLens API is running!",
    });
});

app.get("/health", (req, res) => {
    const connected = mongoose.connection.readyState === 1;
    res.status(connected ? 200 : 503).json({
        status: connected ? "OK" : "DEGRADED",
        database: connected ? "connected" : "disconnected",
    });
});

app.use("/api/issues", issueRoutes);
app.use("/api/incidents", issueRoutes);
app.use("/api/inspections", inspectionRoutes);

app.use((req, res) => {
    res.status(404).json({ error: "Not found" });
});

app.use(errorHandler);

module.exports = app;
