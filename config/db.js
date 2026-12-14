import { MongoClient } from "mongodb";

let client;
let database;

// Build MongoDB connection string from environment variables
const getMongoConnectionUri = () => {
  if (process.env.MONGODB_URI && process.env.MONGODB_URI.trim()) {
    return process.env.MONGODB_URI.trim();
  }

  const rawUsername = process.env.MONGODB_USR?.trim();
  const rawPassword = process.env.MONGODB_PWD?.trim();
  const host = process.env.MONGODB_HOST?.trim() || "cluster0.u23ovjm.mongodb.net";

  if (!rawUsername || !rawPassword) {
    throw new Error(
      "MongoDB credentials are missing. Set MONGODB_URI, or both MONGODB_USR and MONGODB_PWD."
    );
  }

  const username = encodeURIComponent(rawUsername);
  const password = encodeURIComponent(rawPassword);

  return `mongodb+srv://${username}:${password}@${host}/`;
};

export const connectToMongoDB = async () => {
  try {
    if (database) {
      return database;
    }

    const mongoUri = getMongoConnectionUri();
    client = new MongoClient(mongoUri);

    await client.connect();
    database = client.db(process.env.MONGODB_DB_NAME || "equipora");
    console.log("You successfully connected to MongoDB!");

    return database;
  } catch (err) {
    console.error("MongoDB connection failed:", err);
    throw err;
  }
};

export const getDatabase = () => {
  if (!database) {
    throw new Error(
      "Database connection is not established. Call connectToMongoDB first."
    );
  }
  return database;
};