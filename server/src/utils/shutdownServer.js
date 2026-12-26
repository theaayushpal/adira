/**
 * Close the HTTP listener before closing its database dependency.
 * Rejects if either shutdown step fails so the process can report failure.
 */
const shutdownServer = ({ server, closeDatabase, logger, signal }) =>
  new Promise((resolve, reject) => {
    logger.info(`${signal} received — shutting down gracefully`);

    server.close(async (serverError) => {
      if (serverError) {
        reject(serverError);
        return;
      }

      logger.info('HTTP server closed');

      try {
        await closeDatabase();
        logger.info('MongoDB connection closed');
        resolve();
      } catch (databaseError) {
        reject(databaseError);
      }
    });
  });

export default shutdownServer;
