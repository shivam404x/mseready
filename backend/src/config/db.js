import mongoose from 'mongoose';
import { env } from './env.js';

let memoryServer = null;

export async function connectDatabase() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (globalThis.__mseMongoPromise) {
    return globalThis.__mseMongoPromise;
  }

  let uri = env.mongodbUri;

  // mongodb-memory-server is strictly restricted to automated tests
  if (env.useInMemoryDb) {
    if (!env.isTest) {
      throw new Error(
        'USE_IN_MEMORY_DB=true is only permitted when NODE_ENV=test. Configure MONGODB_URI for development or production.'
      );
    }
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    uri = memoryServer.getUri();
  }

  mongoose.set('strictQuery', true);

  globalThis.__mseMongoPromise = mongoose
    .connect(uri, {
      autoIndex: true,
      serverSelectionTimeoutMS: process.env.VERCEL === '1' ? 5000 : 10000,
    })
    .then(() => mongoose.connection)
    .catch((err) => {
      globalThis.__mseMongoPromise = null;
      throw err;
    });

  return globalThis.__mseMongoPromise;
}

export async function disconnectDatabase() {
  globalThis.__mseMongoPromise = null;
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
