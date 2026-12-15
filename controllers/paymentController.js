import { connectToMongoDB } from "../config/db.js";
import { isObjectIdString } from "../models/bookingModel.js";
import { getStripe, markBookingPaid } from "../utils/stripePayments.js";

// POST /payments/webhook — Stripe calls this directly (no JWT).
// The route uses express.raw so the signature can be verified against the
// exact request body. Without STRIPE_WEBHOOK_SECRET the webhook is disabled
// and payment is confirmed through POST /bookings/verify-payment instead.
export const stripeWebhook = async (req, res) => {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  const stripe = getStripe();

  if (!webhookSecret || !stripe) {
    return res.status(501).json({
      success: false,
      message:
        "Stripe webhook is not configured. Set STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET.",
    });
  }

  let event;

  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      req.headers["stripe-signature"],
      webhookSecret
    );
  } catch (error) {
    console.error("Stripe webhook signature check failed:", error.message);

    return res.status(400).json({
      success: false,
      message: "Invalid Stripe webhook signature.",
    });
  }

  try {
    if (event.type === "checkout.session.completed") {
      const session = event.data.object;
      const bookingId =
        session.metadata?.bookingId || session.client_reference_id || "";

      if (session.payment_status === "paid" && isObjectIdString(bookingId)) {
        await connectToMongoDB();
        await markBookingPaid(bookingId, session);
      }
    }

    return res.status(200).json({ success: true, received: true });
  } catch (error) {
    console.error("Error handling Stripe webhook:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to handle Stripe webhook.",
    });
  }
};
