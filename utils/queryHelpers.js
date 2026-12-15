// Query params can arrive as objects or arrays (for example
// ?category[$ne]=x). Only plain strings are safe to use in MongoDB queries,
// so anything else becomes an empty string.
export const cleanQueryString = (value) => {
  if (Array.isArray(value)) {
    return cleanQueryString(value[0]);
  }

  return typeof value === "string" ? value.trim() : "";
};

// Read a non-negative number from a query param, or null when it is missing
// or not a valid number.
export const cleanQueryNumber = (value) => {
  const text = cleanQueryString(value);

  if (!text) {
    return null;
  }

  const number = Number(text);
  return Number.isFinite(number) && number >= 0 ? number : null;
};
