
const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: ["customer", "restaurant", "rider", "admin"],
      default: "customer",
      required: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    capacity: {
  type: Number,
  default: 2,
  min: 1
},
activeOrderCount: {
  type: Number,
  default: 0,
  min: 0
},
isAvailable: {
  type: Boolean,
  default: true
},
  },
  { timestamps: true }
);

module.exports = mongoose.model("User", userSchema);
