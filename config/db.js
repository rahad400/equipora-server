import { MongoClient } from "mongodb";

let client;
let database;
let connectionPromise;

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

// Cached connection: concurrent requests share one connect attempt, which
// matters on serverless (Vercel) where there is no startup phase. A failed
// attempt is cleared so the next request can retry.
export const connectToMongoDB = async () => {
  if (database) {
    return database;
  }

  if (!connectionPromise) {
    connectionPromise = (async () => {
      const mongoUri = getMongoConnectionUri();
      // Small pool: every Vercel instance opens its own pool, and a big
      // default pool can exhaust Atlas connections.
      client = new MongoClient(mongoUri, {
        serverSelectionTimeoutMS: 10000,
        maxPoolSize: 5,
        minPoolSize: 0,
        maxIdleTimeMS: 10000,
      });

      // If this connection ever closes (Atlas failover, idle drop),
      // forget the cached database so the next request reconnects
      // instead of failing on a dead connection forever.
      const connectedClient = client;
      connectedClient.once("close", () => {
        if (client === connectedClient) {
          client = null;
          database = null;
          connectionPromise = null;
        }
      });

      await client.connect();
      database = client.db(process.env.MONGODB_DB_NAME || "equipora");
      console.log("You successfully connected to MongoDB!");

      return database;
    })();
  }

  try {
    return await connectionPromise;
  } catch (err) {
    connectionPromise = null;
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