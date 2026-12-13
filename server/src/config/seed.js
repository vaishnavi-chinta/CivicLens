const Issue = require("../models/Issue");

function demoIssues() {
    const day = 86400000;
    const ago = (n) => new Date(Date.now() - n * day);
    const sites = [
        { id: "park", name: "Park Avenue · Road segment", lat: 12.973, lng: 77.595 },
        { id: "market", name: "Market Square · Drain", lat: 12.978, lng: 77.602 },
        { id: "station", name: "Station Road · Streetlight", lat: 12.968, lng: 77.608 },
    ];
    const road = "Road maintenance";
    const items = [
        {
            id: "CL-1001",
            title: "Surface failure at Park Avenue",
            category: "Pothole",
            site: sites[0],
            at: ago(54),
            status: "Resolved",
            repair: { at: ago(48), action: "Patched damaged road surface", team: road, complete: true },
        },
        {
            id: "CL-1002",
            title: "Pothole reopened near the crossing",
            category: "Pothole",
            site: sites[0],
            at: ago(36),
            status: "Resolved",
            repair: { at: ago(32), action: "Replaced loose asphalt", team: road, complete: true },
        },
        {
            id: "CL-1003",
            title: "Deep pothole at bus stop",
            category: "Pothole",
            site: sites[0],
            at: ago(21),
            status: "In progress",
            team: road,
        },
        {
            id: "CL-1004",
            title: "Standing water at the market",
            category: "Drainage",
            site: sites[1],
            at: ago(16),
            status: "Reported",
        },
        {
            id: "CL-1005",
            title: "Lamp out at station entrance",
            category: "Streetlight",
            site: sites[2],
            at: ago(4),
            status: "Reported",
        },
    ];

    return items.map((item) => ({
        ...item,
        owner: "demo",
        severity: "Medium",
        description: item.title,
        photo: "",
        team: item.team || "",
        updates: [
            { status: "Reported", at: item.at },
            ...(item.status === "Reported"
                ? []
                : [{ status: item.status, at: item.repair?.at || ago(18), note: item.repair?.action || "" }]),
        ],
    }));
}

async function seedIssues() {
    const count = await Issue.countDocuments();
    if (count > 0) return;
    await Issue.insertMany(demoIssues());
    console.log("Seeded demo civic issues");
}

module.exports = seedIssues;
