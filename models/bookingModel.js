import { ObjectId } from "mongodb";
import { getDatabase } from "../config/db.js";

export const getBookingCollection = () => {
  const db = getDatabase();
  return db.collection("bookings");
};

export const createBookingRecord = async (bookingData) => {
  const bookingCollection = getBookingCollection();
  const result = await bookingCollection.insertOne(bookingData);

  return {
    _id: result.insertedId,
    ...bookingData,
  };
};

export const getBookingById = async (bookingId) => {
  const bookingCollection = getBookingCollection();
  return await bookingCollection.findOne({ _id: new ObjectId(bookingId) });
};

// Paid bookings always hold inventory. Unpaid bookings only hold it for
// 30 minutes, so an abandoned checkout does not lock equipment forever.
const PENDING_HOLD_MS = 30 * 60 * 1000;

export const getOverlappingBookedQuantity = async (
  equipmentId,
  startDate,
  endDate,
) => {
  const bookingCollection = getBookingCollection();
  const pendingCutoff = new Date(Date.now() - PENDING_HOLD_MS);

  const overlappingBookings = await bookingCollection
    .find({
      equipmentId,
      startDate: { $lte: endDate },
      endDate: { $gte: startDate },
      $or: [
        { paymentStatus: "paid" },
        { paymentStatus: "pending", createdAt: { $gte: pendingCutoff } },
      ],
    })
    .toArray();

  let bookedQuantity = 0;

  for (const booking of overlappingBookings) {
    const quantity = Number(booking.quantity);
    if (Number.isInteger(quantity) && quantity > 0) {
      bookedQuantity += quantity;
    }
  }

  return bookedQuantity;
};

// One serializer for customer, owner, and admin views. Contact details are
// included because owners/admins need them, and a customer only ever sees
// their own bookings. User ids are not secrets.
export const toPublicBooking = (booking) => {
  return {
    _id: booking._id,
    equipmentId: booking.equipmentId,
    equipmentName: booking.equipmentName,
    equipmentImage: booking.equipmentImage || null,
    customerId: booking.customerId,
    ownerId: booking.ownerId,
    customerName: booking.customerName,
    phoneNumber: booking.phoneNumber,
    deliveryAddress: booking.deliveryAddress,
    notes: booking.notes,
    startDate: booking.startDate,
    endDate: booking.endDate,
    quantity: booking.quantity,
    rentalType: booking.rentalType,
    dayCount: booking.dayCount,
    billingUnits: booking.billingUnits,
    unitPrice: booking.unitPrice,
    totalAmount: booking.totalAmount,
    paymentStatus: booking.paymentStatus,
    status: booking.status,
    paidAt: booking.paidAt || null,
    createdAt: booking.createdAt,
  };
};

// Add equipmentImage to each booking for list views (one extra query).
export const enrichBookingsWithImage = async (bookings) => {
  const equipmentIds = [
    ...new Set(
      bookings
        .map((booking) => booking.equipmentId)
        .filter((id) => isObjectIdString(id))
    ),
  ];

  if (equipmentIds.length === 0) {
    return bookings;
  }

  const db = getDatabase();
  const equipment = await db
    .collection("equipment")
    .find(
      { _id: { $in: equipmentIds.map((id) => new ObjectId(id)) } },
      { projection: { image: 1 } }
    )
    .toArray();

  const imageById = new Map(
    equipment.map((item) => [String(item._id), item.image || null])
  );

  return bookings.map((booking) => ({
    ...booking,
    equipmentImage: imageById.get(String(booking.equipmentId)) || null,
  }));
};

export const isObjectIdString = (value) => {
  return typeof value === "string" && /^[a-fA-F0-9]{24}$/.test(value);
};

export { ObjectId };
