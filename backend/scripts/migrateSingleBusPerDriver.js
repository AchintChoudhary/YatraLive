import { connectDB, disconnectDB } from '../config/db.js';
import Bus from '../models/Bus.js';

/**
 * Safe migration check before enforcing unique driverId index on Bus collection.
 * Does NOT automatically delete buses or trip history.
 */
async function run() {
  await connectDB();

  const duplicates = await Bus.aggregate([
    {
      $group: {
        _id: '$driverId',
        count: { $sum: 1 },
        buses: { $push: { id: '$_id', busName: '$busName', registrationNumber: '$registrationNumber' } },
      },
    },
    { $match: { count: { $gt: 1 } } },
  ]);

  if (duplicates.length > 0) {
    console.error('Migration aborted: Found drivers with multiple registered buses.');
    console.error('Resolve these duplicates manually without deleting trip history before creating unique driverId index:');
    for (const dup of duplicates) {
      console.error(`Driver ${dup._id}:`, dup.buses);
    }
    await disconnectDB();
    process.exit(1);
  }

  const existingIndexes = await Bus.collection.indexes();
  for (const idx of existingIndexes) {
    if (idx.name === 'driverId_1' && !idx.unique) {
      await Bus.collection.dropIndex('driverId_1');
      console.log('Dropped old non-unique index driverId_1');
    }
    if (idx.name === 'driverId_1_createdAt_-1') {
      await Bus.collection.dropIndex('driverId_1_createdAt_-1');
      console.log('Dropped old compound index driverId_1_createdAt_-1');
    }
  }

  await Bus.syncIndexes();
  console.log('Bus indexes synchronized successfully (unique driverId & registrationNumber).');
  await disconnectDB();
}

run().catch(async (err) => {
  console.error('Migration failed:', err);
  await disconnectDB();
  process.exit(1);
});
