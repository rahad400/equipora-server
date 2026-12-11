import { getDatabase } from "../../config/database.js";

export const getEquipmentCollection = () => {
  const db = getDatabase();
  return db.collection("equipment");
};
