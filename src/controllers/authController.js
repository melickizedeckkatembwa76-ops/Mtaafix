import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { env } from '../config/environment.js';
import { ApiResponse } from '../utils/apiResponse.js';

function generateToken(user) {
  return jwt.sign(
    {
      id: user._id,
      role: user.role,
      username: user.username,
      email: user.email
    },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN }
  );
}

/**
 * Register a new citizen account
 * Public registration cannot create administrator accounts.
 */
export async function register(req, res, next) {
  try {
    const { fullName, username, email, phoneNumber, password } = req.body;

    const existingUser = await User.findOne({
      $or: [{ email: email.toLowerCase() }, { username: username.toLowerCase() }]
    });

    if (existingUser) {
      if (existingUser.email === email.toLowerCase()) {
        return ApiResponse.error(res, 409, 'An account with this email address already exists');
      }
      return ApiResponse.error(res, 409, 'This username is already taken');
    }

    const salt = await bcrypt.genSalt(12);
    const passwordHash = await bcrypt.hash(password, salt);

    const newUser = await User.create({
      fullName,
      username: username.toLowerCase(),
      email: email.toLowerCase(),
      phoneNumber: phoneNumber || null,
      passwordHash,
      role: 'USER', // Strictly citizen role for public registration
      isActive: true,
      isVerified: true // auto-verify citizen for demo simplicity
    });

    const token = generateToken(newUser);

    return ApiResponse.success(res, 201, 'Registration successful', {
      token,
      user: newUser.toJSON()
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Standard citizen / universal login
 */
export async function login(req, res, next) {
  try {
    const { identifier, password } = req.body;
    const lowerIdentifier = identifier.toLowerCase();

    const user = await User.findOne({
      $or: [{ email: lowerIdentifier }, { username: lowerIdentifier }]
    }).select('+passwordHash');

    if (!user) {
      return ApiResponse.error(res, 401, 'Invalid credentials');
    }

    if (!user.isActive) {
      return ApiResponse.error(res, 403, 'Account has been deactivated. Please contact support.');
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return ApiResponse.error(res, 401, 'Invalid credentials');
    }

    user.lastLogin = new Date();
    await user.save();

    const token = generateToken(user);

    return ApiResponse.success(res, 200, 'Login successful', {
      token,
      user: user.toJSON()
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Dedicated administrative login
 */
export async function adminLogin(req, res, next) {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({
      email: email.toLowerCase(),
      role: 'ADMIN'
    }).select('+passwordHash');

    if (!user) {
      return ApiResponse.error(res, 401, 'Invalid administrative credentials');
    }

    if (!user.isActive) {
      return ApiResponse.error(res, 403, 'Administrator account is deactivated');
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return ApiResponse.error(res, 401, 'Invalid administrative credentials');
    }

    user.lastLogin = new Date();
    await user.save();

    const token = generateToken(user);

    return ApiResponse.success(res, 200, 'Administrator authenticated successfully', {
      token,
      user: user.toJSON()
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get profile of currently authenticated user
 */
export async function getMe(req, res, next) {
  try {
    return ApiResponse.success(res, 200, 'User profile retrieved', {
      user: req.user.toJSON()
    });
  } catch (error) {
    next(error);
  }
}
