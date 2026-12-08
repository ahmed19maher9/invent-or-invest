const mongoose = require('mongoose');
const AuditLog = require('./models/AuditLog');
const User = require('./models/User');
require('dotenv').config();

const seedAuditLogs = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/invent-or-invest');
    console.log('Connected to MongoDB');

    // Get admin user
    const adminUser = await User.findOne({ email: 'admin@admin.com' });
    if (!adminUser) {
      console.log('Admin user not found');
      return;
    }

    // Clear existing audit logs
    await AuditLog.deleteMany({});
    console.log('Cleared existing audit logs');

    // Create sample audit log entries
    const auditLogs = [
      {
        action: 'user_login',
        user: adminUser._id,
        details: 'Admin logged into system',
        ipAddress: '127.0.0.1',
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        severity: 'low',
        metadata: { loginMethod: 'email' }
      },
      {
        action: 'admin_action',
        user: adminUser._id,
        details: 'Admin accessed dashboard',
        ipAddress: '127.0.0.1',
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        severity: 'low'
      },
      {
        action: 'user_created',
        user: adminUser._id,
        details: 'New user account created via admin panel',
        ipAddress: '127.0.0.1',
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        severity: 'medium'
      },
      {
        action: 'project_created',
        user: adminUser._id,
        details: 'Project "AI Startup" created via admin panel',
        ipAddress: '127.0.0.1',
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        severity: 'medium'
      },
      {
        action: 'user_banned',
        user: adminUser._id,
        details: 'User banned for policy violation',
        ipAddress: '127.0.0.1',
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        severity: 'high'
      },
      {
        action: 'security_event',
        user: adminUser._id,
        details: 'Failed login attempt detected',
        ipAddress: '192.168.1.100',
        userAgent: 'Mozilla/5.0 (compatible; bot/1.0)',
        severity: 'high',
        metadata: { failedAttempts: 3, reason: 'invalid_credentials' }
      }
    ];

    // Add timestamps with different times
    const now = new Date();
    const logsWithTimestamps = auditLogs.map((log, index) => ({
      ...log,
      timestamp: new Date(now.getTime() - index * 60 * 60 * 1000) // Each log 1 hour apart
    }));

    await AuditLog.insertMany(logsWithTimestamps);
    console.log(`Created ${logsWithTimestamps.length} audit log entries`);

    console.log('Audit logs seeded successfully');
  } catch (error) {
    console.error('Error seeding audit logs:', error);
  } finally {
    await mongoose.disconnect();
  }
};

seedAuditLogs();
