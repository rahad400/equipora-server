import express from "express";
import {
  createOwnerEquipment,
  getOwnerEquipment,
  getMyEquipment,
} from "../../controllers/owner/equipmentController.js";

const router = express.Router();
router.post("/", createOwnerEquipment);
router.get("/", getOwnerEquipment);
router.get("/my-equipment/:ownerId", getMyEquipment);
export default router;
