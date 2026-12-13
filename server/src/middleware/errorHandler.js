function safeMessage(message) {
    return String(message || "Server error").replace(/mongodb(\+srv)?:\/\/\S+/gi, "mongodb://[redacted]");
}

function errorHandler(err, req, res, next) {
    if (res.headersSent) {
        return next(err);
    }

    if (err && (err.type === "entity.parse.failed" || err instanceof SyntaxError)) {
        return res.status(400).json({ error: "Request body must be valid JSON" });
    }

    if (err && err.type === "entity.too.large") {
        return res.status(413).json({ error: "Request body is too large" });
    }

    if (err && err.name === "ValidationError") {
        return res.status(400).json({
            error: "Validation failed",
            details: Object.values(err.errors).map((item) => item.message),
        });
    }

    if (err && (err.code === 11000 || err.code === 11001)) {
        return res.status(409).json({ error: "An issue with this id already exists" });
    }

    const status = Number(err.status || err.statusCode) || 500;
    if (status >= 500) {
        console.error(safeMessage(err.message));
    }

    const body = {
        error: status >= 500 ? "Internal server error" : safeMessage(err.message || "Request failed"),
    };
    if (err.details) body.details = err.details;
    return res.status(status).json(body);
}

module.exports = errorHandler;
