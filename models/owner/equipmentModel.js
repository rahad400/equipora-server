import { getDatabase } from "../../config/db.js";

export const getOwnerEquipmentCollection = () => {
  const db = getDatabase();
  return db.collection("equipment");
};

// Get all equipment from the database
 export const getAllEquipmentCollection = async () =>{
const equipmentCollection = await getOwnerEquipmentCollection()
return await equipmentCollection.find({}).sort({ createdAt: -1 }).toArray()
 }