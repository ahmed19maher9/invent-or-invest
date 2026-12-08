const mongoose = require('mongoose');
require('dotenv').config();
const seedDatabase = require('./sampleData');

// MongoDB connection
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/invent-or-invest';

async function runSeed() {
  try {
    // Connect to MongoDB
    await mongoose.connect(MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    
    console.log('🔗 Connected to MongoDB');
    
    // Run the seed function
    await seedDatabase();
    
    // Close the connection
    await mongoose.connection.close();
    console.log('🔌 Database connection closed');
    
  } catch (error) {
    console.error('❌ Error running seed:', error);
    process.exit(1);
  }
}

// Run the seed
runSeed();
