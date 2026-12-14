import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import app from './app.js';

async function start() {
  try {
    await connectDB();
    console.log(`Connected to MongoDB (${env.mongoUri})`);
    app.listen(env.port, () => {
      console.log(`IronPulse API running on http://localhost:${env.port} [TZ=${env.tz}]`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

start();
