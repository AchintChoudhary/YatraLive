import mongoose from 'mongoose';

const passengerTrackingHistorySchema = new mongoose.Schema(
  {
    passengerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    tripId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Trip',
      required: true,
      index: true,
    },
    busId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Bus',
      required: true,
    },
    busSnapshot: {
      busName: { type: String, trim: true },
      registrationNumber: { type: String, trim: true, uppercase: true },
    },
    pickupLocation: {
      name: { type: String, required: true, trim: true },
      address: { type: String, trim: true, default: '' },
      coordinates: { type: [Number], required: true }, // [lng, lat]
      eligibleStopName: { type: String, trim: true, default: '' },
      requiresConfirmation: { type: Boolean, default: false },
    },
    destination: {
      name: { type: String, required: true, trim: true },
      address: { type: String, trim: true, default: '' },
      coordinates: { type: [Number], required: true }, // [lng, lat]
    },
    trackingStartedAt: {
      type: Date,
      default: Date.now,
    },
    trackingEndedAt: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: ['TRACKING', 'STOPPED', 'BUS_TRIP_ENDED', 'TRACKING_UNAVAILABLE'],
      default: 'TRACKING',
    },
  },
  {
    timestamps: true,
  },
);

passengerTrackingHistorySchema.index(
  { passengerId: 1, tripId: 1 },
  { unique: true, partialFilterExpression: { status: 'TRACKING' } },
);
passengerTrackingHistorySchema.index({ passengerId: 1, createdAt: -1 });

const PassengerTrackingHistory = mongoose.model(
  'PassengerTrackingHistory',
  passengerTrackingHistorySchema,
);
export default PassengerTrackingHistory;
