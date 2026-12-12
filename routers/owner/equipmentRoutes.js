import express from "express";
import { createOwnerEquipment } from "../../controllers/owner/equipmentController.js";

const router = express.Router();
router.post("/", createOwnerEquipment);
export default router;
