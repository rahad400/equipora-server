import { getDatabase } from "../../config/db.js";

export const getOwnerEquipmentCollection = () => {
  const db = getDatabase();
  return db.collection("equipment");
};
