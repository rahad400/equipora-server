import Stripe from "stripe";
import { ObjectId } from "mongodb";
import { getDatabase } from "../config/db.js";
import { getBookingById } from "../models/bookingModel.js";

// Stripe is optional at runtime: without STRIPE_SECRET_KEY the booking is
// still saved and the API clearly reports that checkout is not configured.
let stripeClient = null;
let stripeKeyUsed = "";

export const isStripeConfigured = () =>
  Boolean(process.env.STRIPE_SECRET_KEY?.trim());

export const getStripe = () => {
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();

  if (!secretKey) {
    return null;
  }

  if (!stripeClient || stripeKeyUsed !== secretKey) {
    stripeKeyUsed = secretKey;
    stripeClient = new Stripe(secretKey);
  }

  return stripeClient;
};

const getClientUrl = () => {
  const url =
    process.env.CLIENT_URL?.trim() || process.env.BETTER_AUTH_URL?.trim() || "";
  return url.replace(/\/$/, "");
};

export const getStripeCurrency = () =>
  (process.env.STRIPE_CURRENCY?.trim() || "usd").toLowerCase();

// Create a Stripe Checkout Session for one booking and return its URL.
export const createCheckoutSession = async (booking, customerEmail = "") => {
  const stripe = getStripe();
  const clientUrl = getClientUrl();

  const email = customerEmail || booking.customerEmail || "";

  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    // Keep the checkout in USD instead of Stripe auto-converting
    // the amount to the customer's local currency.
    adaptive_pricing: { enabled: false },
    // Pre-fill the email on Stripe's checkout page so the customer
    // does not have to type it again.
    ...(email ? { customer_email: email } : {}),
    client_reference_id: String(booking._id),
    metadata: {
      bookingId: String(booking._id),
      customerId: String(booking.customerId || ""),
    },
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: getStripeCurrency(),
          // Stripe expects the smallest currency unit (poisha/cents).
          unit_amount: Math.round(Number(booking.totalAmount) * 100),
          product_data: {
            name: booking.equipmentName || "Equipment rental",
            description: `Rental from ${booking.startDate} to ${booking.endDate}`,
          },
        },
      },
    ],
    success_url: `${clientUrl}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${clientUrl}/payment/cancel`,
  });

  return session;
};

let paymentIndexReady = false;

const getPaymentsCollection = async () => {
  const db = getDatabase();
  const payments = db.collection("payments");

  // One payment record per Stripe session, even if verify-payment and the
  // webhook both run. Index creation is best-effort.
  if (!paymentIndexReady) {
    paymentIndexReady = true;
    try {
      await payments.createIndex(
        { stripeSessionId: 1 },
        { unique: true, sparse: true }
      );
    } catch (error) {
      console.error("Could not create payments index:", error.message);
    }
  }

  return payments;
};

// Mark a booking as paid and store the transaction. Safe to call twice for
// the same Stripe session (verify-payment + webhook): the second call finds
// the existing payment and does not insert a duplicate.
// Returns the updated booking, or null when the booking does not exist.
export const markBookingPaid = async (bookingId, session) => {
  const booking = await getBookingById(bookingId);

  if (!booking) {
    return null;
  }

  const db = getDatabase();
  const paidAt = booking.paidAt || new Date();

  if (booking.paymentStatus !== "paid") {
    await db.collection("bookings").updateOne(
      { _id: new ObjectId(bookingId) },
      {
        $set: {
          paymentStatus: "paid",
          status: "confirmed",
          paidAt,
          updatedAt: new Date(),
        },
      }
    );
  }

  const payments = await getPaymentsCollection();
  const existingPayment = await payments.findOne({
    stripeSessionId: session.id,
  });

  if (!existingPayment) {
    try {
      await payments.insertOne({
        bookingId: String(booking._id),
        customerId: booking.customerId,
        ownerId: booking.ownerId,
        equipmentId: booking.equipmentId,
        amount: Number(booking.totalAmount) || 0,
        currency: session.currency || getStripeCurrency(),
        stripeSessionId: session.id,
        paymentIntentId:
          typeof session.payment_intent === "string"
            ? session.payment_intent
            : session.payment_intent?.id || null,
        status: "paid",
        createdAt: new Date(),
      });
    } catch (error) {
      // Duplicate key from a simultaneous insert is fine.
      if (error.code !== 11000) throw error;
    }
  }

  return {
    ...booking,
    paymentStatus: "paid",
    status: "confirmed",
    paidAt,
  };
};
