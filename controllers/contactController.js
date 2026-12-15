import { getDatabase } from "../config/db.js";

// POST /contact — save a message from the public contact form.
export const createContactMessage = async (req, res) => {
  try {
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const email =
      typeof req.body?.email === "string" ? req.body.email.trim() : "";
    const subject =
      typeof req.body?.subject === "string" ? req.body.subject.trim() : "";
    const message =
      typeof req.body?.message === "string" ? req.body.message.trim() : "";

    if (!name || !email || !subject || !message) {
      return res.status(400).json({
        success: false,
        message: "Name, email, subject and message are required.",
      });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid email address.",
      });
    }

    if (name.length > 100 || subject.length > 200 || message.length > 5000) {
      return res.status(400).json({
        success: false,
        message: "Message is too long.",
      });
    }

    const db = getDatabase();
    await db.collection("contact_messages").insertOne({
      name,
      email,
      subject,
      message,
      status: "new",
      createdAt: new Date(),
    });

    return res.status(201).json({
      success: true,
      message: "Message sent successfully. We will get back to you soon.",
    });
  } catch (error) {
    console.error("Error saving contact message:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to send message. Please try again.",
    });
  }
};
