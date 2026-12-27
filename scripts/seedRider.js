
require("dotenv").config();

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("../src/models/user");

async function seedRider() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);

    const password = await bcrypt.hash("Rider12345", 12);

    const rider = await User.findOneAndUpdate(
      { email: "rider.test@example.com" },
      {
        name: "Test Rider",
        email: "rider.test@example.com",
        password,
        role: "rider",
        isActive: true
      },
      {
        upsert: true,
        new: true,
        runValidators: true,
        setDefaultsOnInsert: true
      }
    );

    console.log("Rider account ready:", rider._id.toString());
  } catch (error) {
    console.error("Rider creation failed:", error.message);
  } finally {
    await mongoose.disconnect();
  }
}

seedRider();
