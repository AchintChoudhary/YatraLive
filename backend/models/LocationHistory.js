import mongoose from 'mongoose';
import env from '../config/env.js';

const locationHistorySchema = new mongoose.Schema(
  {
    tripId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Trip',
      required: true,
      index: true,
    },
    coordinates: {
      type: [Number], // [lng, lat]
      required: true,
    },
    accuracy: {
      type: Number,
      default: null,
    },
    speed: {
      type: Number,
      default: null,
    },
    heading: {
      type: Number,
      default: null,
    },
    timestamp: {
      type: Date,
      required: true,
    },
    sequenceNumber: {
      type: Number,
      required: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  },
);

locationHistorySchema.index({ tripId: 1, sequenceNumber: -1 });
locationHistorySchema.index(
  { createdAt: 1 },
  { expireAfterSeconds: env.GPS_HISTORY_RETENTION_DAYS * 86400 },
);

const LocationHistory = mongoose.model('LocationHistory', locationHistorySchema);
export default LocationHistory;
