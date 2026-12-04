import mongoose from 'mongoose';

const pickupRequestSchema = new mongoose.Schema(
  {
    passengerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    driverId: {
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
    pickupLocation: {
      name: { type: String, required: true, trim: true },
      address: { type: String, trim: true, default: '' },
      coordinates: { type: [Number], required: true }, // [lng, lat]
      requiresConfirmation: { type: Boolean, default: false },
      note: { type: String, trim: true, default: '' },
    },
    destination: {
      name: { type: String, trim: true, default: '' },
      address: { type: String, trim: true, default: '' },
      coordinates: { type: [Number], default: undefined },
    },
    status: {
      type: String,
      enum: ['PENDING', 'ACKNOWLEDGED', 'DECLINED', 'CANCELLED', 'EXPIRED'],
      default: 'PENDING',
      index: true,
    },
    requestedAt: {
      type: Date,
      default: Date.now,
    },
    respondedAt: {
      type: Date,
      default: null,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    driverNote: {
      type: String,
      trim: true,
      default: '',
    },
  },
  {
    timestamps: true,
  },
);

pickupRequestSchema.index({ tripId: 1, status: 1 });
pickupRequestSchema.index({ passengerId: 1, tripId: 1, status: 1 });

const PickupRequest = mongoose.model('PickupRequest', pickupRequestSchema);
export default PickupRequest;
