
require("dotenv").config();

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("../src/models/user");

async function seedRestaurant() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);

    const password = await bcrypt.hash("Restaurant123", 12);

    await User.findOneAndUpdate(
      { email: "restaurant.test@example.com" },
      {
        name: "Test Restaurant",
        email: "restaurant.test@example.com",
        password,
        role: "restaurant",
        isActive: true,
      },
      { upsert: true, new: true, runValidators: true }
    );

    console.log("Test restaurant account ready");
  } catch (error) {
    console.error(error.message);
  } finally {
    await mongoose.disconnect();
  }
}

seedRestaurant();
