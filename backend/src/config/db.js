import mongoose from 'mongoose';

let memoryServer = null;

/**
 * Connect to MongoDB using MONGO_URI or an in-memory MongoDB server when USE_MEMORY_DB=true.
 */
export async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    return { isMemory: Boolean(memoryServer) };
  }

  const useMemory = process.env.USE_MEMORY_DB === 'true';

  if (useMemory) {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    const uri = memoryServer.getUri();
    await mongoose.connect(uri);
    console.log(`MongoDB Memory Server connected at ${uri}`);
    return { isMemory: true };
  }

  const mongoUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/worksphere';
  try {
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 });
    console.log(`MongoDB connected: ${mongoose.connection.host}`);
    return { isMemory: false };
  } catch (error) {
    if (error.message?.includes('ECONNREFUSED') || error.name === 'MongooseServerSelectionError') {
      console.error(
        '\n[MongoDB Hint] Could not reach MongoDB at ' +
          mongoUri +
          '.\n' +
          'Start MongoDB via Docker (`docker compose up -d` in the project root after opening Docker Desktop),\n' +
          'start your local MongoDB Windows service, or set a MongoDB Atlas URI in backend/.env (MONGO_URI=...).\n'
      );
    }
    throw error;
  }
}

export async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
