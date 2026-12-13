import {
  getAllEquipmentCollection,
  getOwnerEquipmentCollection,
  getEquipmentByOwnerId,
} from "../../models/owner/equipmentModel.js";

// Create new equipment
export const createOwnerEquipment = async (req, res) => {
  try {
    const equipmentData = req.body;

    const equipmentCollection = getOwnerEquipmentCollection();

    const newEquipment = {
      ...equipmentData,
      createdAt: new Date(),
    };

    const result = await equipmentCollection.insertOne(newEquipment);

    return res.status(201).json({
      success: true,
      message: "Owner's equipment created successfully",
      data: {
        _id: result.insertedId,
        ...newEquipment,
      },
    });
  } catch (error) {
    console.error("Error creating owner's equipment:", error);

    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  }
};

// Get all equipment with search and filters
export const getOwnerEquipment = async (req, res) => {
  try {
    const {
      search = "",
      category = "all",
      availability = "all",
      sort = "newest",
    } = req.query;

    const equipment = await getAllEquipmentCollection(
      search,
      category,
      availability,
      sort,
    );

    return res.status(200).json({
      success: true,
      message: "Equipment fetched successfully",
      data: equipment,
    });
  } catch (error) {
    console.error("Error fetching equipment:", error);

    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  }
};

// Get equipment posted by a specific owner
export const getMyEquipment = async (req, res) => {
  try {
    const { ownerId } = req.params;

    if (!ownerId) {
      return res.status(400).json({
        success: false,
        message: "Owner ID is required",
      });
    }

    const equipment = await getEquipmentByOwnerId(ownerId);

    return res.status(200).json({
      success: true,
      message: "Owner equipment fetched successfully",
      data: equipment,
    });
  } catch (error) {
    console.error("Error fetching owner equipment:", error);

    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  }
};
