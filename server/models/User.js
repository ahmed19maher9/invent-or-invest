const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  firstName: {
    type: String,
    required: true,
    trim: true
  },
  lastName: {
    type: String,
    required: true,
    trim: true
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },
  password: {
    type: String,
    required: true,
    minlength: 6
  },
  role: {
    type: String,
    enum: [
      'Admin', 'Creator', 'Inventor', 'Investor', 'CTO', 'CFO', 'COO', 'CMO', 'CPO', 'CHRO', 'CISO',
      'Developer', 'Designer', 'Marketer',
      'Project Manager', 'Sales', 'Business Analyst', 'Data Scientist',
      'Product Manager', 'UX Designer', 'UI Designer', 'Full Stack Developer',
      'Backend Developer', 'Frontend Developer', 'Mobile Developer',
      'DevOps Engineer', 'QA Engineer', 'Technical Writer', 'Consultant',
      'Advisor', 'Mentor', 'Legal Counsel', 'Accountant', 'Financial Analyst'
    ],
    required: true
  },
  profilePicture: {
    type: String,
    default: ''
  },
  faceData: {
    type: [Number], // Face recognition descriptor array
    default: null
  },
  identityCard: {
    frontImage: String,
    backImage: String,
    cardNumber: String,
    expiryDate: Date,
    isVerified: {
      type: Boolean,
      default: false
    },
    verifiedAt: Date
  },
  isVerified: {
    type: Boolean,
    default: false
  },
  verificationStatus: {
    type: String,
    enum: ['pending', 'verified', 'rejected'],
    default: 'pending'
  },
  reputation: {
    score: {
      type: Number,
      default: 0,
      min: 0,
      max: 100
    },
    successfulProjects: {
      type: Number,
      default: 0
    },
    totalProjects: {
      type: Number,
      default: 0
    },
    reviews: [{
      projectId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Project'
      },
      rating: {
        type: Number,
        min: 1,
        max: 5
      },
      comment: String,
      reviewer: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      },
      createdAt: {
        type: Date,
        default: Date.now
      }
    }]
  },
  skills: [{
    type: String,
    trim: true
  }],
  experience: {
    years: {
      type: Number,
      default: 0
    },
    level: {
      type: String,
      enum: ['Junior', 'Mid-level', 'Senior', 'Expert', 'Executive'],
      default: 'Junior'
    }
  },
  bio: {
    type: String,
    maxlength: 500
  },
  location: {
    country: String,
    city: String
  },
  portfolio: {
    website: String,
    linkedin: String,
    github: String,
    other: String
  },
  isBanned: {
    type: Boolean,
    default: false
  },
  banReason: String,
  bannedAt: Date,
  commitmentLetters: [{
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project'
    },
    role: String,
    sharePercentage: Number,
    issuedAt: {
      type: Date,
      default: Date.now
    },
    status: {
      type: String,
      enum: ['active', 'fulfilled', 'breached'],
      default: 'active'
    }
  }],
  resetPasswordToken: String,
  resetPasswordExpires: Date,
  lastLogin: Date,
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

// Hash password before saving
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  
  try {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

// Compare password method
userSchema.methods.comparePassword = async function(candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

// Get user's full name
userSchema.virtual('fullName').get(function() {
  return `${this.firstName} ${this.lastName}`;
});

// Update reputation score based on successful projects
userSchema.methods.updateReputation = function() {
  if (this.totalProjects === 0) {
    this.reputation.score = 0;
  } else {
    const successRate = (this.reputation.successfulProjects / this.totalProjects) * 100;
    const avgRating = this.reputation.reviews.length > 0 
      ? this.reputation.reviews.reduce((sum, review) => sum + review.rating, 0) / this.reputation.reviews.length 
      : 0;
    
    this.reputation.score = Math.round((successRate * 0.6) + (avgRating * 20 * 0.4));
  }
};

module.exports = mongoose.model('User', userSchema);
