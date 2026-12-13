import {
  getAllEquipmentCollection,
  getOwnerEquipmentCollection,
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

    res.status(201).json({
      success: true,
      message: "Owner's equipment created successfully",
      data: {
        _id: result.insertedId,
        ...newEquipment,
      },
    });
  } catch (error) {
    console.error("Error creating owner's equipment:", error);

    res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  }
};

// Get all owner's equipment with search and filters
export const getOwnerEquipment = async (req, res) => {
  try {
    const {
      search = "",
      category = "all",
      availability = "all",
      sort = "newest",
    } = req.query;

    // Get equipment using search, filters, and sorting
    const equipment = await getAllEquipmentCollection(
      search,
      category,
      availability,
      sort,
    );

    res.status(200).json({
      success: true,
      message: "Owner's equipment fetched successfully",
      data: equipment,
    });
  } catch (error) {
    console.error("Error fetching owner's equipment:", error);

    res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  }
};
