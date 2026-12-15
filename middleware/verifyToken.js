import { createRemoteJWKSet, jwtVerify } from "jose";

let jwks;
let jwksUrl = "";

const getAuthUrl = () => {
  const authUrl = process.env.BETTER_AUTH_URL?.trim().replace(/\/$/, "");

  if (!authUrl) {
    throw new Error("Missing BETTER_AUTH_URL environment variable.");
  }

  return authUrl;
};

const getJwks = () => {
  const authUrl = getAuthUrl();

  if (!jwks || jwksUrl !== authUrl) {
    jwksUrl = authUrl;
    jwks = createRemoteJWKSet(new URL(`${authUrl}/api/auth/jwks`));
  }

  return jwks;
};

const verifyToken = async (req, res, next) => {
  try {
    const authorization = req.headers.authorization;

    if (!authorization || !authorization.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized. Token is required.",
      });
    }

    const token = authorization.split(" ")[1];
    const authUrl = getAuthUrl();

    const { payload } = await jwtVerify(token, getJwks(), {
      issuer: authUrl,
      audience: authUrl,
    });

    if (!payload.sub) {
      return res.status(401).json({
        success: false,
        message: "Invalid authentication token.",
      });
    }

    // Role comes from the signed token, not from the request body.
    const payloadRole = typeof payload.role === "string" ? payload.role : "";
    const role =
      payloadRole === "owner" || payloadRole === "admin"
        ? payloadRole
        : "customer";

    req.user = {
      id: payload.sub,
      role,
      email: typeof payload.email === "string" ? payload.email : "",
    };

    next();
  } catch (error) {
    console.error("JWT verification failed:", error.message);

    return res.status(401).json({
      success: false,
      message: "Invalid or expired token.",
    });
  }
};

// Role middlewares. Use them after verifyToken, which sets req.user.role
// from the signed token. "Renter" is the customer role in this project.
const requireRole = (role, message) => (req, res, next) => {
  if (req.user?.role !== role) {
    return res.status(403).json({
      success: false,
      message,
    });
  }

  next();
};

export const verifyRenter = (req, res, next) => {
  if (req.user?.role !== "customer") {
    const message =
      req.user?.role === "admin"
        ? "Admins cannot book or rent equipment."
        : "Owners cannot book or rent equipment.";

    return res.status(403).json({
      success: false,
      message,
    });
  }

  next();
};

export const verifyOwner = requireRole(
  "owner",
  "Only equipment owners can do this."
);

// Kept for compatibility with the existing owner routes.
export const requireOwner = verifyOwner;

export const verifyAdmin = requireRole(
  "admin",
  "Only admins can do this."
);

export default verifyToken;
