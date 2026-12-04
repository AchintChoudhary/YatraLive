import mongoose from 'mongoose';

const locationPointSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    address: { type: String, trim: true, default: '' },
    coordinates: {
      type: [Number], // [lng, lat]
      required: true,
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length === 2,
        message: 'Coordinates must be [longitude, latitude]',
      },
    },
  },
  { _id: false },
);

const stopSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    address: { type: String, trim: true, default: '' },
    coordinates: {
      type: [Number], // [lng, lat]
      required: true,
    },
    order: { type: Number, required: true, min: 0 },
    allowPickup: { type: Boolean, default: true },
    allowDropoff: { type: Boolean, default: true },
  },
  { _id: true },
);

const routeSegmentSchema = new mongoose.Schema(
  {
    index: { type: Number, required: true },
    start: { type: [Number], required: true },
    end: { type: [Number], required: true },
    lengthMeters: { type: Number, required: true },
    startDistanceMeters: { type: Number, required: true },
    endDistanceMeters: { type: Number, required: true },
    bearing: { type: Number, required: true },
  },
  { _id: false },
);

const approvedPickupPointSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    address: { type: String, trim: true, default: '' },
    coordinates: { type: [Number], required: true }, // [lng, lat]
    safetyNote: { type: String, trim: true, default: 'Driver-approved pickup point' },
    requiresConfirmation: { type: Boolean, default: true },
    segmentIndex: { type: Number, default: 0 },
    progressMeters: { type: Number, default: 0 },
  },
  { _id: true },
);

const approvedPickupZoneSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    center: { type: [Number], required: true }, // [lng, lat]
    radiusMeters: { type: Number, default: 300, min: 50, max: 2000 },
    requiresConfirmation: { type: Boolean, default: true },
  },
  { _id: true },
);

const routeSchema = new mongoose.Schema(
  {
    driverId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    routeName: {
      type: String,
      trim: true,
      default: '',
    },
    startLocation: {
      type: locationPointSchema,
      required: true,
    },
    destination: {
      type: locationPointSchema,
      required: true,
    },
    waypoints: {
      type: [
        new mongoose.Schema(
          {
            name: { type: String, trim: true, default: '' },
            address: { type: String, trim: true, default: '' },
            coordinates: { type: [Number], required: true },
            order: { type: Number, required: true },
          },
          { _id: false },
        ),
      ],
      default: [],
    },
    stops: {
      type: [stopSchema],
      default: [],
    },
    geometry: {
      type: {
        type: String,
        enum: ['LineString', 'MultiLineString'],
        required: true,
      },
      coordinates: {
        type: mongoose.Schema.Types.Mixed,
        required: true,
      },
    },
    routeSegments: {
      type: [routeSegmentSchema],
      default: [],
    },
    cumulativeDistances: {
      type: [Number],
      default: [],
    },
    distanceMeters: {
      type: Number,
      required: true,
      min: 1,
    },
    estimatedDurationSeconds: {
      type: Number,
      required: true,
      min: 1,
    },
    pickupPolicy: {
      type: String,
      enum: ['FIXED_STOPS', 'FLEXIBLE_PICKUP', 'BOTH'],
      default: 'FIXED_STOPS',
    },
    approvedPickupPoints: {
      type: [approvedPickupPointSchema],
      default: [],
    },
    approvedPickupZones: {
      type: [approvedPickupZoneSchema],
      default: [],
    },
    routeVersion: {
      type: Number,
      default: 1,
    },
    isConfirmed: {
      type: Boolean,
      default: false,
    },
    confirmedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

routeSchema.index({ geometry: '2dsphere' });
routeSchema.index({ driverId: 1, updatedAt: -1 });

const Route = mongoose.model('Route', routeSchema);
export default Route;
