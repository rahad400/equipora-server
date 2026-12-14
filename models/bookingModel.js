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

export const getOverlappingBookedQuantity = async (
  equipmentId,
  startDate,
  endDate,
) => {
  const bookingCollection = getBookingCollection();

  const overlappingBookings = await bookingCollection
    .find({
      equipmentId,
      paymentStatus: { $in: ["pending", "paid"] },
      startDate: { $lte: endDate },
      endDate: { $gte: startDate },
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

export const toPublicBooking = (booking) => {
  return {
    _id: booking._id,
    equipmentId: booking.equipmentId,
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
    createdAt: booking.createdAt,
  };
};

export const isObjectIdString = (value) => {
  return typeof value === "string" && /^[a-fA-F0-9]{24}$/.test(value);
};

export { ObjectId };
