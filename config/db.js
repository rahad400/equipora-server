import { MongoClient } from "mongodb";
const username = encodeURIComponent(process.env.MONGODB_USR);
const password = encodeURIComponent(process.env.MONGODB_PWD);
if (!username || !password) {
  throw new Error("MongoDB username or password is not defined in environment variables.");
}
const client = new MongoClient(
  `mongodb+srv://${username}:${password}@cluster0.u23ovjm.mongodb.net/`
);

export async function connectToMongoDB() {
  try {
    await client.connect();

    console.log("You successfully connected to MongoDB!");

    return client;
  } catch (err) {
    console.error("MongoDB connection failed:", err);
    throw err;
  }
}

