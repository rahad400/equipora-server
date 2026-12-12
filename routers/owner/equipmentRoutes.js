import express from "express";
import {
  createOwnerEquipment,
  getOwnerEquipment,
} from "../../controllers/owner/equipmentController.js";

const router = express.Router();
router.post("/", createOwnerEquipment);
router.get("/", getOwnerEquipment);
export default router;
