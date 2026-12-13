import express from "express";

import {
  createOwnerEquipment,
  getOwnerEquipment,
  getMyEquipment,
  getMyEquipmentDetails,
  updateOwnerEquipment,
} from "../../controllers/owner/equipmentController.js";

import verifyToken from "../../middleware/verifyToken.js";

const router = express.Router();

// Create equipment
router.post("/", verifyToken, createOwnerEquipment);

// Get all equipment
router.get("/", getOwnerEquipment);

// Get logged-in owner's equipment
router.get("/my-equipment", verifyToken, getMyEquipment);

// Get single equipment belonging to the logged-in owner
router.get("/my-equipment/:id", verifyToken, getMyEquipmentDetails);

// Update equipment belonging to the logged-in owner
router.put("/:id", verifyToken, updateOwnerEquipment);

export default router;
