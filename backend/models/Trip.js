import mongoose from 'mongoose';

const tripSchema = new mongoose.Schema(
  {
    driverId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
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
    routeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Route',
      required: true,
    },
    confirmedRouteSnapshot: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'COMPLETED', 'INTERRUPTED', 'EXPIRED'],
      default: 'ACTIVE',
      index: true,
    },
    trackingStatus: {
      type: String,
      enum: ['LIVE', 'DELAYED', 'UNAVAILABLE'],
      default: 'LIVE',
      index: true,
    },
    startedAt: {
      type: Date,
      default: Date.now,
    },
    endedAt: {
      type: Date,
      default: null,
    },
    latestLocation: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number], // [lng, lat]
        default: undefined,
      },
      accuracy: { type: Number, default: null },
      speed: { type: Number, default: null },
      heading: { type: Number, default: null },
      timestamp: { type: Date, default: null },
    },
    lastUpdatedAt: {
      type: Date,
      default: Date.now,
    },
    lastSequenceNumber: {
      type: Number,
      default: 0,
    },
    routeProgress: {
      progressMeters: { type: Number, default: 0 },
      progressRatio: { type: Number, default: 0 },
      distanceFromRouteMeters: { type: Number, default: 0 },
    },
    currentSegmentIndex: {
      type: Number,
      default: 0,
    },
    routeDeviationStatus: {
      type: String,
      enum: ['ON_ROUTE', 'DEVIATED', 'STATIONARY', 'UNKNOWN'],
      default: 'ON_ROUTE',
    },
    stationarySince: {
      type: Date,
      default: null,
    },
    interruptionReason: {
      type: String,
      trim: true,
      default: '',
    },
  },
  {
    timestamps: true,
  },
);

// Enforce at most one ACTIVE trip per driver and one ACTIVE trip per bus at the DB level
tripSchema.index(
  { driverId: 1 },
  { unique: true, partialFilterExpression: { status: 'ACTIVE' } },
);
tripSchema.index(
  { busId: 1 },
  { unique: true, partialFilterExpression: { status: 'ACTIVE' } },
);
tripSchema.index({ status: 1, trackingStatus: 1, lastUpdatedAt: -1 });
tripSchema.index({ latestLocation: '2dsphere' }, { sparse: true });
tripSchema.index({ 'confirmedRouteSnapshot.geometry': '2dsphere' });

const Trip = mongoose.model('Trip', tripSchema);
export default Trip;
