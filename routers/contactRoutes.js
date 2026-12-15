import express from "express";
import { createContactMessage } from "../controllers/contactController.js";

const router = express.Router();

// Public contact form
router.post("/", createContactMessage);

export default router;
