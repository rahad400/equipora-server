import { MongoClient } from "mongodb";
const username = encodeURIComponent(process.env.MONGODB_USR);
const password = encodeURIComponent(process.env.MONGODB_PWD);
if (!username || !password) {
  throw new Error("MongoDB username or password is not defined in environment variables.");
}
const client = new MongoClient(
  `mongodb+srv://${username}:${password}@cluster0.u23ovjm.mongodb.net/`
);

let database;

export  const connectToMongoDB = async () => {
  try {
    await client.connect();
    database = client.db("equipora");
    console.log("You successfully connected to MongoDB!");

    return database;
  } catch (err) {
    console.error("MongoDB connection failed:", err);
    throw err;
  }
}

 export const getDatabase = () => {
    if(!database) {
        throw new Error("Database connection is not established. Call connectToMongoDB first.");
    }
    return database;
}