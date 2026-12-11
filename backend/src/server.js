import dotenv from 'dotenv';
import app from './app.js';
import { connectDB } from './config/db.js';
import { seedDatabase } from './seed/seedData.js';

dotenv.config();

const PORT = Number(process.env.PORT) || 5000;

async function startServer() {
  try {
    const { isMemory } = await connectDB();
    if (isMemory && process.env.AUTO_SEED_MEMORY === 'true') {
      await seedDatabase({ reset: false });
      console.log('Seeded in-memory database with demo data.');
    }

    app.listen(PORT, () => {
      console.log(`WorkSphere API server running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('Failed to start WorkSphere server:', error.message);
    process.exit(1);
  }
}

startServer();
