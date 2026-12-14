import {
  getOwnerEquipmentCollection,
  getEquipmentByOwnerId,
  getOwnerEquipmentById,
  isValidEquipmentId,
  updateOwnerEquipmentById,
  deleteOwnerEquipmentById,
} from "../../models/owner/equipmentModel.js";

const cleanText = (value) => {
  if (typeof value !== "string") {
    return "";
  }

  return value.trim();
};

const isHttpUrl = (value) => {
  try {
    const parsedUrl = new URL(value);
    return parsedUrl.protocol === "http:" || parsedUrl.protocol === "https:";
  } catch {
    return false;
  }
};

const readPrice = (value) => {
  const price = typeof value === "number" ? value : Number(value);

  if (!Number.isFinite(price) || price <= 0) {
    return null;
  }

  return price;
};

const readQuantity = (value) => {
  const quantity = typeof value === "number" ? value : Number(value);

  if (!Number.isInteger(quantity) || quantity < 1) {
    return null;
  }

  return quantity;
};

// Keep only the equipment fields. Ignore ownerId or any other value from the client.
const readNewEquipment = (body) => {
  const name = cleanText(body?.name);
  const category = cleanText(body?.category);
  const location = cleanText(body?.location);
  const image = cleanText(body?.image);
  const price = readPrice(body?.price);
  const quantity = readQuantity(body?.quantity);

  if (!name) {
    return { error: "Equipment name is required." };
  }

  if (!category) {
    return { error: "Please select a category." };
  }

  if (price === null) {
    return { error: "Please enter a valid price." };
  }

  if (!location) {
    return { error: "Location is required." };
  }

  if (quantity === null) {
    return { error: "Quantity must be at least 1." };
  }

  if (!isHttpUrl(image)) {
    return { error: "Please provide a valid http or https image URL." };
  }

  return {
    error: "",
    data: {
      name,
      description: cleanText(body?.description),
      brand: cleanText(body?.brand),
      model: cleanText(body?.model),
      category,
      price,
      location,
      availability: cleanText(body?.availability) || "available",
      condition: cleanText(body?.condition) || "good",
      quantity,
      image,
    },
  };
};

const readEquipmentUpdate = (body) => {
  if (!body || typeof body !== "object") {
    return { error: "No equipment information provided for update." };
  }

  const updateData = {};

  if (body.name !== undefined) {
    const name = cleanText(body.name);

    if (!name) {
      return { error: "Equipment name is required." };
    }

    updateData.name = name;
  }

  if (body.description !== undefined) {
    updateData.description = cleanText(body.description);
  }

  if (body.brand !== undefined) {
    updateData.brand = cleanText(body.brand);
  }

  if (body.model !== undefined) {
    updateData.model = cleanText(body.model);
  }

  if (body.category !== undefined) {
    const category = cleanText(body.category);

    if (!category) {
      return { error: "Please select a category." };
    }

    updateData.category = category;
  }

  if (body.price !== undefined) {
    const price = readPrice(body.price);

    if (price === null) {
      return { error: "Please enter a valid price." };
    }

    updateData.price = price;
  }

  if (body.location !== undefined) {
    const location = cleanText(body.location);

    if (!location) {
      return { error: "Location is required." };
    }

    updateData.location = location;
  }

  if (body.availability !== undefined) {
    const availability = cleanText(body.availability);

    if (!availability) {
      return { error: "Please select availability." };
    }

    updateData.availability = availability;
  }

  if (body.condition !== undefined) {
    const condition = cleanText(body.condition);

    if (!condition) {
      return { error: "Please select a condition." };
    }

    updateData.condition = condition;
  }

  if (body.quantity !== undefined) {
    const quantity = readQuantity(body.quantity);

    if (quantity === null) {
      return { error: "Quantity must be at least 1." };
    }

    updateData.quantity = quantity;
  }

  if (body.image !== undefined) {
    const image = cleanText(body.image);

    if (!isHttpUrl(image)) {
      return { error: "Please provide a valid http or https image URL." };
    }

    updateData.image = image;
  }

  if (Object.keys(updateData).length === 0) {
    return { error: "No equipment information provided for update." };
  }

  return { error: "", data: updateData };
};

// Create new equipment
export const createOwnerEquipment = async (req, res) => {
  try {
    const equipmentInput = readNewEquipment(req.body);

    if (equipmentInput.error) {
      return res.status(400).json({
        success: false,
        message: equipmentInput.error,
      });
    }

    const equipmentCollection = getOwnerEquipmentCollection();

    const newEquipment = {
      ...equipmentInput.data,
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

    const equipmentUpdate = readEquipmentUpdate(req.body);

    if (equipmentUpdate.error) {
      return res.status(400).json({
        success: false,
        message: equipmentUpdate.error,
      });
    }

    const result = await updateOwnerEquipmentById(
      id,
      ownerId,
      equipmentUpdate.data,
    );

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

// Delete equipment belonging to the logged-in owner
export const deleteOwnerEquipment = async (req, res) => {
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

    // Delete equipment using equipment ID and owner ID
    const result = await deleteOwnerEquipmentById(id, ownerId);

    if (result.deletedCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Equipment not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Equipment deleted successfully.",
    });
  } catch (error) {
    console.error("Error deleting equipment:", error);

    return res.status(500).json({
      success: false,
      message: "Internal Server Error.",
    });
  }
};
