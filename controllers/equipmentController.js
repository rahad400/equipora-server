import { getEquipmentCollection } from "../models/equipmentModel.js";

export const getAllEquipment  = async (req, res) => {
  try {
    const equipmentCollection =  getEquipmentCollection();
    const equipment = await equipmentCollection
      .find({})
      .sort({ createdAt: -1 })
      .toArray();
    res.status(200).send({
      success: true,
      message: "Equipment fetched successfully",
      data: equipment,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch equipment",
    });
  }
};
