import express from "express";
import {
  getAllEquipment,
  getEquipmentById,
} from "../controllers/equipmentController.js";

const router = express.Router();

router.get("/", getAllEquipment);
router.get("/:id", getEquipmentById);

export default router;
