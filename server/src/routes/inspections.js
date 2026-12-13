
const express = require("express");

const {
    listInspections,
    createInspection,
} = require("../controllers/inspectionController");

const router = express.Router();

router.get("/", listInspections);
router.post("/", createInspection);

module.exports = router;