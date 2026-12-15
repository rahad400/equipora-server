import express from "express";

import {
  deleteEquipmentForAdmin,
  getAdminAnalytics,
  getAllEquipmentForAdmin,
  getAllRentalsForAdmin,
  getAllUsers,
  updateEquipmentForAdmin,
  updateEquipmentStatus,
  updateUserRole,
} from "../controllers/adminController.js";
import verifyToken, { verifyAdmin } from "../middleware/verifyToken.js";

const router = express.Router();

// Every admin route requires a valid token with the admin role.
router.use(verifyToken, verifyAdmin);

router.get("/users", getAllUsers);
router.patch("/users/:id/role", updateUserRole);

router.get("/equipment", getAllEquipmentForAdmin);
router.patch("/equipment/:id/status", updateEquipmentStatus);
router.put("/equipment/:id", updateEquipmentForAdmin);
router.delete("/equipment/:id", deleteEquipmentForAdmin);

router.get("/rentals", getAllRentalsForAdmin);
router.get("/analytics", getAdminAnalytics);

export default router;
