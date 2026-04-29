const authService = require("../services/authService");
const User = require("../models/User");

const authController = {
  register: async (req, res) => {
    try {
      const { username, password, company_id, role } = req.body;

      const existingUser = await User.findOne({ username });
      if (existingUser) {
        return res.status(400).json({ message: "User already exists" });
      }

      const password_hash = await authService.hashPassword(password);

      const newUser = await User.create({
        username,
        password_hash,
        company_id: company_id || null,
        role: role || "user",
      });

      const token = authService.generateToken(newUser);

      res.status(201).json({
        message: "User registered successfully",
        token,
        user: {
          id: newUser._id,
          username: newUser.username,
          role: newUser.role,
        },
      });
    } catch (error) {
      console.error("Error during registration:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  },

  login: async (req, res) => {
    try {
      const { username, password } = req.body;

      const user = await User.findOne({ username });
      if (!user) {
        return res.status(400).json({ message: "Invalid credentials" });
      }

      const isMatch = await authService.comparePassword(
        password,
        user.password_hash
      );
      if (!isMatch) {
        return res.status(400).json({ message: "Invalid credentials" });
      }

      const token = authService.generateToken(user);

      res.status(200).json({
        message: "Logged in successfully",
        token,
        user: {
          id: user._id,
          username: user.username,
          role: user.role,
          company_id: user.company_id,
        },
      });
    } catch (error) {
      console.error("Error during login:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  },

  getMe: async (req, res) => {
    if (!req.user) {
      return res.status(401).json({ message: "User not authenticated." });
    }
    try {
      const user = await User.findById(req.user._id);
      if (!user) {
        return res.status(404).json({ message: "User not found." });
      }
      res.status(200).json({
        user: {
          id: user._id,
          username: user.username,
          role: user.role,
          company_id: user.company_id,
        },
      });
    } catch (error) {
      console.error("Error fetching user data in getMe:", error);
      res.status(500).json({ message: "Internal server error." });
    }
  },
};

module.exports = authController;
