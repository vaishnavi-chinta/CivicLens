
const mongoose = require("mongoose");

const inspectionSchema = new mongoose.Schema(
    {
        siteId: {
            type: String,
            required: true,
            trim: true,
            maxlength: 80,
        },
        siteName: {
            type: String,
            required: true,
            trim: true,
            maxlength: 120,
        },
        result: {
            type: String,
            required: true,
            trim: true,
            maxlength: 1000,
        },
        at: {
            type: Date,
            required: true,
            default: Date.now,
        },
    },
    { timestamps: true }
);

inspectionSchema.index({ siteId: 1, at: -1 });

module.exports = mongoose.model("Inspection", inspectionSchema);
