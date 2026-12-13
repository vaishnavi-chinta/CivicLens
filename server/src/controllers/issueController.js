const { randomUUID } = require("crypto");
const Issue = require("../models/Issue");
const { CATEGORIES, STATUSES, SEVERITIES, TEAMS } = require("../constants");

const ID_PATTERN = /^CL-[A-Z0-9]{4,12}$/;
const IMAGE_PREFIX = /^data:image\/(jpeg|png|webp|gif);base64,/i;
const MAX_IMAGE_LENGTH = 1000000;

class HttpError extends Error {
    constructor(status, message, details) {
        super(message);
        this.status = status;
        this.details = details;
    }
}

function iso(value) {
    return new Date(value).toISOString();
}

function toPublic(issue) {
    const doc = issue.toObject ? issue.toObject() : issue;
    const repair = doc.repair
        ? {
              action: doc.repair.action,
              at: iso(doc.repair.at),
              team: doc.repair.team,
              complete: Boolean(doc.repair.complete),
              ...(doc.repair.evidence ? { evidence: doc.repair.evidence } : {}),
          }
        : undefined;

    return {
        id: doc.id,
        title: doc.title,
        description: doc.description,
        site: {
            id: doc.site.id,
            name: doc.site.name,
            lat: doc.site.lat,
            lng: doc.site.lng,
        },
        category: doc.category,
        severity: doc.severity,
        photo: doc.photo || "",
        owner: doc.owner,
        at: iso(doc.at),
        status: doc.status,
        ...(doc.team ? { team: doc.team } : {}),
        updates: (doc.updates || []).map((update) => ({
            status: update.status,
            at: iso(update.at),
            ...(update.note ? { note: update.note } : {}),
        })),
        ...(repair ? { repair } : {}),
    };
}

function readString(value, { field, required, max }) {
    if (value == null || value === "") {
        if (required) return { error: `${field} is required` };
        return { value: "" };
    }
    if (typeof value !== "string") return { error: `${field} must be a string` };
    const trimmed = value.trim();
    if (required && !trimmed) return { error: `${field} is required` };
    if (trimmed.length > max) return { error: `${field} must be at most ${max} characters` };
    return { value: trimmed };
}

function readImage(value, field) {
    if (value == null || value === "") return { value: "" };
    if (typeof value !== "string" || !IMAGE_PREFIX.test(value)) {
        return { error: `${field} must be a JPEG, PNG, WebP, or GIF data URL` };
    }
    if (value.length > MAX_IMAGE_LENGTH) {
        return { error: `${field} must be under 700 KB` };
    }
    return { value };
}

function readSite(site) {
    const details = [];
    if (!site || typeof site !== "object" || Array.isArray(site)) {
        return { error: "site is required" };
    }
    const id = readString(site.id, { field: "site.id", required: true, max: 80 });
    const name = readString(site.name, { field: "site.name", required: true, max: 120 });
    const lat = Number(site.lat);
    const lng = Number(site.lng);
    if (id.error) details.push(id.error);
    if (name.error) details.push(name.error);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) details.push("site.lat must be a number between -90 and 90");
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) details.push("site.lng must be a number between -180 and 180");
    if (details.length) return { details };
    return { value: { id: id.value, name: name.value, lat, lng } };
}

function readChoice(value, field, allowed, { required }) {
    if (value == null || value === "") {
        if (required) return { error: `${field} is required` };
        return { value: "" };
    }
    if (typeof value !== "string" || !allowed.includes(value)) {
        return { error: `${field} must be one of: ${allowed.join(", ")}` };
    }
    return { value };
}

function resolveRepairAt(dateValue, reportedAt, nowIso) {
    if (typeof dateValue !== "string" || !dateValue.trim()) return { error: "repair.at is required" };
    const raw = dateValue.trim();
    let repairAt;
    if (raw === reportedAt.slice(0, 10)) repairAt = reportedAt;
    else if (raw === nowIso.slice(0, 10)) repairAt = nowIso;
    else {
        const parsed = new Date(raw);
        if (Number.isNaN(parsed.getTime())) return { error: "repair.at must be a valid date" };
        repairAt = parsed.toISOString();
    }
    if (repairAt < reportedAt || repairAt > nowIso) {
        return { error: "Choose a repair date between the report date and today." };
    }
    return { value: repairAt };
}

function readRepair(repair, reportedAt, nowIso) {
    if (repair == null) return { value: undefined };
    if (typeof repair !== "object" || Array.isArray(repair)) return { error: "repair must be an object" };

    const details = [];
    const action = readString(repair.action, { field: "repair.action", required: true, max: 1000 });
    const team = readChoice(repair.team, "repair.team", TEAMS, { required: true });
    const when = resolveRepairAt(typeof repair.at === "string" ? repair.at : "", reportedAt, nowIso);
    const evidence = readImage(repair.evidence, "repair.evidence");
    if (action.error) details.push(action.error);
    if (team.error) details.push(team.error);
    if (when.error) details.push(when.error);
    if (evidence.error) details.push(evidence.error);
    if (repair.complete != null && typeof repair.complete !== "boolean") details.push("repair.complete must be true or false");
    if (details.length) return { details };

    return {
        value: {
            action: action.value,
            at: when.value,
            team: team.value,
            complete: Boolean(repair.complete),
            evidence: evidence.value,
        },
    };
}

async function allocateId(requested) {
    if (requested != null && requested !== "") {
        if (typeof requested !== "string" || !ID_PATTERN.test(requested.trim())) {
            throw new HttpError(400, "id must look like CL-1001");
        }
        return requested.trim();
    }
    for (let attempt = 0; attempt < 5; attempt += 1) {
        const id = `CL-${randomUUID().slice(0, 8).toUpperCase()}`;
        const exists = await Issue.exists({ id });
        if (!exists) return id;
    }
    throw new HttpError(500, "Could not allocate an issue id");
}

async function createIssue(req, res, next) {
    try {
        const body = req.body;
        if (!body || typeof body !== "object" || Array.isArray(body)) {
            throw new HttpError(400, "Request body must be a JSON object");
        }

        const details = [];
        const title = readString(body.title, { field: "title", required: true, max: 100 });
        const description = readString(body.description, { field: "description", required: true, max: 1000 });
        const category = readChoice(body.category, "category", CATEGORIES, { required: true });
        const severity = readChoice(body.severity ?? "Medium", "severity", SEVERITIES, { required: true });
        const site = readSite(body.site);
        const photo = readImage(body.photo, "photo");
        const owner = readString(body.owner ?? "demo", { field: "owner", required: true, max: 80 });
        if (title.error) details.push(title.error);
        if (description.error) details.push(description.error);
        if (category.error) details.push(category.error);
        if (severity.error) details.push(severity.error);
        if (site.error) details.push(site.error);
        if (site.details) details.push(...site.details);
        if (photo.error) details.push(photo.error);
        if (owner.error) details.push(owner.error);
        if (body.status != null && body.status !== "Reported") {
            details.push("New issues must start with status Reported");
        }
        if (details.length) throw new HttpError(400, "Validation failed", details);

        const at = new Date();
        const id = await allocateId(body.id);
        const issue = await Issue.create({
            id,
            title: title.value,
            description: description.value,
            site: site.value,
            category: category.value,
            severity: severity.value,
            photo: photo.value,
            owner: owner.value,
            at,
            status: "Reported",
            team: "",
            updates: [{ status: "Reported", at }],
        });

        res.status(201).json({ issue: toPublic(issue) });
    } catch (err) {
        next(err);
    }
}

async function listIssues(req, res, next) {
    try {
        const filter = {};
        if (req.query.status) {
            if (!STATUSES.includes(req.query.status)) throw new HttpError(400, "Invalid status filter");
            filter.status = req.query.status;
        }
        if (req.query.category) {
            if (!CATEGORIES.includes(req.query.category)) throw new HttpError(400, "Invalid category filter");
            filter.category = req.query.category;
        }
        if (req.query.owner) {
            const owner = String(req.query.owner).trim();
            if (!owner || owner.length > 80) throw new HttpError(400, "Invalid owner filter");
            filter.owner = owner;
        }
        if (req.query.q) {
            const q = String(req.query.q).trim().slice(0, 100);
            if (q) {
                const safe = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
                const pattern = new RegExp(safe, "i");
                filter.$or = [{ title: pattern }, { id: pattern }, { "site.name": pattern }];
            }
        }

        const issues = await Issue.find(filter).sort({ at: -1 });
        res.json({ issues: issues.map(toPublic) });
    } catch (err) {
        next(err);
    }
}

function assertId(id) {
    if (typeof id !== "string" || !ID_PATTERN.test(id)) {
        throw new HttpError(400, "Invalid issue id");
    }
}

async function getIssue(req, res, next) {
    try {
        assertId(req.params.id);
        const issue = await Issue.findOne({ id: req.params.id });
        if (!issue) throw new HttpError(404, "Issue not found");
        res.json({ issue: toPublic(issue) });
    } catch (err) {
        next(err);
    }
}

async function updateIssue(req, res, next) {
    try {
        assertId(req.params.id);
        const body = req.body;
        if (!body || typeof body !== "object" || Array.isArray(body)) {
            throw new HttpError(400, "Request body must be a JSON object");
        }

        const issue = await Issue.findOne({ id: req.params.id });
        if (!issue) throw new HttpError(404, "Issue not found");

        const details = [];
        const allowed = ["title", "description", "category", "severity", "site", "photo", "owner", "status", "team", "repair"];
        if (!allowed.some((field) => Object.prototype.hasOwnProperty.call(body, field))) {
            throw new HttpError(400, "No issue fields to update");
        }

        if (Object.prototype.hasOwnProperty.call(body, "title")) {
            const title = readString(body.title, { field: "title", required: true, max: 100 });
            if (title.error) details.push(title.error);
            else issue.title = title.value;
        }
        if (Object.prototype.hasOwnProperty.call(body, "description")) {
            const description = readString(body.description, { field: "description", required: true, max: 1000 });
            if (description.error) details.push(description.error);
            else issue.description = description.value;
        }
        if (Object.prototype.hasOwnProperty.call(body, "category")) {
            const category = readChoice(body.category, "category", CATEGORIES, { required: true });
            if (category.error) details.push(category.error);
            else issue.category = category.value;
        }
        if (Object.prototype.hasOwnProperty.call(body, "severity")) {
            const severity = readChoice(body.severity, "severity", SEVERITIES, { required: true });
            if (severity.error) details.push(severity.error);
            else issue.severity = severity.value;
        }
        if (Object.prototype.hasOwnProperty.call(body, "site")) {
            const site = readSite(body.site);
            if (site.error) details.push(site.error);
            if (site.details) details.push(...site.details);
            if (site.value) issue.site = site.value;
        }
        if (Object.prototype.hasOwnProperty.call(body, "photo")) {
            const photo = readImage(body.photo, "photo");
            if (photo.error) details.push(photo.error);
            else issue.photo = photo.value;
        }
        if (Object.prototype.hasOwnProperty.call(body, "owner")) {
            const owner = readString(body.owner, { field: "owner", required: true, max: 80 });
            if (owner.error) details.push(owner.error);
            else issue.owner = owner.value;
        }
        if (Object.prototype.hasOwnProperty.call(body, "status")) {
            const status = readChoice(body.status, "status", STATUSES, { required: true });
            if (status.error) details.push(status.error);
            else issue.status = status.value;
        }
        if (Object.prototype.hasOwnProperty.call(body, "team")) {
            if (body.team == null || body.team === "") issue.team = "";
            else {
                const team = readChoice(body.team, "team", TEAMS, { required: true });
                if (team.error) details.push(team.error);
                else issue.team = team.value;
            }
        }

        const nowIso = new Date().toISOString();
        const reportedAt = iso(issue.at);
        let repairAction = "";
        if (Object.prototype.hasOwnProperty.call(body, "repair")) {
            if (body.repair === null) {
                issue.repair = undefined;
            } else {
                const repair = readRepair(body.repair, reportedAt, nowIso);
                if (repair.error) details.push(repair.error);
                if (repair.details) details.push(...repair.details);
                if (repair.value) {
                    issue.repair = repair.value;
                    issue.team = repair.value.team;
                    repairAction = repair.value.action;
                }
            }
        }

        const repairComplete = Boolean(issue.repair && issue.repair.complete);
        if (issue.status === "Resolved" && !repairComplete) {
            details.push("Mark the repair complete before resolving the incident.");
        }
        if (details.length) throw new HttpError(400, "Validation failed", details);

        const note = repairAction || (issue.team ? `Assigned to ${issue.team}` : "Incident updated");
        issue.updates.push({ status: issue.status, at: new Date(nowIso), note });
        await issue.save();
        res.json({ issue: toPublic(issue) });
    } catch (err) {
        next(err);
    }
}

async function deleteIssue(req, res, next) {
    try {
        assertId(req.params.id);
        const deleted = await Issue.findOneAndDelete({ id: req.params.id });
        if (!deleted) throw new HttpError(404, "Issue not found");
        res.json({ message: "Issue deleted", id: deleted.id });
    } catch (err) {
        next(err);
    }
}

module.exports = {
    createIssue,
    listIssues,
    getIssue,
    updateIssue,
    deleteIssue,
};
