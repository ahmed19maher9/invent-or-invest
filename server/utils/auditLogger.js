const AuditLog = require('../models/AuditLog');

/**
 * Comprehensive audit logging utility for all system actions
 */
class AuditLogger {
  /**
   * Create an audit log entry
   * @param {Object} options - Audit log options
   * @param {string} options.action - Action type
   * @param {ObjectId} options.user - User ID performing the action
   * @param {string} options.details - Description of the action
   * @param {Object} [options.metadata] - Additional metadata
   * @param {string} [options.severity='low'] - Severity level
   * @param {ObjectId} [options.targetUser] - Target user ID if applicable
   * @param {ObjectId} [options.targetProject] - Target project ID if applicable
   * @param {ObjectId} [options.targetContract] - Target contract ID if applicable
   * @param {Object} req - Express request object for IP and user agent
   */
  static async log(options, req) {
    try {
      const auditData = {
        action: options.action,
        user: options.user,
        details: options.details,
        ipAddress: req?.ip || req?.connection?.remoteAddress || '127.0.0.1',
        userAgent: req?.get('User-Agent') || 'Unknown',
        severity: options.severity || 'low',
        metadata: options.metadata || {}
      };

      // Add optional target references
      if (options.targetUser) auditData.targetUser = options.targetUser;
      if (options.targetProject) auditData.targetProject = options.targetProject;
      if (options.targetContract) auditData.targetContract = options.targetContract;

      await AuditLog.createLog(auditData);
    } catch (error) {
      console.error('Failed to create audit log:', error);
    }
  }

  /**
   * Log user registration
   */
  static async userRegistration(user, req) {
    await this.log({
      action: 'user_created',
      user: user._id,
      details: `${user.firstName} ${user.lastName} registered new account`,
      severity: 'medium',
      metadata: {
        email: user.email,
        role: user.role,
        registrationMethod: 'email_signup'
      }
    }, req);
  }

  /**
   * Log user profile update
   */
  static async userProfileUpdate(user, changes, req) {
    await this.log({
      action: 'user_updated',
      user: user._id,
      details: `${user.firstName} ${user.lastName} updated profile`,
      severity: 'low',
      metadata: {
        email: user.email,
        fieldsChanged: Object.keys(changes),
        changes: changes
      }
    }, req);
  }

  /**
   * Log project creation
   */
  static async projectCreated(project, creator, req) {
    await this.log({
      action: 'project_created',
      user: creator._id,
      targetProject: project._id,
      details: `${creator.firstName} ${creator.lastName} created project "${project.title}"`,
      severity: 'medium',
      metadata: {
        projectId: project._id,
        projectTitle: project.title,
        category: project.category,
        requiredInvestment: project.investment?.required || 0
      }
    }, req);
  }

  /**
   * Log project update
   */
  static async projectUpdated(project, updater, changes, req) {
    await this.log({
      action: 'project_updated',
      user: updater._id,
      targetProject: project._id,
      details: `${updater.firstName} ${updater.lastName} updated project "${project.title}"`,
      severity: 'low',
      metadata: {
        projectId: project._id,
        projectTitle: project.title,
        fieldsChanged: Object.keys(changes),
        changes: changes
      }
    }, req);
  }

  /**
   * Log project application
   */
  static async projectApplication(project, applicant, role, req) {
    await this.log({
      action: 'application_submitted',
      user: applicant._id,
      targetProject: project._id,
      details: `${applicant.firstName} ${applicant.lastName} applied for ${role} at "${project.title}"`,
      severity: 'medium',
      metadata: {
        projectId: project._id,
        projectTitle: project.title,
        appliedRole: role,
        applicantEmail: applicant.email
      }
    }, req);
  }

  /**
   * Log investment made
   */
  static async investmentMade(project, investor, amount, req) {
    await this.log({
      action: 'investment_made',
      user: investor._id,
      targetProject: project._id,
      details: `${investor.firstName} ${investor.lastName} invested $${amount} in "${project.title}"`,
      severity: 'high',
      metadata: {
        projectId: project._id,
        projectTitle: project.title,
        investmentAmount: amount,
        investorEmail: investor.email
      }
    }, req);
  }

  /**
   * Log commitment letter created
   */
  static async commitmentLetterCreated(letter, signer, req) {
    await this.log({
      action: 'commitment_letter_created',
      user: signer._id,
      targetContract: letter._id,
      details: `${signer.firstName} ${signer.lastName} created commitment letter for "${letter.title}"`,
      severity: 'medium',
      metadata: {
        letterId: letter._id,
        letterTitle: letter.title,
        role: letter.role,
        sharePercentage: letter.sharePercentage
      }
    }, req);
  }

  /**
   * Log commitment letter signed
   */
  static async commitmentLetterSigned(letter, signer, req) {
    await this.log({
      action: 'commitment_letter_signed',
      user: signer._id,
      targetContract: letter._id,
      details: `${signer.firstName} ${signer.lastName} signed commitment letter for "${letter.title}"`,
      severity: 'high',
      metadata: {
        letterId: letter._id,
        letterTitle: letter.title,
        role: letter.role,
        sharePercentage: letter.sharePercentage
      }
    }, req);
  }

  /**
   * Log contract breach
   */
  static async contractBreach(letter, reporter, reason, req) {
    await this.log({
      action: 'contract_breached',
      user: reporter._id,
      targetContract: letter._id,
      targetUser: letter.signer,
      details: `Contract breach reported for "${letter.title}" - ${reason}`,
      severity: 'critical',
      metadata: {
        letterId: letter._id,
        letterTitle: letter.title,
        breachReason: reason,
        reporterEmail: reporter.email,
        signerEmail: letter.signer?.email
      }
    }, req);
  }

  /**
   * Log admin user management actions
   */
  static async adminUserAction(admin, targetUser, action, reason, req) {
    await this.log({
      action: action,
      user: admin._id,
      targetUser: targetUser._id,
      details: `Admin ${admin.firstName} ${admin.lastName} ${action} user ${targetUser.firstName} ${targetUser.lastName}${reason ? ': ' + reason : ''}`,
      severity: action.includes('banned') ? 'high' : 'medium',
      metadata: {
        adminEmail: admin.email,
        targetUserEmail: targetUser.email,
        targetUserRole: targetUser.role,
        reason: reason
      }
    }, req);
  }

  /**
   * Log admin project creation
   */
  static async adminProjectCreated(admin, project, creator, req) {
    await this.log({
      action: 'project_created',
      user: admin._id,
      targetUser: creator._id,
      targetProject: project._id,
      details: `Admin ${admin.firstName} ${admin.lastName} created project "${project.title}" for ${creator.firstName} ${creator.lastName}`,
      severity: 'medium',
      metadata: {
        adminEmail: admin.email,
        creatorEmail: creator.email,
        projectId: project._id,
        projectTitle: project.title,
        category: project.category
      }
    }, req);
  }

  /**
   * Log system settings update
   */
  static async systemSettingsUpdated(admin, changes, req) {
    await this.log({
      action: 'admin_action',
      user: admin._id,
      details: `Admin ${admin.firstName} ${admin.lastName} updated system settings`,
      severity: 'high',
      metadata: {
        adminEmail: admin.email,
        settingsChanged: Object.keys(changes),
        changes: changes
      }
    }, req);
  }
}

module.exports = AuditLogger;
