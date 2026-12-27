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
      required() {
        return this.authProvider === 'LOCAL';
      },
      trim: true,
    },
    passwordHash: {
      type: String,
      required() {
        return this.authProvider === 'LOCAL';
      },
      select: false,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
    },
    googleId: {
      type: String,
      trim: true,
    },
    authProvider: {
      type: String,
      enum: ['LOCAL', 'GOOGLE'],
      default: 'LOCAL',
    },
    avatar: {
      type: String,
      default: '',
    },
    role: {
      type: String,
      enum: ['DRIVER', 'PASSENGER'],
      required: true,
    },
  },
  {
    timestamps: true,
  },
);

userSchema.index(
  { mobileNumber: 1, role: 1 },
  { unique: true, partialFilterExpression: { mobileNumber: { $type: 'string' } } },
);
userSchema.index(
  { googleId: 1, role: 1 },
  { unique: true, partialFilterExpression: { googleId: { $type: 'string' } } },
);
userSchema.index(
  { email: 1, role: 1 },
  { unique: true, partialFilterExpression: { email: { $type: 'string' } } },
);

userSchema.methods.toSafeObject = function toSafeObject() {
  return {
    id: this._id.toString(),
    fullName: this.fullName,
    mobileNumber: this.mobileNumber,
    email: this.email,
    authProvider: this.authProvider,
    avatar: this.avatar,
    role: this.role,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

const User = mongoose.model('User', userSchema);
export default User;
