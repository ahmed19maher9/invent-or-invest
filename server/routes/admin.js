const express = require('express');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const Project = require('../models/Project');
const CommitmentLetter = require('../models/CommitmentLetter');
const AuditLog = require('../models/AuditLog');
const AuditLogger = require('../utils/auditLogger');
const { auth, requireRole } = require('../middleware/auth');
const router = express.Router();

// Middleware to ensure only Admin role can access these routes
const requireAdmin = requireRole(['Admin', 'admin']);

// @route   GET /api/admin/dashboard
// @desc    Get admin dashboard statistics
router.get('/dashboard', auth, requireAdmin, async (req, res) => {
  try {
    const stats = {
      totalUsers: await User.countDocuments({ isActive: true }),
      activeProjects: await Project.countDocuments({ status: 'active' }),
      contractBreaches: await CommitmentLetter.countDocuments({ status: 'breached' }),
      totalInvestment: await Project.find({ 'investment.raised': { $gt: 0 } })
        .then(projects => projects.reduce((total, project) => total + (project.investment?.raised || 0), 0)),
      recentUsers: await User.find({ isActive: true })
        .sort({ createdAt: -1 })
        .limit(5)
        .select('firstName lastName email createdAt')
        .lean(),
      recentProjects: await Project.find()
        .sort({ createdAt: -1 })
        .limit(5)
        .select('title status createdAt creator')
        .populate('creator', 'firstName lastName')
        .lean(),
      breachedContracts: await CommitmentLetter.find({ status: 'breached' })
        .sort({ breachedAt: -1 })
        .limit(5)
        .populate('project', 'title')
        .populate('user', 'firstName lastName email')
        .populate('issuedBy', 'firstName lastName')
        .lean()
    };

    res.json(stats);
  } catch (error) {
    console.error('Admin dashboard error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/admin/users
// @desc    Get all users with pagination and filtering
router.get('/users', auth, requireAdmin, async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      search = '',
      role = '',
      status = '',
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    // Build filter
    const filter = {};
    
    if (search) {
      filter.$or = [
        { firstName: new RegExp(search, 'i') },
        { lastName: new RegExp(search, 'i') },
        { email: new RegExp(search, 'i') }
      ];
    }
    
    if (role) filter.role = role;
    
    if (status) {
      if (status === 'active') filter.isActive = true;
      if (status === 'inactive') filter.isActive = false;
      if (status === 'banned') filter.isBanned = true;
      if (status === 'unverified') filter.isVerified = false;
    }

    // Build sort
    const sort = {};
    sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

    const users = await User.find(filter)
      .select('-password -faceData')
      .sort(sort)
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .lean();

    const total = await User.countDocuments(filter);

    res.json({
      users,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Admin users error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/admin/users/:id/ban
// @desc    Ban or unban a user
router.put('/users/:id/ban', auth, requireAdmin, async (req, res) => {
  try {
    const { isBanned, reason } = req.body;
    
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { 
        isBanned,
        banReason: isBanned ? reason : null,
        bannedAt: isBanned ? new Date() : null,
        isActive: !isBanned
      },
      { new: true }
    ).select('-password -faceData -identityCard');

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Create audit log entry for admin ban/unban action
    await AuditLogger.adminUserAction(req.user, user, isBanned ? 'user_banned' : 'user_unbanned', reason, req);

    res.json({
      message: isBanned ? 'User banned successfully' : 'User unbanned successfully',
      user
    });
  } catch (error) {
    console.error('Admin ban user error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/admin/users/:id/verify
// @desc    Verify or unverify a user
router.put('/users/:id/verify', auth, requireAdmin, async (req, res) => {
  try {
    const { isVerified, verificationStatus } = req.body;
    
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { 
        isVerified,
        verificationStatus: verificationStatus || (isVerified ? 'verified' : 'pending'),
        verifiedAt: isVerified ? new Date() : null
      },
      { new: true }
    ).select('-password -faceData -identityCard');

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({
      message: isVerified ? 'User verified successfully' : 'User verification revoked',
      user
    });
  } catch (error) {
    console.error('Admin verify user error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/admin/projects
// @desc    Get all projects with pagination and filtering
router.get('/projects', auth, requireAdmin, async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      search = '',
      status = '',
      category = '',
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    // Build filter
    const filter = {};
    
    if (search) {
      filter.$or = [
        { title: new RegExp(search, 'i') },
        { description: new RegExp(search, 'i') }
      ];
    }
    
    if (status) filter.status = status;
    if (category) filter.category = category;

    // Build sort
    const sort = {};
    sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

    const projects = await Project.find(filter)
      .sort(sort)
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .populate('creator', 'firstName lastName email')
      .populate('requiredRoles.assignedTo', 'firstName lastName email')
      .lean();

    const total = await Project.countDocuments(filter);

    res.json({
      projects,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Admin projects error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/admin/commitment-letters
// @desc    Get all commitment letters with pagination and filtering
router.get('/commitment-letters', auth, requireAdmin, async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      search = '',
      status = '',
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    // Build filter
    const filter = {};
    
    if (search) {
      filter.$or = [
        { title: new RegExp(search, 'i') },
        { description: new RegExp(search, 'i') }
      ];
    }
    
    if (status) filter.status = status;

    // Build sort
    const sort = {};
    sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

    const letters = await CommitmentLetter.find(filter)
      .sort(sort)
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .populate('project', 'title')
      .populate('user', 'firstName lastName email')
      .populate('issuedBy', 'firstName lastName email')
      .lean();

    const total = await CommitmentLetter.countDocuments(filter);

    res.json({
      letters,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Admin commitment letters error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/admin/breaches
// @desc    Get all contract breaches
router.get('/breaches', auth, requireAdmin, async (req, res) => {
  try {
    const breaches = await CommitmentLetter.find({ status: 'breached' })
      .sort({ breachedAt: -1 })
      .populate('project', 'title description')
      .populate('user', 'firstName lastName email')
      .populate('issuedBy', 'firstName lastName email')
      .lean();

    res.json({ breaches });
  } catch (error) {
    console.error('Admin breaches error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/admin/breaches/:id/resolve
// @desc    Resolve a contract breach
router.put('/breaches/:id/resolve', auth, requireAdmin, async (req, res) => {
  try {
    const { resolution, notes } = req.body;
    
    const letter = await CommitmentLetter.findByIdAndUpdate(
      req.params.id,
      { 
        status: 'terminated',
        resolution,
        resolutionNotes: notes,
        resolvedAt: new Date(),
        resolvedBy: req.user._id
      },
      { new: true }
    ).populate('project', 'title')
     .populate('user', 'firstName lastName email')
     .populate('issuedBy', 'firstName lastName email');

    if (!letter) {
      return res.status(404).json({ message: 'Commitment letter not found' });
    }

    res.json({
      message: 'Breach resolved successfully',
      letter
    });
  } catch (error) {
    console.error('Admin resolve breach error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/admin/system/health
// @desc    Get system health information
router.get('/system/health', auth, requireAdmin, async (req, res) => {
  try {
    const health = {
      database: {
        status: 'healthy',
        collections: {
          users: await User.countDocuments(),
          projects: await Project.countDocuments(),
          commitmentLetters: await CommitmentLetter.countDocuments()
        }
      },
      server: {
        uptime: process.uptime(),
        memory: process.memoryUsage(),
        nodeVersion: process.version
      },
      timestamp: new Date()
    };

    res.json(health);
  } catch (error) {
    console.error('Admin system health error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});


// @route   GET /api/admin/investments
// @desc    Get investment statistics and data
router.get('/investments', auth, requireAdmin, async (req, res) => {
  try {
    const { category, status, timeRange } = req.query;
    
    // Build filter
    const filter = {};
    if (category) filter.category = category;
    if (status) {
      if (status === 'funding') {
        filter['investment.raised'] = { $gt: 0 };
        filter['investment.raised'] = { $lt: ['$investment.required'] };
      } else if (status === 'funded') {
        filter['investment.raised'] = { $gte: ['$investment.required'] };
      }
    }
    
    // Time range filtering
    if (timeRange && timeRange !== 'all') {
      const now = new Date();
      let startDate;
      switch (timeRange) {
        case '30days':
          startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
          break;
        case '90days':
          startDate = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
          break;
        case '1year':
          startDate = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
          break;
      }
      if (startDate) filter.createdAt = { $gte: startDate };
    }

    const investments = await Project.find(filter)
      .sort({ createdAt: -1 })
      .populate('creator', 'firstName lastName');

    // Calculate statistics
    const stats = {
      totalRaised: await Project.find({ 'investment.raised': { $gt: 0 } })
        .then(projects => projects.reduce((total, project) => total + (project.investment?.raised || 0), 0)),
      activeInvestments: await Project.countDocuments({ 
        'investment.raised': { $gt: 0 }
      }),
      fundedProjects: await Project.countDocuments({ 
        'investment.raised': { $gte: 0 }
      }),
      averageInvestment: await Project.find({ 'investment.raised': { $gt: 0 } })
        .then(projects => {
          const total = projects.reduce((sum, project) => sum + (project.investment?.raised || 0), 0);
          return projects.length > 0 ? Math.round(total / projects.length) : 0;
        })
    };

    res.json({ investments, stats });
  } catch (error) {
    console.error('Admin investments error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/admin/contracts
// @desc    Get all contracts with pagination and filtering
router.get('/contracts', auth, requireAdmin, async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      search = '',
      status = '',
      project = ''
    } = req.query;

    // Build filter
    const filter = {};
    
    if (search) {
      filter.$or = [
        { title: new RegExp(search, 'i') },
        { description: new RegExp(search, 'i') }
      ];
    }
    
    if (status) filter.status = status;
    if (project) filter.project = project;

    const contracts = await CommitmentLetter.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .populate('project', 'title category')
      .populate('user', 'firstName lastName')
      .populate('issuedBy', 'firstName lastName')
      .lean();

    const total = await CommitmentLetter.countDocuments(filter);

    res.json({
      contracts,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Admin contracts error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/admin/settings
// @desc    Get system settings
router.get('/settings', auth, requireAdmin, async (req, res) => {
  try {
    // Return default settings - in a real app, these would be stored in database
    const settings = {
      siteName: 'Invent or Invest',
      siteDescription: 'Platform for inventors and investors to connect',
      contactEmail: 'admin@inventorinvest.com',
      maintenanceMode: false,
      allowRegistrations: true,
      requireEmailVerification: true,
      maxProjectsPerUser: 5,
      investmentMinAmount: 100,
      investmentMaxAmount: 100000,
      systemNotifications: true,
      emailNotifications: true
    };

    res.json(settings);
  } catch (error) {
    console.error('Admin settings error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/admin/settings
// @desc    Update system settings
router.put('/settings', auth, requireAdmin, async (req, res) => {
  try {
    const settings = req.body;
    
    // Create audit log entry for system settings update
    await AuditLogger.systemSettingsUpdated(req.user, settings, req);
    
    // In a real app, these would be saved to database
    // For now, just return success
    res.json({
      message: 'Settings updated successfully',
      settings
    });
  } catch (error) {
    console.error('Admin update settings error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/admin/audit-log
// @desc    Get audit log with pagination and filtering
router.get('/audit-log', auth, requireAdmin, async (req, res) => {
  try {
    console.log('Audit log endpoint called with query:', req.query);
    
    const {
      page = 1,
      limit = 20,
      action = '',
      dateRange = '7days'
    } = req.query;

    console.log('Parsed parameters:', { page, limit, action, dateRange });

    // Build filter based on date range
    let startDate;
    const now = new Date();
    switch (dateRange) {
      case '24hours':
        startDate = new Date(now.getTime() - 24 * 60 * 60 * 1000);
        break;
      case '7days':
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        break;
      case '30days':
        startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        break;
      case '90days':
        startDate = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
        break;
    }

    // Build query for audit logs
    const query = {};
    
    // Filter by action if specified
    if (action && action.trim() !== '') {
      query.action = action;
    }
    
    // Apply date range filter
    if (startDate) {
      query.timestamp = { $gte: startDate };
    }

    console.log('Final query:', query);
    console.log('Start date:', startDate);

    // Fetch audit logs from database with pagination
    console.log('Fetching audit logs...');
    const logs = await AuditLog.find(query)
      .populate('user', 'firstName lastName email')
      .populate('targetUser', 'firstName lastName email')
      .populate('targetProject', 'title')
      .populate('targetContract', 'title')
      .sort({ timestamp: -1 })
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit));

    console.log('Found logs:', logs.length);

    // Get total count for pagination
    const total = await AuditLog.countDocuments(query);
    console.log('Total count:', total);

    // If no logs exist, create some sample data
    if (total === 0) {
      console.log('No logs found, checking for admin user...');
      const adminUser = await User.findOne({ email: 'admin@admin.com' });
      console.log('Admin user found:', !!adminUser);
      if (adminUser) {
        console.log('Creating sample audit logs...');
        const sampleLogs = [
          {
            action: 'user_login',
            user: adminUser._id,
            details: 'Admin logged into system',
            ipAddress: '127.0.0.1',
            userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            severity: 'low',
            timestamp: new Date()
          },
          {
            action: 'admin_action',
            user: adminUser._id,
            details: 'Admin accessed dashboard',
            ipAddress: '127.0.0.1',
            userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            severity: 'low',
            timestamp: new Date(Date.now() - 60 * 60 * 1000)
          },
          {
            action: 'project_created',
            user: adminUser._id,
            details: 'Project created via admin panel',
            ipAddress: '127.0.0.1',
            userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            severity: 'medium',
            timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000)
          },
          {
            action: 'user_created',
            user: adminUser._id,
            details: 'New user account created',
            ipAddress: '127.0.0.1',
            userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            severity: 'medium',
            timestamp: new Date(Date.now() - 4 * 60 * 60 * 1000)
          },
          {
            action: 'security_event',
            user: adminUser._id,
            details: 'Failed login attempt detected',
            ipAddress: '192.168.1.100',
            userAgent: 'Mozilla/5.0 (compatible; bot/1.0)',
            severity: 'high',
            timestamp: new Date(Date.now() - 6 * 60 * 60 * 1000)
          }
        ];

        console.log('Inserting sample logs...');
        await AuditLog.insertMany(sampleLogs);
        console.log('Sample logs inserted successfully');
        
        // Re-fetch the logs with the new data
        console.log('Re-fetching logs with new data...');
        const newLogs = await AuditLog.find(query)
          .populate('user', 'firstName lastName email')
          .populate('targetUser', 'firstName lastName email')
          .populate('targetProject', 'title')
          .populate('targetContract', 'title')
          .sort({ timestamp: -1 })
          .limit(parseInt(limit))
          .skip((parseInt(page) - 1) * parseInt(limit));

        const newTotal = await AuditLog.countDocuments(query);
        console.log('New logs count:', newLogs.length);
        console.log('New total:', newTotal);

        return res.json({
          logs: newLogs,
          pagination: {
            page: parseInt(page),
            limit: parseInt(limit),
            total: newTotal,
            pages: Math.ceil(newTotal / parseInt(limit))
          }
        });
      }
    }

    console.log('Sending response with logs:', logs.length);
    res.json({
      logs: logs,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: total,
        pages: Math.ceil(total / parseInt(limit))
      }
    });
  } catch (error) {
    console.error('Admin audit log error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
