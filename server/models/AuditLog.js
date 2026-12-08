const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema({
  action: {
    type: String,
    required: true,
    enum: [
      'user_login', 'user_logout', 'user_created', 'user_updated', 'user_deleted',
      'user_banned', 'user_unbanned', 'user_verified', 'user_unverified',
      'project_created', 'project_updated', 'project_deleted', 'project_status_changed',
      'application_submitted', 'application_accepted', 'application_rejected', 'application_withdrawn',
      'investment_made', 'investment_updated', 'investment_withdrawn',
      'contract_created', 'contract_updated', 'contract_deleted', 'contract_signed', 'contract_breached',
      'commitment_letter_created', 'commitment_letter_updated', 'commitment_letter_signed', 'commitment_letter_breached',
      'admin_action', 'system_update', 'security_event'
    ]
  },
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  targetUser: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  targetProject: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Project'
  },
  targetContract: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'CommitmentLetter'
  },
  details: {
    type: String,
    required: true,
    maxlength: 1000
  },
  ipAddress: {
    type: String,
    required: true
  },
  userAgent: {
    type: String
  },
  timestamp: {
    type: Date,
    default: Date.now,
    index: true
  },
  severity: {
    type: String,
    enum: ['low', 'medium', 'high', 'critical'],
    default: 'low'
  },
  metadata: {
    type: mongoose.Schema.Types.Mixed
  }
}, {
  timestamps: true
});

// Indexes for better query performance
auditLogSchema.index({ action: 1, timestamp: -1 });
auditLogSchema.index({ user: 1, timestamp: -1 });
auditLogSchema.index({ timestamp: -1 });
auditLogSchema.index({ severity: 1, timestamp: -1 });

// Static method to create audit log entries
auditLogSchema.statics.createLog = function(data) {
  return this.create({
    action: data.action,
    user: data.user,
    targetUser: data.targetUser,
    targetProject: data.targetProject,
    targetContract: data.targetContract,
    details: data.details,
    ipAddress: data.ipAddress,
    userAgent: data.userAgent,
    severity: data.severity || 'low',
    metadata: data.metadata
  });
};

module.exports = mongoose.model('AuditLog', auditLogSchema);
