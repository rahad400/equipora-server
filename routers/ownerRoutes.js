import express from "express";

import { getOwnerAnalytics } from "../controllers/ownerAnalyticsController.js";
import verifyToken, { verifyOwner } from "../middleware/verifyToken.js";

const router = express.Router();

// Owner analytics. Mounted at /owner; the existing equipment CRUD stays
// under /owner/create/equipment.
router.get("/analytics", verifyToken, verifyOwner, getOwnerAnalytics);

export default router;
