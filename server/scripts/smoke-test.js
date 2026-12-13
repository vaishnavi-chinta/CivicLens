const base = "http://127.0.0.1:5000";

async function request(method, path, body) {
    const response = await fetch(base + path, {
        method,
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
    });
    const text = await response.text();
    let json;
    try {
        json = text ? JSON.parse(text) : null;
    } catch {
        json = text;
    }
    return { status: response.status, json };
}

function assert(condition, message) {
    if (!condition) throw new Error(message);
}

async function main() {
    const health = await request("GET", "/health");
    assert(health.status === 200 && health.json.database === "connected", "health failed " + JSON.stringify(health));

    const list = await request("GET", "/api/issues");
    assert(list.status === 200 && Array.isArray(list.json.issues), "list failed");
    const seeded = list.json.issues.some((issue) => issue.id === "CL-1001");

    const created = await request("POST", "/api/issues", {
        title: "Smoke test pothole",
        description: "Created by the API smoke test",
        category: "Pothole",
        severity: "High",
        owner: "smoke-test",
        site: { id: "custom-1", name: "Test Corner", lat: 12.97, lng: 77.59 },
        photo: "data:image/png;base64,iVBORw0KGgo=",
    });
    assert(created.status === 201, "create failed " + JSON.stringify(created));
    const issue = created.json.issue;
    assert(issue.id.startsWith("CL-"), "missing id");
    assert(issue.status === "Reported", "status");
    assert(issue.updates.length === 1, "updates");
    assert(issue.site.name === "Test Corner", "site");
    assert(issue.photo.startsWith("data:image/png"), "photo");
    assert(!issue._id && !issue.__v, "leaked mongoose fields");

    const fetched = await request("GET", "/api/issues/" + issue.id);
    assert(fetched.status === 200 && fetched.json.issue.id === issue.id, "get failed");

    const alias = await request("GET", "/api/incidents/" + issue.id);
    assert(alias.status === 200 && alias.json.issue.title === issue.title, "alias failed");

    const invalid = await request("POST", "/api/issues", { title: "" });
    assert(invalid.status === 400 && Array.isArray(invalid.json.details), "validation failed " + JSON.stringify(invalid));

    const missing = await request("GET", "/api/issues/CL-NOPE");
    assert(missing.status === 404, "missing get " + missing.status);

    const badId = await request("GET", "/api/issues/not-an-id");
    assert(badId.status === 400, "bad id " + badId.status);

    const assigned = await request("PATCH", "/api/issues/" + issue.id, {
        status: "In progress",
        team: "Road maintenance",
    });
    assert(assigned.status === 200 && assigned.json.issue.status === "In progress", "assign failed " + JSON.stringify(assigned));
    assert(assigned.json.issue.team === "Road maintenance", "team");
    assert(assigned.json.issue.updates.length === 2, "update history");

    const earlyResolve = await request("PATCH", "/api/issues/" + issue.id, { status: "Resolved" });
    assert(earlyResolve.status === 400, "resolve without repair should fail " + JSON.stringify(earlyResolve));

    const resolved = await request("PUT", "/api/issues/" + issue.id, {
        status: "Resolved",
        repair: {
            action: "Filled the pothole",
            at: new Date().toISOString().slice(0, 10),
            team: "Road maintenance",
            complete: true,
        },
    });
    assert(resolved.status === 200 && resolved.json.issue.status === "Resolved", "resolve failed " + JSON.stringify(resolved));
    assert(resolved.json.issue.repair.complete === true, "repair complete");
    assert(resolved.json.issue.repair.action === "Filled the pothole", "repair action");

    const filtered = await request("GET", "/api/issues?owner=smoke-test&status=Resolved");
    assert(filtered.status === 200 && filtered.json.issues.some((item) => item.id === issue.id), "filter failed");

    const removed = await request("DELETE", "/api/issues/" + issue.id);
    assert(removed.status === 200 && removed.json.id === issue.id, "delete failed " + JSON.stringify(removed));

    const gone = await request("GET", "/api/issues/" + issue.id);
    assert(gone.status === 404, "deleted issue still exists");

    const deleteMissing = await request("DELETE", "/api/issues/" + issue.id);
    assert(deleteMissing.status === 404, "second delete " + deleteMissing.status);

    console.log(JSON.stringify({
        ok: true,
        seeded,
        listed: list.json.issues.length,
        createdId: issue.id,
    }));
}

main().catch((err) => {
    console.error(err.message);
    process.exit(1);
});
