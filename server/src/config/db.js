import mongoose from "mongoose";

mongoose.set("bufferCommands", false);

export async function connectDB(uri) {
  const mongoUri = uri || "mongodb://127.0.0.1:27017/the-fafda-club";
  await mongoose.connect(mongoUri, {
    serverSelectionTimeoutMS: 3000,
  });
  return mongoose.connection;
}

export function isDbConnected() {
  return mongoose.connection.readyState === 1;
}
