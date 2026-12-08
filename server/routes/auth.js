const express = require('express');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const AuditLog = require('../models/AuditLog');
const AuditLogger = require('../utils/auditLogger');
const { auth } = require('../middleware/auth');
const router = express.Router();

// Generate JWT token
const generateToken = (userId) => {
  return jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: '30d' });
};

// @route   POST /api/auth/register
// @desc    Register a new user
router.post('/register', [
  body('firstName').trim().isLength({ min: 2 }).withMessage('First name must be at least 2 characters'),
  body('lastName').trim().isLength({ min: 2 }).withMessage('Last name must be at least 2 characters'),
  body('email').isEmail().normalizeEmail().withMessage('Please provide a valid email'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('role').isIn([
    'Creator', 'Inventor', 'Investor', 'CTO', 'CFO', 'COO', 'CMO', 'CPO', 'CHRO', 'CISO',
    'Developer', 'Designer', 'Marketer',
    'Project Manager', 'Sales', 'Business Analyst', 'Data Scientist',
    'Product Manager', 'UX Designer', 'UI Designer', 'Full Stack Developer',
    'Backend Developer', 'Frontend Developer', 'Mobile Developer',
    'DevOps Engineer', 'QA Engineer', 'Technical Writer', 'Consultant',
    'Advisor', 'Mentor', 'Legal Counsel', 'Accountant', 'Financial Analyst'
  ]).withMessage('Invalid role')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        message: errors.array()[0].msg,
        errors: errors.array() 
      });
    }

    const { firstName, lastName, email, password, role } = req.body;

    // Check if user already exists
    let user = await User.findOne({ email });
    if (user) {
      return res.status(400).json({ message: 'User already exists' });
    }

    // Create new user
    user = new User({
      firstName,
      lastName,
      email,
      password,
      role
    });

    await user.save();

    // Create audit log entry for user registration
    await AuditLogger.userRegistration(user, req);

    // Generate token
    const token = generateToken(user._id);

    res.status(201).json({
      token,
      user: {
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        role: user.role,
        isVerified: user.isVerified,
        verificationStatus: user.verificationStatus
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/auth/login
// @desc    Authenticate user & get token
router.post('/login', [
  body('email').isEmail().normalizeEmail().withMessage('Please provide a valid email'),
  body('password').exists().withMessage('Password is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        message: errors.array()[0].msg,
        errors: errors.array() 
      });
    }

    const { email, password } = req.body;

    // Check for user
    const user = await User.findOne({ email });
    if (!user) {
      // Create audit log entry for failed login - user not found
      try {
        await AuditLog.createLog({
          action: 'security_event',
          user: null, // No user found
          details: `Failed login attempt for non-existent email: ${email}`,
          ipAddress: req.ip || req.connection.remoteAddress || '127.0.0.1',
          userAgent: req.get('User-Agent') || 'Unknown',
          severity: 'medium',
          metadata: {
            loginMethod: 'email_password',
            attemptedEmail: email,
            reason: 'user_not_found'
          }
        });
      } catch (auditError) {
        console.error('Failed to create audit log for failed login:', auditError);
      }
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    // Check if user is banned
    if (user.isBanned) {
      return res.status(403).json({ message: 'Account is banned' });
    }

    // Check password
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      // Create audit log entry for failed login - wrong password
      try {
        await AuditLog.createLog({
          action: 'security_event',
          user: user._id,
          details: `Failed login attempt for ${user.firstName} ${user.lastName} - wrong password`,
          ipAddress: req.ip || req.connection.remoteAddress || '127.0.0.1',
          userAgent: req.get('User-Agent') || 'Unknown',
          severity: 'medium',
          metadata: {
            loginMethod: 'email_password',
            email: user.email,
            reason: 'wrong_password'
          }
        });
      } catch (auditError) {
        console.error('Failed to create audit log for failed login:', auditError);
      }
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    // Update last login
    user.lastLogin = new Date();
    await user.save();

    // Create audit log entry for successful login
    try {
      await AuditLog.createLog({
        action: 'user_login',
        user: user._id,
        details: `${user.firstName} ${user.lastName} logged into system`,
        ipAddress: req.ip || req.connection.remoteAddress || '127.0.0.1',
        userAgent: req.get('User-Agent') || 'Unknown',
        severity: 'low',
        metadata: {
          loginMethod: 'email_password',
          email: user.email,
          role: user.role
        }
      });
    } catch (auditError) {
      console.error('Failed to create audit log for login:', auditError);
    }

    // Generate token
    const token = generateToken(user._id);

    res.json({
      token,
      user: {
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        role: user.role,
        isVerified: user.isVerified,
        verificationStatus: user.verificationStatus,
        profilePicture: user.profilePicture
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/auth/face-login
// @desc    Authenticate user using face recognition
router.post('/face-login', [
  body('faceData').notEmpty().withMessage('Face data is required'),
  body('email').isEmail().normalizeEmail().withMessage('Please provide a valid email')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { email, faceData } = req.body;

    // Find user by email
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ message: 'User not found' });
    }

    // Check if user has face data
    if (!user.faceData) {
      return res.status(400).json({ message: 'Face recognition not set up for this account' });
    }

    // In a real implementation, you would use face-api.js or similar to compare face data
    // For now, we'll simulate the comparison
    const faceMatch = await compareFaceData(user.faceData, faceData);
    
    if (!faceMatch) {
      return res.status(400).json({ message: 'Face recognition failed' });
    }

    // Update last login
    user.lastLogin = new Date();
    await user.save();

    // Create audit log entry for successful face login
    try {
      await AuditLog.createLog({
        action: 'user_login',
        user: user._id,
        details: `${user.firstName} ${user.lastName} logged into system using face recognition`,
        ipAddress: req.ip || req.connection.remoteAddress || '127.0.0.1',
        userAgent: req.get('User-Agent') || 'Unknown',
        severity: 'low',
        metadata: {
          loginMethod: 'face_recognition',
          email: user.email,
          role: user.role
        }
      });
    } catch (auditError) {
      console.error('Failed to create audit log for face login:', auditError);
    }

    // Generate token
    const token = generateToken(user._id);

    res.json({
      token,
      user: {
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        role: user.role,
        isVerified: user.isVerified,
        verificationStatus: user.verificationStatus
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/auth/setup-face-recognition
// @desc    Set up face recognition for user
router.post('/setup-face-recognition', auth, [
  body('faceData').notEmpty().withMessage('Face data is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { faceData } = req.body;

    // Update user with face data
    await User.findByIdAndUpdate(req.user._id, { faceData });

    res.json({ message: 'Face recognition set up successfully' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/auth/verify-identity
// @desc    Submit identity card for verification
router.post('/verify-identity', auth, [
  body('frontImage').notEmpty().withMessage('Front image is required'),
  body('backImage').notEmpty().withMessage('Back image is required'),
  body('cardNumber').notEmpty().withMessage('Card number is required'),
  body('expiryDate').notEmpty().withMessage('Expiry date is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { frontImage, backImage, cardNumber, expiryDate } = req.body;

    // Update user with identity card information
    await User.findByIdAndUpdate(req.user._id, {
      identityCard: {
        frontImage,
        backImage,
        cardNumber,
        expiryDate: new Date(expiryDate),
        isVerified: false
      },
      verificationStatus: 'pending'
    });

    // In a real implementation, you would use OCR and identity verification services
    // For production, verification requires admin approval through admin panel
    // No automatic verification - admin must manually approve

    res.json({ 
      message: 'Identity verification submitted. You will be notified once verified.',
      status: 'pending'
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/auth/forgot-password
// @desc    Send password reset email
router.post('/forgot-password', [
  body('email').isEmail().normalizeEmail().withMessage('Please provide a valid email')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { email } = req.body;

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Generate reset token
    const resetToken = crypto.randomBytes(20).toString('hex');
    const resetPasswordExpires = Date.now() + 3600000; // 1 hour

    await User.findByIdAndUpdate(user._id, {
      resetPasswordToken: resetToken,
      resetPasswordExpires
    });

    // In a real implementation, you would send an email
    // For now, we'll just return the token
    res.json({ 
      message: 'Password reset email sent',
      resetToken // Remove this in production
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/auth/reset-password
// @desc    Reset password
router.post('/reset-password', [
  body('token').notEmpty().withMessage('Reset token is required'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { token, password } = req.body;

    const user = await User.findOne({
      resetPasswordToken: token,
      resetPasswordExpires: { $gt: Date.now() }
    });

    if (!user) {
      return res.status(400).json({ message: 'Invalid or expired reset token' });
    }

    // Update password and clear reset token
    user.password = password;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    res.json({ message: 'Password reset successful' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/auth/me
// @desc    Get current user
router.get('/me', auth, async (req, res) => {
  try {
    res.json({
      user: {
        id: req.user._id,
        firstName: req.user.firstName,
        lastName: req.user.lastName,
        email: req.user.email,
        role: req.user.role,
        isVerified: req.user.isVerified,
        verificationStatus: req.user.verificationStatus,
        profilePicture: req.user.profilePicture,
        reputation: req.user.reputation,
        skills: req.user.skills,
        experience: req.user.experience,
        bio: req.user.bio,
        location: req.user.location,
        portfolio: req.user.portfolio
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Helper function for face data comparison using Euclidean distance
async function compareFaceData(storedFaceData, newFaceData) {
  try {
    // Convert descriptors to Float32Arrays
    const storedDescriptor = new Float32Array(storedFaceData);
    const newDescriptor = new Float32Array(newFaceData);
    
    // Calculate Euclidean distance
    let sum = 0;
    for (let i = 0; i < storedDescriptor.length; i++) {
      const diff = storedDescriptor[i] - newDescriptor[i];
      sum += diff * diff;
    }
    const distance = Math.sqrt(sum);
    
    // Face recognition threshold (typically 0.6 for face-api.js)
    const threshold = 0.6;
    const match = distance < threshold;
    
    console.log('Face comparison - Distance:', distance, 'Match:', match, 'Threshold:', threshold);
    
    return match;
  } catch (error) {
    console.error('Face comparison error:', error);
    return false;
  }
}

module.exports = router;
