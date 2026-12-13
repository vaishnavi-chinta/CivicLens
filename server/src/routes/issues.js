const express = require("express");
const {
    createIssue,
    listIssues,
    getIssue,
    updateIssue,
    deleteIssue,
} = require("../controllers/issueController");

const router = express.Router();

router.post("/", createIssue);
router.get("/", listIssues);
router.get("/:id", getIssue);
router.patch("/:id", updateIssue);
router.put("/:id", updateIssue);
router.delete("/:id", deleteIssue);

module.exports = router;
