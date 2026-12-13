const mongoose = require("mongoose");
const { CATEGORIES, STATUSES, SEVERITIES, TEAMS } = require("../constants");

const updateSchema = new mongoose.Schema(
    {
        status: { type: String, required: true, enum: STATUSES },
        at: { type: Date, required: true },
        note: { type: String, default: "", maxlength: 1000 },
    },
    { _id: false }
);

const siteSchema = new mongoose.Schema(
    {
        id: { type: String, required: true, trim: true, maxlength: 80 },
        name: { type: String, required: true, trim: true, maxlength: 120 },
        lat: { type: Number, required: true, min: -90, max: 90 },
        lng: { type: Number, required: true, min: -180, max: 180 },
    },
    { _id: false }
);

const repairSchema = new mongoose.Schema(
    {
        action: { type: String, required: true, trim: true, maxlength: 1000 },
        at: { type: Date, required: true },
        team: { type: String, required: true, enum: TEAMS },
        complete: { type: Boolean, default: false },
        evidence: { type: String, default: "" },
    },
    { _id: false }
);

const issueSchema = new mongoose.Schema(
    {
        id: { type: String, required: true, unique: true, trim: true },
        title: { type: String, required: true, trim: true, maxlength: 100 },
        description: { type: String, required: true, trim: true, maxlength: 1000 },
        site: { type: siteSchema, required: true },
        category: { type: String, required: true, enum: CATEGORIES },
        severity: { type: String, required: true, enum: SEVERITIES, default: "Medium" },
        photo: { type: String, default: "" },
        owner: { type: String, required: true, trim: true, maxlength: 80, default: "demo" },
        at: { type: Date, required: true },
        status: { type: String, required: true, enum: STATUSES, default: "Reported" },
        team: { type: String, default: "" },
        updates: { type: [updateSchema], default: [] },
        repair: { type: repairSchema, required: false },
    },
    { timestamps: true }
);

issueSchema.index({ status: 1, category: 1, at: -1 });

module.exports = mongoose.model("Issue", issueSchema);
