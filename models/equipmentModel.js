import { getDatabase } from "../config/db.js";

export const getEquipmentCollection =  () => {
  const db =  getDatabase();
  return db.collection("equipment");
}