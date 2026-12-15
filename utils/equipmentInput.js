// Shared validation for equipment create/update payloads.
// Used by the owner routes and the admin update route so both accept
// exactly the same fields. Unknown fields (ownerId, status, ...) from the
// client are ignored unless allowStatus is true (admin only).

export const cleanText = (value) => {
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

const RENTAL_TYPES = ["daily", "weekly", "monthly"];
// The client sends "available" / "unavailable"; "rented" is also accepted.
const AVAILABILITY_VALUES = ["available", "unavailable", "rented"];
const CONDITION_VALUES = ["new", "like-new", "excellent", "good", "fair", "used"];
export const EQUIPMENT_STATUSES = ["pending", "approved", "rejected"];

// Returns { value } with the cleaned enum value, or { error }.
const readEnum = (value, allowedValues, label) => {
  const cleaned = cleanText(value).toLowerCase();

  if (!allowedValues.includes(cleaned)) {
    return { error: `Please select a valid ${label}.` };
  }

  return { value: cleaned };
};

// Keep only the equipment fields. Ignore ownerId or any other value from the client.
export const readNewEquipment = (body) => {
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

  const rentalType = body?.rentalType
    ? readEnum(body.rentalType, RENTAL_TYPES, "rental type")
    : { value: "daily" };
  if (rentalType.error) return rentalType;

  const availability = body?.availability
    ? readEnum(body.availability, AVAILABILITY_VALUES, "availability")
    : { value: "available" };
  if (availability.error) return availability;

  const condition = body?.condition
    ? readEnum(body.condition, CONDITION_VALUES, "condition")
    : { value: "good" };
  if (condition.error) return condition;

  return {
    error: "",
    data: {
      name,
      description: cleanText(body?.description),
      brand: cleanText(body?.brand),
      model: cleanText(body?.model),
      category,
      price,
      rentalType: rentalType.value,
      rentalTerms: cleanText(body?.rentalTerms),
      location,
      availability: availability.value,
      condition: condition.value,
      quantity,
      image,
    },
  };
};

export const readEquipmentUpdate = (body, { allowStatus = false } = {}) => {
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

  if (body.rentalType !== undefined) {
    const rentalType = readEnum(body.rentalType, RENTAL_TYPES, "rental type");
    if (rentalType.error) return rentalType;
    updateData.rentalType = rentalType.value;
  }

  if (body.rentalTerms !== undefined) {
    updateData.rentalTerms = cleanText(body.rentalTerms);
  }

  if (body.location !== undefined) {
    const location = cleanText(body.location);

    if (!location) {
      return { error: "Location is required." };
    }

    updateData.location = location;
  }

  if (body.availability !== undefined) {
    const availability = readEnum(
      body.availability,
      AVAILABILITY_VALUES,
      "availability"
    );
    if (availability.error) return availability;
    updateData.availability = availability.value;
  }

  if (body.condition !== undefined) {
    const condition = readEnum(body.condition, CONDITION_VALUES, "condition");
    if (condition.error) return condition;
    updateData.condition = condition.value;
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

  // Only admins may change the approval status.
  if (allowStatus && body.status !== undefined) {
    const status = readEnum(body.status, EQUIPMENT_STATUSES, "status");
    if (status.error) return status;
    updateData.status = status.value;
  }

  if (Object.keys(updateData).length === 0) {
    return { error: "No equipment information provided for update." };
  }

  return { error: "", data: updateData };
};
