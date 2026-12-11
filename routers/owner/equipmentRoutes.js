import express from 'express';
import {createEquipment} from '../../controllers/owner/equipmentController.js';

const router = express.Router();
router.post('/', createEquipment);