import dotenv from 'dotenv';
import { connectDB, disconnectDB } from '../config/db.js';
import { seedDatabase } from './seedData.js';

dotenv.config();

async function run() {
  try {
    await connectDB();
    const result = await seedDatabase({ reset: true });
    console.log('Database seeded successfully:', result);
  } catch (error) {
    console.error('Error seeding database:', error);
    process.exitCode = 1;
  } finally {
    await disconnectDB();
  }
}

run();
