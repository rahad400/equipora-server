
export const getEquipmentCollection = async () => {
  const db = getDatabase();
  return db.collection("equipment");
}