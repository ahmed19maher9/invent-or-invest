const mongoose = require('mongoose');

const commitmentLetterSchema = new mongoose.Schema({
  project: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Project',
    required: true
  },
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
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
  terms: {
    type: String,
    required: true
  },
  conditions: [{
    type: String,
    required: true
  }],
  responsibilities: [{
    type: String,
    required: true
  }],
  deliverables: [{
    title: String,
    description: String,
    dueDate: Date,
    completed: {
      type: Boolean,
      default: false
    },
    completedAt: Date
  }],
  status: {
    type: String,
    enum: ['draft', 'active', 'fulfilled', 'breached', 'terminated'],
    default: 'draft'
  },
  issuedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  issuedAt: {
    type: Date,
    default: Date.now
  },
  acceptedAt: Date,
  fulfilledAt: Date,
  breachedAt: Date,
  terminationReason: String,
  documentUrl: String,
  signature: {
    userSignature: String,
    issuerSignature: String,
    signedAt: Date
  },
  breachDetails: {
    reason: String,
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    reportedAt: Date,
    evidence: [String],
    resolution: String,
    resolvedAt: Date
  },
  amendments: [{
    description: String,
    amendedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    amendedAt: Date,
    oldTerms: String,
    newTerms: String
  }],
  notifications: [{
    type: {
      type: String,
      enum: ['reminder', 'warning', 'breach', 'fulfillment', 'termination']
    },
    message: String,
    sentAt: {
      type: Date,
      default: Date.now
    },
    read: {
      type: Boolean,
      default: false
    }
  }],
  performanceMetrics: {
    tasksCompleted: {
      type: Number,
      default: 0
    },
    tasksTotal: {
      type: Number,
      default: 0
    },
    qualityScore: {
      type: Number,
      min: 0,
      max: 100,
      default: 0
    },
    timelinessScore: {
      type: Number,
      min: 0,
      max: 100,
      default: 0
    }
  },
  legal: {
    jurisdiction: String,
    governingLaw: String,
    disputeResolution: String,
    confidentialityClause: String,
    ipOwnership: String
  }
}, {
  timestamps: true
});

// Index for efficient queries
commitmentLetterSchema.index({ project: 1, user: 1 });
commitmentLetterSchema.index({ status: 1 });
commitmentLetterSchema.index({ user: 1 });

// Virtual for completion percentage
commitmentLetterSchema.virtual('completionPercentage').get(function() {
  if (this.deliverables.length === 0) return 0;
  const completed = this.deliverables.filter(d => d.completed).length;
  return Math.round((completed / this.deliverables.length) * 100);
});

// Virtual for days until next deliverable
commitmentLetterSchema.virtual('daysUntilNextDeliverable').get(function() {
  const pendingDeliverables = this.deliverables
    .filter(d => !d.completed && d.dueDate)
    .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));
  
  if (pendingDeliverables.length === 0) return null;
  
  const nextDue = new Date(pendingDeliverables[0].dueDate);
  const today = new Date();
  const diffTime = nextDue - today;
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
});

// Method to check if commitment is breached
commitmentLetterSchema.methods.checkBreach = function() {
  const today = new Date();
  const overdueDeliverables = this.deliverables.filter(d => 
    !d.completed && new Date(d.dueDate) < today
  );
  
  return overdueDeliverables.length > 0;
};

// Method to generate commitment letter PDF content
commitmentLetterSchema.methods.generateLetterContent = function() {
  return `
    COMMITMENT LETTER
    
    Project: ${this.project}
    Date Issued: ${this.issuedAt.toLocaleDateString()}
    
    Parties:
    - Issuer: ${this.issuedBy}
    - Committer: ${this.user}
    - Role: ${this.role}
    - Share Percentage: ${this.sharePercentage}%
    
    Terms and Conditions:
    ${this.terms}
    
    Responsibilities:
    ${this.responsibilities.join('\n')}
    
    Conditions:
    ${this.conditions.join('\n')}
    
    Deliverables:
    ${this.deliverables.map(d => `- ${d.title}: ${d.description} (Due: ${d.dueDate})`).join('\n')}
    
    This commitment letter is legally binding and failure to fulfill the obligations
    may result in permanent banning from the platform and legal consequences.
  `;
};

module.exports = mongoose.model('CommitmentLetter', commitmentLetterSchema);
