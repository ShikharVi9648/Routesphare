import dotenv from 'dotenv';
dotenv.config({ path: process.env.ENV_FILE ?? '../../.env' });
const { app, pool } = await import('./app.js');
const port = Number(process.env.API_PORT) || 4000;
const server = app.listen(port, () => console.log(JSON.stringify({ level: 'info', message: 'API listening', port })));
const shutdown = () => { server.close(() => { void pool.end().finally(() => process.exit(0)); }); setTimeout(() => process.exit(1), 10000).unref(); };
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
