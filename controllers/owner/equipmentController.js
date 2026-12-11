import { getOwnerEquipmentCollection } from "../../models/owner/equipmentModel.js";

export const createOwnerEquipment = async (req, res) => {
  try {
    // Implementation for creating owner's equipment
    const equipmentData = req.body; // Assuming the request body contains necessary data
    const equipmentCollection = await getOwnerEquipmentCollection();
    const newEquipment = {
      ...equipmentData,
      createdAt: new Date(),
    };
    const result = await equipmentCollection.insertOne(newEquipment);
    res.status(201).json({
      success: true,
      message: "Owner's equipment created successfully",
      data: {
        _id: result.insertedId,
        ...newEquipment,
      },
    });
  } catch (error) {
    console.error("Error occurred while creating owner's equipment:", error);
    res.status(500).json({ success: false, error: "Internal Server Error" });
  }
};
