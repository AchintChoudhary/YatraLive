import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    mobileNumber: {
      type: String,
      required: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: ['DRIVER', 'PASSENGER'],
      required: true,
    },
    mobileVerified: {
      type: Boolean,
      default: false,
    },
    verificationStatus: {
      type: String,
      enum: ['UNVERIFIED', 'MOBILE_VERIFIED'],
      default: 'UNVERIFIED',
    },
    otpCodeHash: {
      type: String,
      select: false,
      default: null,
    },
    otpExpiresAt: {
      type: Date,
      select: false,
      default: null,
    },
    otpAttempts: {
      type: Number,
      select: false,
      default: 0,
    },
    otpLastSentAt: {
      type: Date,
      select: false,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

userSchema.index({ mobileNumber: 1, role: 1 }, { unique: true });

userSchema.methods.toSafeObject = function toSafeObject() {
  return {
    id: this._id.toString(),
    fullName: this.fullName,
    mobileNumber: this.mobileNumber,
    role: this.role,
    mobileVerified: this.mobileVerified,
    verificationStatus: this.verificationStatus,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

const User = mongoose.model('User', userSchema);
export default User;
