import {
  getAllEquipmentCollection,
  getOwnerEquipmentCollection,
  getEquipmentByOwnerId,
  getOwnerEquipmentById,
  isValidEquipmentId,
  updateOwnerEquipmentById,
} from "../../models/owner/equipmentModel.js";

// Create new equipment
export const createOwnerEquipment = async (req, res) => {
  try {
    const equipmentData = req.body;

    const equipmentCollection = getOwnerEquipmentCollection();

    const newEquipment = {
      ...equipmentData,
      ownerId: req.user.id,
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

// Get equipment posted by the logged-in owner
export const getMyEquipment = async (req, res) => {
  try {
    const ownerId = req.user.id;

    const {
      search = "",
      category = "all",
      availability = "all",
      sort = "newest",
    } = req.query;

    const equipment = await getEquipmentByOwnerId(
      ownerId,
      search,
      category,
      availability,
      sort,
    );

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

// Get single equipment belonging to the logged-in owner
export const getMyEquipmentDetails = async (req, res) => {
  try {
    const { id } = req.params;
    const ownerId = req.user.id;

    if (!isValidEquipmentId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid equipment ID.",
      });
    }

    const equipment = await getOwnerEquipmentById(id, ownerId);

    if (!equipment) {
      return res.status(404).json({
        success: false,
        message: "Equipment not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Equipment details fetched successfully.",
      data: equipment,
    });
  } catch (error) {
    console.error("Error fetching equipment details:", error);

    return res.status(500).json({
      success: false,
      message: "Internal Server Error.",
    });
  }
};

// Update equipment belonging to the logged-in owner
export const updateOwnerEquipment = async (req, res) => {
  try {
    const { id } = req.params;
    const ownerId = req.user.id;

    // Check whether the equipment ID is valid
    if (!isValidEquipmentId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid equipment ID.",
      });
    }

    // Only allow these fields to be updated
    const {
      name,
      description,
      brand,
      model,
      category,
      price,
      location,
      availability,
      condition,
      quantity,
      image,
    } = req.body;

    const updateData = {
      name,
      description,
      brand,
      model,
      category,
      price,
      location,
      availability,
      condition,
      quantity,
      image,
    };

    // Remove fields that were not provided
    Object.keys(updateData).forEach((key) => {
      if (updateData[key] === undefined) {
        delete updateData[key];
      }
    });

    if (Object.keys(updateData).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No equipment information provided for update.",
      });
    }

    const result = await updateOwnerEquipmentById(id, ownerId, updateData);

    if (result.matchedCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Equipment not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Equipment updated successfully.",
    });
  } catch (error) {
    console.error("Error updating equipment:", error);

    return res.status(500).json({
      success: false,
      message: "Internal Server Error.",
    });
  }
};
