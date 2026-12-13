
const express = require("express");

const {
    listInspections,
    createInspection,
} = require("../controllers/inspectioncontroller");

const router = express.Router();

router.get("/", listInspections);
router.post("/", createInspection);

module.exports = router;
