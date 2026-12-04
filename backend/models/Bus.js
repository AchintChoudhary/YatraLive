import mongoose from 'mongoose';

const busSchema = new mongoose.Schema(
  {
    driverId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    busName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    registrationNumber: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    ownershipVerificationStatus: {
      type: String,
      enum: ['UNVERIFIED', 'PENDING_VERIFICATION', 'VERIFIED'],
      default: 'UNVERIFIED',
    },
  },
  {
    timestamps: true,
  },
);

busSchema.index({ registrationNumber: 1 }, { unique: true });
busSchema.index({ driverId: 1, createdAt: -1 });

const Bus = mongoose.model('Bus', busSchema);
export default Bus;
