import dns from 'node:dns';
import mongoose from 'mongoose';
import logger from '../utils/logger.js';

/**
 * connectDB
 * Establishes connection to MongoDB Atlas via Mongoose.
 * Called once at server startup in server.js — before app starts listening.
 *
 * Mongoose maintains the connection pool internally.
 * No need to call this more than once.
 */
const connectDB = async () => {
  try {
    // Atlas "mongodb+srv" addresses need SRV lookups, which some local DNS
    // resolvers refuse. DNS_SERVERS (comma-separated) overrides the resolver.
    const dnsServers = (process.env.DNS_SERVERS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
    if (dnsServers.length > 0) dns.setServers(dnsServers);

    const conn = await mongoose.connect(process.env.MONGO_URI, {
      dbName: 'adira',
      // These are the recommended options for production stability
      serverSelectionTimeoutMS: 5000, // Fail fast if Atlas is unreachable
      socketTimeoutMS: 45000,         // Close sockets after 45s of inactivity
    });

    logger.info(`MongoDB connected: ${conn.connection.host}`);
  } catch (error) {
    logger.error(`MongoDB connection failed: ${error.message}`);
    // Exit process — app cannot run without DB
    process.exit(1);
  }
};

// ── Mongoose connection event listeners ───────────────────────────
// These fire after initial connection and handle runtime disconnects

mongoose.connection.on('disconnected', () => {
  logger.warn('MongoDB disconnected');
});

mongoose.connection.on('reconnected', () => {
  logger.info('MongoDB reconnected');
});

// The process entry point owns signal handling so it can close the HTTP
// server before disconnecting Mongoose. Keep database shutdown reusable.
export const closeDB = async () => {
  if (mongoose.connection.readyState === 0) return;
  await mongoose.disconnect();
};

export default connectDB;
