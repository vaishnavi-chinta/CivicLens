
const Inspection = require("../models/Inspection");

async function listInspections(req, res, next) {
    try {
        const filter = {};

        if (req.query.siteId) {
            filter.siteId = String(req.query.siteId).trim();
        }

        const inspections = await Inspection.find(filter).sort({ at: -1 });

        res.json({
            inspections: inspections.map((item) => ({
                id: item._id.toString(),
                siteId: item.siteId,
                siteName: item.siteName,
                result: item.result,
                at: item.at.toISOString(),
            })),
        });
    } catch (err) {
        next(err);
    }
}

async function createInspection(req, res, next) {
    try {
        const { siteId, siteName, result } = req.body || {};

        if (
            typeof siteId !== "string" ||
            !siteId.trim() ||
            typeof siteName !== "string" ||
            !siteName.trim() ||
            typeof result !== "string" ||
            !result.trim()
        ) {
            return res.status(400).json({
                error: "siteId, siteName and result are required.",
            });
        }

        if (siteId.trim().length > 80 ||
            siteName.trim().length > 120 ||
            result.trim().length > 1000) {
            return res.status(400).json({
                error: "One or more fields exceed the allowed length.",
            });
        }

        const inspection = await Inspection.create({
            siteId: siteId.trim(),
            siteName: siteName.trim(),
            result: result.trim(),
            at: new Date(),
        });

        res.status(201).json({
            inspection: {
                id: inspection._id.toString(),
                siteId: inspection.siteId,
                siteName: inspection.siteName,
                result: inspection.result,
                at: inspection.at.toISOString(),
            },
        });
    } catch (err) {
        next(err);
    }
}

module.exports = {
    listInspections,
    createInspection,
};
