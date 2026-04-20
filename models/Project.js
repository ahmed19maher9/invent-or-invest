const mongoose = require('mongoose');

const projectSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100
  },
  description: {
    type: String,
    required: true,
    maxlength: 2000
  },
  shortDescription: {
    type: String,
    required: true,
    maxlength: 300
  },
  category: {
    type: String,
    enum: [
      'Technology', 'Healthcare', 'Finance', 'Education', 'Entertainment',
      'E-commerce', 'Social Impact', 'Real Estate', 'Manufacturing',
      'Agriculture', 'Transportation', 'Energy', 'Food & Beverage',
      'Fashion', 'Sports', 'Travel', 'Media', 'Gaming', 'AI/ML',
      'Blockchain', 'IoT', 'Biotechnology', 'CleanTech', 'Other'
    ],
    required: true
  },
  status: {
    type: String,
    enum: ['draft', 'open', 'in_progress', 'completed', 'cancelled', 'on_hold'],
    default: 'draft'
  },
  creator: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  requiredRoles: [{
    role: {
      type: String,
      required: true
    },
    sharePercentage: {
      type: Number,
      required: true,
      min: 0,
      max: 100
    },
    description: {
      type: String,
      maxlength: 500
    },
    requirements: [{
      type: String,
      maxlength: 200
    }],
    isFilled: {
      type: Boolean,
      default: false
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    appliedBy: [{
      user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      },
      appliedAt: {
        type: Date,
        default: Date.now
      },
      coverLetter: String,
      proposedShare: Number,
      status: {
        type: String,
        enum: ['pending', 'accepted', 'rejected'],
        default: 'pending'
      }
    }]
  }],
  totalSharesAllocated: {
    type: Number,
    default: 0,
    min: 0,
    max: 100
  },
  investment: {
    required: {
      type: Number,
      default: 0
    },
    raised: {
      type: Number,
      default: 0
    },
    currency: {
      type: String,
      default: 'USD'
    },
    investors: [{
      user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      },
      amount: Number,
      sharePercentage: Number,
      investedAt: {
        type: Date,
        default: Date.now
      }
    }]
  },
  timeline: {
    startDate: Date,
    endDate: Date,
    milestones: [{
      title: String,
      description: String,
      dueDate: Date,
      completed: {
        type: Boolean,
        default: false
      },
      completedAt: Date
    }]
  },
  tags: [{
    type: String,
    trim: true
  }],
  images: [{
    type: String
  }],
  documents: [{
    name: String,
    url: String,
    type: {
      type: String,
      enum: ['business_plan', 'technical_spec', 'financials', 'legal', 'other']
    },
    uploadedAt: {
      type: Date,
      default: Date.now
    }
  }],
  visibility: {
    type: String,
    enum: ['public', 'private', 'invite_only'],
    default: 'public'
  },
  featured: {
    type: Boolean,
    default: false
  },
  priority: {
    type: String,
    enum: ['low', 'medium', 'high', 'urgent'],
    default: 'medium'
  },
  location: {
    type: String,
    trim: true
  },
  remote: {
    type: Boolean,
    default: true
  },
  team: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    role: String,
    sharePercentage: Number,
    joinedAt: {
      type: Date,
      default: Date.now
    }
  }],
  updates: [{
    title: String,
    content: String,
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    createdAt: {
      type: Date,
      default: Date.now
    },
    type: {
      type: String,
      enum: ['milestone', 'funding', 'team', 'general'],
      default: 'general'
    }
  }],
  metrics: {
    views: {
      type: Number,
      default: 0
    },
    applications: {
      type: Number,
      default: 0
    },
    shares: {
      type: Number,
      default: 0
    }
  },
  ratings: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    rating: {
      type: Number,
      min: 1,
      max: 5,
      required: true
    },
    review: {
      type: String,
      maxlength: 500
    },
    createdAt: {
      type: Date,
      default: Date.now
    }
  }],
  averageRating: {
    type: Number,
    min: 0,
    max: 5,
    default: 0
  },
  totalRatings: {
    type: Number,
    default: 0
  },
  commitmentLetters: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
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
    },
    documentUrl: String
  }],
  revenueSharing: {
    model: {
      type: String,
      enum: ['equity', 'profit_sharing', 'royalty', 'hybrid'],
      default: 'equity'
    },
    details: String
  },
  legal: {
    terms: String,
    ndaRequired: {
      type: Boolean,
      default: false
    },
    jurisdiction: String
  }
}, {
  timestamps: true
});

// Index for search functionality
projectSchema.index({ title: 'text', description: 'text', tags: 'text' });
projectSchema.index({ category: 1, status: 1 });
projectSchema.index({ creator: 1 });
projectSchema.index({ 'requiredRoles.role': 1 });

// Method to calculate average rating
projectSchema.methods.calculateAverageRating = function() {
  if (this.ratings.length === 0) return 0;
  
  const totalRating = this.ratings.reduce((sum, rating) => sum + rating.rating, 0);
  return totalRating / this.ratings.length;
};

// Method to add/update rating
projectSchema.methods.addRating = function(userId, rating, review) {
  // Check if user has already rated
  const existingRating = this.ratings.find(r => r.user.toString() === userId.toString());
  
  if (existingRating) {
    // Update existing rating
    existingRating.rating = rating;
    existingRating.review = review;
    existingRating.createdAt = new Date();
  } else {
    // Add new rating
    this.ratings.push({
      user: userId,
      rating: rating,
      review: review
    });
  }
  
  // Update average rating and total count
  this.averageRating = this.calculateAverageRating();
  this.totalRatings = this.ratings.length;
  
  return this.save();
};

// Virtual for checking if all roles are filled
projectSchema.virtual('allRolesFilled').get(function() {
  return this.requiredRoles.every(role => role.isFilled);
});

// Virtual for total team size
projectSchema.virtual('teamSize').get(function() {
  return this.team.length;
});

// Method to calculate total shares allocated
projectSchema.methods.calculateTotalShares = function() {
  const roleShares = this.requiredRoles.reduce((total, role) => total + role.sharePercentage, 0);
  const investorShares = this.investment.investors.reduce((total, investor) => total + investor.sharePercentage, 0);
  return roleShares + investorShares;
};

// Method to check if project can accept more applications
projectSchema.methods.canAcceptApplications = function() {
  return this.status === 'open' && !this.allRolesFilled;
};

// Pre-save middleware to validate shares don't exceed 100%
projectSchema.pre('save', function(next) {
  const totalShares = this.calculateTotalShares();
  if (totalShares > 100) {
    const error = new Error('Total shares cannot exceed 100%');
    return next(error);
  }
  next();
});

module.exports = mongoose.model('Project', projectSchema);
