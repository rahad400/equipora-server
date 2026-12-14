import express from "express";

import {
  createOwnerEquipment,
  getMyEquipment,
  getMyEquipmentDetails,
  updateOwnerEquipment,
  deleteOwnerEquipment,
} from "../../controllers/owner/equipmentController.js";

import verifyToken, { requireOwner } from "../../middleware/verifyToken.js";

const router = express.Router();

// Create equipment
router.post("/", verifyToken, requireOwner, createOwnerEquipment);

// Get logged-in owner's equipment
router.get("/my-equipment", verifyToken, requireOwner, getMyEquipment);

// Get single equipment belonging to the logged-in owner
router.get("/my-equipment/:id", verifyToken, requireOwner, getMyEquipmentDetails);

// Update equipment belonging to the logged-in owner
router.put("/:id", verifyToken, requireOwner, updateOwnerEquipment);

// Delete equipment belonging to the logged-in owner
router.delete("/:id", verifyToken, requireOwner, deleteOwnerEquipment);
export default router;
