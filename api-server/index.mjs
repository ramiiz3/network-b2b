import { createApiServer } from './server.mjs';

// Hostinger assigns the listening port through PORT. Managed Node apps must
// bind to the provided port and accept the platform's reverse-proxy traffic.
const host = process.env.NETWORK_API_HOST || (process.env.PORT ? '0.0.0.0' : '127.0.0.1');
const port = Number(process.env.PORT || process.env.NETWORK_API_PORT || 4000);
const app = createApiServer({ host, port });

try {
  const address = await app.listen();
  console.log(`\nNETWORK B2B v3.1.0 is running`);
  console.log(`API:   http://${host}:${address.port}`);
  console.log(`Health: http://${host}:${address.port}/health/ready`);
  console.log(`Database: ${process.env.NETWORK_DB_PATH || (process.env.NODE_ENV === 'production' ? `${process.env.HOME || process.cwd()}/.network-b2b/networking.sqlite` : './api-server/data/networking.sqlite')}`);
  console.log(process.env.NODE_ENV === 'production' ? 'Production mode: the frontend and API are served from this Node.js app.' : 'Local development API.');
  console.log('Press Ctrl+C to stop.\n');
} catch (error) {
  console.error('API startup failed:', error.message);
  process.exitCode = 1;
}

const shutdown = async () => {
  await app.close().catch(() => {});
  process.exit(0);
};
process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
