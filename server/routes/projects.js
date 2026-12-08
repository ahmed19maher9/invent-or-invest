const express = require('express');
const { body, validationResult } = require('express-validator');
const Project = require('../models/Project');
const User = require('../models/User');
const CommitmentLetter = require('../models/CommitmentLetter');
const AuditLogger = require('../utils/auditLogger');
const { auth, requireRole } = require('../middleware/auth');
const router = express.Router();

// @route   GET /api/projects
// @desc    Get all projects with filtering and pagination
router.get('/', async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      category,
      status = 'open',
      search,
      sortBy = 'createdAt',
      sortOrder = 'desc',
      remote,
      location,
      hasInvestment
    } = req.query;

    // Build filter object
    const filter = { status: status && status.trim() !== '' ? status : 'open' };
    
    if (category && category.trim() !== '') filter.category = category;
    if (remote && remote.trim() !== '') filter.remote = remote === 'true';
    if (location && location.trim() !== '') filter.location = new RegExp(location, 'i');
    
    // Investment filter
    if (hasInvestment && hasInvestment.trim() !== '') {
      console.log('Investment filter:', hasInvestment);
      if (hasInvestment === 'true') {
        // Projects that require investment (required > 0)
        filter['investment.required'] = { $gt: 0 };
      } else if (hasInvestment === 'false') {
        // Projects that don't require investment (required = 0 or investment doesn't exist)
        filter['investment.required'] = { $lte: 0 };
      } else if (hasInvestment === 'hasCurrentInvestment') {
        // Projects that have current investment but don't require more (required = 0, raised > 0)
        filter['investment.required'] = { $lte: 0 };
        filter['investment.raised'] = { $gt: 0 };
      }
      console.log('Applied investment filter:', filter);
    }
    
    // Search functionality
    if (search && search.trim() !== '') {
      filter.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } }
      ];
    }

    // Build sort object
    const sort = {};
    sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

    // Execute query with pagination
    const projects = await Project.find(filter)
      .populate('creator', 'firstName lastName profilePicture reputation')
      .populate('requiredRoles.assignedTo', 'firstName lastName profilePicture')
      .populate('ratings.user', 'firstName lastName profilePicture')
      .sort(sort)
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .exec();

    // Get total count for pagination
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
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/projects/:id
// @desc    Get project by ID
router.get('/:id', async (req, res) => {
  try {
    const project = await Project.findById(req.params.id)
      .populate('creator', 'firstName lastName profilePicture reputation bio')
      .populate('requiredRoles.assignedTo', 'firstName lastName profilePicture')
      .populate('requiredRoles.appliedBy.user', 'firstName lastName profilePicture')
      .populate('team.user', 'firstName lastName profilePicture')
      .populate('updates.author', 'firstName lastName profilePicture')
      .populate('investment.investors.user', 'firstName lastName profilePicture')
      .populate('ratings.user', 'firstName lastName profilePicture');

    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    // Increment view count
    project.metrics.views += 1;
    await project.save();

    res.json(project);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/projects
// @desc    Create a new project (Creator only and verified)
router.post('/', auth, [
  body('title').trim().isLength({ min: 3, max: 100 }).withMessage('Title must be 3-100 characters'),
  body('description').trim().isLength({ min: 10, max: 2000 }).withMessage('Description must be 10-2000 characters'),
  body('shortDescription').trim().isLength({ min: 10, max: 300 }).withMessage('Short description must be 10-300 characters'),
  body('category').isIn([
    'Technology', 'Healthcare', 'Finance', 'Education', 'Entertainment',
    'E-commerce', 'Social Impact', 'Real Estate', 'Manufacturing',
    'Agriculture', 'Transportation', 'Energy', 'Food & Beverage',
    'Fashion', 'Sports', 'Travel', 'Media', 'Gaming', 'AI/ML',
    'Blockchain', 'IoT', 'Biotechnology', 'CleanTech', 'Other'
  ]).withMessage('Invalid category'),
  body('requiredRoles').isArray({ min: 1 }).withMessage('At least one role is required')
], async (req, res) => {
  try {
    if (req.user.role !== 'Creator') {
      return res.status(403).json({ message: 'To create projects, please change your account type to Creator or you can browse the existing projects and apply to join them' });
    }
    
    if (!req.user.isVerified || req.user.verificationStatus !== 'verified') {
      return res.status(403).json({ message: 'Account must be fully verified to perform this action' });
    }
    
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        message: errors.array()[0].msg,
        errors: errors.array() 
      });
    }

    const {
      title,
      description,
      shortDescription,
      category,
      requiredRoles,
      investment,
      timeline,
      tags,
      images,
      documents,
      visibility,
      location,
      remote,
      revenueSharing,
      legal
    } = req.body;

    // Calculate total shares
    const totalRoleShares = requiredRoles.reduce((total, role) => total + role.sharePercentage, 0);
    const totalInvestorShares = investment?.investors?.reduce((total, investor) => total + investor.sharePercentage, 0) || 0;
    const totalShares = totalRoleShares + totalInvestorShares;

    if (totalShares > 100) {
      return res.status(400).json({ message: 'Total shares cannot exceed 100%' });
    }

    // Create project
    const project = new Project({
      title,
      description,
      shortDescription,
      category,
      creator: req.user._id,
      requiredRoles,
      totalSharesAllocated: totalShares,
      investment: investment || { required: 0, raised: 0, investors: [] },
      timeline,
      tags,
      images,
      documents,
      visibility,
      location,
      remote: remote !== undefined ? remote : true,
      revenueSharing,
      legal,
      status: 'open'
    });

    await project.save();

    // Add creator to team
    project.team.push({
      user: req.user._id,
      role: 'Creator',
      sharePercentage: 100 - totalShares
    });

    await project.save();

    // Update user's total projects count
    await User.findByIdAndUpdate(req.user._id, {
      $inc: { 'reputation.totalProjects': 1 }
    });

    // Create audit log entry for project creation
    await AuditLogger.projectCreated(project, req.user, req);

    const populatedProject = await Project.findById(project._id)
      .populate('creator', 'firstName lastName profilePicture')
      .populate('requiredRoles.assignedTo', 'firstName lastName profilePicture');

    res.status(201).json(populatedProject);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/projects/:id
// @desc    Update project (creator only)
router.put('/:id', auth, [
  body('title').optional().trim().isLength({ min: 3, max: 100 }),
  body('description').optional().trim().isLength({ min: 10, max: 2000 }),
  body('shortDescription').optional().trim().isLength({ min: 10, max: 300 })
], async (req, res) => {
  try {
    if (!req.user.isVerified || req.user.verificationStatus !== 'verified') {
      return res.status(403).json({ message: 'Account must be fully verified to perform this action' });
    }
    
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const project = await Project.findById(req.params.id);

    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    // Check if user is the creator
    if (project.creator.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Only project creator can update the project' });
    }

    // Update allowed fields
    const allowedUpdates = [
      'title', 'description', 'shortDescription', 'category', 'tags',
      'images', 'documents', 'visibility', 'location', 'remote',
      'timeline', 'revenueSharing', 'legal', 'investment', 'requiredRoles'
    ];

    allowedUpdates.forEach(field => {
      if (req.body[field] !== undefined) {
        console.log(`Updating field ${field}:`, req.body[field]);
        project[field] = req.body[field];
      }
    });

    console.log('Project before save:', project.toObject());
    await project.save();
    console.log('Project after save:', project.toObject());

    const updatedProject = await Project.findById(project._id)
      .populate('creator', 'firstName lastName profilePicture')
      .populate('requiredRoles.assignedTo', 'firstName lastName profilePicture');

    res.json(updatedProject);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/projects/:id/apply
// @desc    Apply for a role in a project
router.post('/:id/apply', auth, [
  body('roleIndex').isInt({ min: 0 }).withMessage('Valid role index is required'),
  body('coverLetter').trim().isLength({ min: 10, max: 1000 }).withMessage('Cover letter must be 10-1000 characters'),
  body('proposedShare').optional().isFloat({ min: 0, max: 100 }).withMessage('Share must be between 0 and 100')
], async (req, res) => {
  try {
    if (!req.user.isVerified || req.user.verificationStatus !== 'verified') {
      return res.status(403).json({ message: 'Account must be fully verified to perform this action' });
    }
    
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        message: errors.array()[0].msg,
        errors: errors.array() 
      });
    }

    const { roleIndex, coverLetter, proposedShare } = req.body;
    const project = await Project.findById(req.params.id);

    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    // Check if user is the creator
    if (project.creator.toString() === req.user._id.toString()) {
      return res.status(400).json({ message: 'You cannot apply to your own project' });
    }

    if (project.status !== 'open') {
      return res.status(400).json({ message: 'Project is not accepting applications' });
    }

    if (roleIndex >= project.requiredRoles.length) {
      return res.status(400).json({ message: 'Invalid role index' });
    }

    const role = project.requiredRoles[roleIndex];

    if (role.isFilled) {
      return res.status(400).json({ message: 'This role is already filled' });
    }

    // Check if user already applied
    const existingApplication = role.appliedBy.find(
      app => app.user.toString() === req.user._id.toString()
    );

    if (existingApplication) {
      return res.status(400).json({ message: 'You have already applied for this role' });
    }

    // Add application
    role.appliedBy.push({
      user: req.user._id,
      coverLetter,
      proposedShare: proposedShare || role.sharePercentage,
      status: 'pending'
    });

    project.metrics.applications += 1;
    console.log('Saving project...');
    await project.save();
    console.log('Project saved successfully');

    // Create commitment letter draft
    console.log('Creating commitment letter...');
    const commitmentLetter = new CommitmentLetter({
      project: project._id,
      user: req.user._id,
      role: role.role,
      sharePercentage: proposedShare || role.sharePercentage,
      terms: `Standard terms for ${role.role} position in ${project.title}`,
      conditions: [
        'Must fulfill all responsibilities outlined in the project description',
        'Must maintain professional conduct throughout the project',
        'Must deliver work according to agreed timeline and quality standards'
      ],
      responsibilities: [`Perform duties as ${role.role} for the project`],
      issuedBy: project.creator,
      status: 'draft'
    });

    await commitmentLetter.save();
    console.log('Commitment letter saved successfully');

    // Create audit log entry for project application
    console.log('Creating audit log...');
    try {
      await AuditLogger.projectApplication(project, req.user, role.role, req);
      console.log('Audit log created successfully');
    } catch (auditError) {
      console.error('Audit log error:', auditError);
      // Continue without audit log failure
    }

    // Re-fetch project with full population to ensure UI doesn't crash on missing user data
    console.log('Populating project...');
    const populatedProject = await Project.findById(project._id)
      .populate('creator', 'firstName lastName profilePicture reputation bio')
      .populate('requiredRoles.assignedTo', 'firstName lastName profilePicture')
      .populate('requiredRoles.appliedBy.user', 'firstName lastName profilePicture')
      .populate('team.user', 'firstName lastName profilePicture')
      .populate('updates.author', 'firstName lastName profilePicture')
      .populate('investment.investors.user', 'firstName lastName profilePicture');
    console.log('Project populated successfully');

    console.log('Sending response...');
    res.json(populatedProject);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/projects/:id/accept-application
// @desc    Accept an application for a role (creator only)
router.post('/:id/accept-application', auth, [
  body('roleIndex').isInt({ min: 0 }).withMessage('Valid role index is required'),
  body('applicantId').isMongoId().withMessage('Valid applicant ID is required')
], async (req, res) => {
  try {
    if (!req.user.isVerified || req.user.verificationStatus !== 'verified') {
      return res.status(403).json({ message: 'Account must be fully verified to perform this action' });
    }
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { roleIndex, applicantId } = req.body;
    const project = await Project.findById(req.params.id);

    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    // Check if user is the creator
    if (project.creator.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Only project creator can accept applications' });
    }

    if (roleIndex >= project.requiredRoles.length) {
      return res.status(400).json({ message: 'Invalid role index' });
    }

    const role = project.requiredRoles[roleIndex];

    // Find the application
    const application = role.appliedBy.find(
      app => (app.user._id || app.user).toString() === applicantId.toString()
    );

    if (!application) {
      return res.status(404).json({ message: 'Application not found' });
    }

    // Accept the application
    application.status = 'accepted';
    role.isFilled = true;
    role.assignedTo = applicantId;

    // Add to team
    project.team.push({
      user: applicantId,
      role: role.role,
      sharePercentage: application.proposedShare
    });

    // Update commitment letter
    const commitmentLetter = await CommitmentLetter.findOne({
      project: project._id,
      user: applicantId,
      role: role.role
    });

    if (commitmentLetter) {
      commitmentLetter.status = 'active';
      commitmentLetter.acceptedAt = new Date();
      await commitmentLetter.save();
    }

    await project.save();

    const updatedProject = await Project.findById(project._id)
      .populate('creator', 'firstName lastName profilePicture reputation bio')
      .populate('requiredRoles.assignedTo', 'firstName lastName profilePicture')
      .populate('requiredRoles.appliedBy.user', 'firstName lastName profilePicture')
      .populate('team.user', 'firstName lastName profilePicture')
      .populate('investment.investors.user', 'firstName lastName profilePicture');

    res.json(updatedProject);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/projects/:id/updates
// @desc    Add project update (team members only)
router.post('/:id/updates', auth, [
  body('title').trim().isLength({ min: 3, max: 200 }).withMessage('Title must be 3-200 characters'),
  body('content').trim().isLength({ min: 10, max: 2000 }).withMessage('Content must be 10-2000 characters'),
  body('type').isIn(['milestone', 'funding', 'team', 'general']).withMessage('Invalid update type')
], async (req, res) => {
  try {
    if (!req.user.isVerified || req.user.verificationStatus !== 'verified') {
      return res.status(403).json({ message: 'Account must be fully verified to perform this action' });
    }
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { title, content, type } = req.body;
    const project = await Project.findById(req.params.id);

    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    // Check if user is team member
    const isTeamMember = project.team.some(
      member => member.user.toString() === req.user._id.toString()
    );

    if (!isTeamMember) {
      return res.status(403).json({ message: 'Only team members can add updates' });
    }

    // Add update
    project.updates.push({
      title,
      content,
      author: req.user._id,
      type
    });

    await project.save();

    const updatedProject = await Project.findById(project._id)
      .populate('updates.author', 'firstName lastName profilePicture');

    res.json(updatedProject.updates[updatedProject.updates.length - 1]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   DELETE /api/projects/:id
// @desc    Delete project (creator only)
router.delete('/:id', auth, async (req, res) => {
  try {
    if (!req.user.isVerified || req.user.verificationStatus !== 'verified') {
      return res.status(403).json({ message: 'Account must be fully verified to perform this action' });
    }
    
    const project = await Project.findById(req.params.id);

    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    // Check if user is the creator
    if (project.creator.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Only project creator can delete the project' });
    }

    // Check if project has active team members
    if (project.team.length > 1) {
      return res.status(400).json({ message: 'Cannot delete project with active team members' });
    }

    await Project.findByIdAndDelete(req.params.id);

    res.json({ message: 'Project deleted successfully' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/projects/:id/withdraw-application
// @desc    Withdraw an application for a role
router.post('/:id/withdraw-application', auth, [
  body('roleIndex').isInt({ min: 0 }).withMessage('Valid role index is required')
], async (req, res) => {
  try {
    if (!req.user.isVerified || req.user.verificationStatus !== 'verified') {
      return res.status(403).json({ message: 'Account must be fully verified to perform this action' });
    }
    
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        message: errors.array()[0].msg,
        errors: errors.array() 
      });
    }

    const { roleIndex } = req.body;
    const project = await Project.findById(req.params.id);

    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    if (roleIndex >= project.requiredRoles.length) {
      return res.status(400).json({ message: 'Invalid role index' });
    }

    const role = project.requiredRoles[roleIndex];

    // Find the user's application
    const applicationIndex = role.appliedBy.findIndex(
      app => (app.user._id || app.user).toString() === req.user._id.toString()
    );

    if (applicationIndex === -1) {
      return res.status(404).json({ message: 'Application not found' });
    }

    const application = role.appliedBy[applicationIndex];

    // Cannot withdraw if already accepted
    if (application.status === 'accepted') {
      return res.status(400).json({ message: 'Cannot withdraw an accepted application' });
    }

    // Remove the application
    role.appliedBy.splice(applicationIndex, 1);
    project.metrics.applications = Math.max(0, project.metrics.applications - 1);
    
    await project.save();

    // Delete the associated commitment letter draft
    await CommitmentLetter.deleteOne({
      project: project._id,
      user: req.user._id,
      role: role.role,
      status: 'draft'
    });

    // Re-fetch project with full population
    const populatedProject = await Project.findById(project._id)
      .populate('creator', 'firstName lastName profilePicture reputation bio')
      .populate('requiredRoles.assignedTo', 'firstName lastName profilePicture')
      .populate('requiredRoles.appliedBy.user', 'firstName lastName profilePicture')
      .populate('team.user', 'firstName lastName profilePicture')
      .populate('updates.author', 'firstName lastName profilePicture')
      .populate('investment.investors.user', 'firstName lastName profilePicture');

    res.json(populatedProject);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/projects/:id/rate
// @desc    Rate a project
router.post('/:id/rate', auth, [
  body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5'),
  body('review').optional().isLength({ max: 500 }).withMessage('Review must be less than 500 characters')
], async (req, res) => {
  try {
    if (!req.user.isVerified || req.user.verificationStatus !== 'verified') {
      return res.status(403).json({ message: 'Account must be fully verified to perform this action' });
    }
    
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        message: errors.array()[0].msg,
        errors: errors.array() 
      });
    }

    const { rating, review } = req.body;
    const projectId = req.params.id;
    const userId = req.user._id;

    const project = await Project.findById(projectId);

    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    // Check if user is creator (can't rate own project)
    if (project.creator.toString() === userId.toString()) {
      return res.status(400).json({ message: 'Cannot rate your own project' });
    }

    // Allow rating for all other users (except own project)
    // This enables community feedback and project evaluation
    // Users can rate projects they interact with, invest in, or have commitment letters for
    
    console.log(`Rating attempt: User ${userId} rating project ${projectId}`);
    
    try {
      await project.addRating(userId, rating, review);
      console.log(`Rating successfully added for user ${userId} to project ${projectId}`);
    } catch (error) {
      console.error('Rating submission error:', error);
      
      // Provide better error response
      if (error.response?.status === 403) {
        return res.status(403).json({ 
          message: error.response?.data?.message || 'Permission denied. You may need to verify your account or contact support.',
          error: 'PERMISSION_DENIED'
        });
      }
      
      throw error;
    }

    // Re-fetch project with populated data
    const updatedProject = await Project.findById(projectId)
      .populate('creator', 'firstName lastName profilePicture reputation')
      .populate('requiredRoles.assignedTo', 'firstName lastName profilePicture')
      .populate('requiredRoles.appliedBy.user', 'firstName lastName profilePicture')
      .populate('team.user', 'firstName lastName profilePicture')
      .populate('investment.investors.user', 'firstName lastName profilePicture')
      .populate('ratings.user', 'firstName lastName profilePicture');

    res.json(updatedProject);
  } catch (error) {
    console.error('Rating error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/projects/admin/create
// @desc    Create a new project (Admin only)
router.post('/admin/create', auth, requireRole(['Admin', 'admin']), [
  body('title').trim().isLength({ min: 3, max: 100 }).withMessage('Title must be 3-100 characters'),
  body('description').trim().isLength({ min: 10, max: 2000 }).withMessage('Description must be 10-2000 characters'),
  body('shortDescription').trim().isLength({ min: 10, max: 300 }).withMessage('Short description must be 10-300 characters'),
  body('category').isIn([
    'Technology', 'Healthcare', 'Finance', 'Education', 'Entertainment',
    'E-commerce', 'Social Impact', 'Real Estate', 'Manufacturing',
    'Agriculture', 'Transportation', 'Energy', 'Food & Beverage',
    'Fashion', 'Sports', 'Travel', 'Media', 'Gaming', 'AI/ML',
    'Blockchain', 'IoT', 'Biotechnology', 'CleanTech', 'Other'
  ]).withMessage('Invalid category'),
  body('requiredRoles').isArray({ min: 1 }).withMessage('At least one role is required'),
  body('creatorId').isMongoId().withMessage('Valid creator ID is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        message: errors.array()[0].msg,
        errors: errors.array() 
      });
    }

    const {
      title,
      description,
      shortDescription,
      category,
      requiredRoles,
      investment,
      timeline,
      tags,
      images,
      documents,
      visibility,
      location,
      remote,
      revenueSharing,
      legal,
      creatorId
    } = req.body;

    // Verify the creator exists
    const creator = await User.findById(creatorId);
    if (!creator) {
      return res.status(400).json({ message: 'Creator not found' });
    }

    // Calculate total shares
    const totalRoleShares = requiredRoles.reduce((total, role) => total + role.sharePercentage, 0);
    const totalInvestorShares = investment?.investors?.reduce((total, investor) => total + investor.sharePercentage, 0) || 0;
    const totalShares = totalRoleShares + totalInvestorShares;

    if (totalShares > 100) {
      return res.status(400).json({ message: 'Total shares cannot exceed 100%' });
    }

    // Create project
    const project = new Project({
      title,
      description,
      shortDescription,
      category,
      creator: creatorId,
      requiredRoles,
      totalSharesAllocated: totalShares,
      investment: investment || { required: 0, raised: 0, investors: [] },
      timeline,
      tags,
      images,
      documents,
      visibility,
      location,
      remote: remote !== undefined ? remote : true,
      revenueSharing,
      legal,
      status: 'open'
    });

    await project.save();

    // Add creator to team
    project.team.push({
      user: creatorId,
      role: 'Creator',
      sharePercentage: 100 - totalShares
    });

    await project.save();

    // Update user's total projects count
    await User.findByIdAndUpdate(creatorId, {
      $inc: { 'reputation.totalProjects': 1 }
    });

    // Create audit log entry for admin project creation
    await AuditLogger.adminProjectCreated(req.user, project, creator, req);

    const populatedProject = await Project.findById(project._id)
      .populate('creator', 'firstName lastName profilePicture')
      .populate('requiredRoles.assignedTo', 'firstName lastName profilePicture');

    res.status(201).json(populatedProject);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;