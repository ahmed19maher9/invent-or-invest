const express = require('express');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const Project = require('../models/Project');
const CommitmentLetter = require('../models/CommitmentLetter');
const { auth } = require('../middleware/auth');
const router = express.Router();

// @route   GET /api/users
// @desc    Get all users with filtering and pagination
router.get('/', async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      role,
      skills,
      search,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    // Build filter object
    const filter = { isActive: true, isBanned: false };
    
    if (role && role.trim() !== '') filter.role = role;
    if (skills && skills.trim() !== '') {
      const skillsArray = skills.split(',').map(skill => skill.trim());
      filter.skills = { $in: skillsArray };
    }
    
    // Search functionality
    if (search && search.trim() !== '') {
      filter.$or = [
        { firstName: new RegExp(search, 'i') },
        { lastName: new RegExp(search, 'i') },
        { email: new RegExp(search, 'i') },
        { bio: new RegExp(search, 'i') }
      ];
    }

    // Build sort object
    const sort = {};
    sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

    // Execute query with pagination
    const users = await User.find(filter)
      .select('-password -faceData -identityCard')
      .sort(sort)
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .exec();

    // Get total count for pagination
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
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/users/my-projects
// @desc    Get current user's projects
router.get('/my-projects', auth, async (req, res) => {
  try {
    const projects = await Project.find({
      $or: [
        { creator: req.user._id },
        { 'team.user': req.user._id },
        { 'requiredRoles.assignedTo': req.user._id }
      ]
    })
      .populate('creator', 'firstName lastName profilePicture')
      .populate('requiredRoles.assignedTo', 'firstName lastName profilePicture')
      .populate('team.user', 'firstName lastName profilePicture')
      .sort({ createdAt: -1 });

    res.json(projects);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/users/my-applications
// @desc    Get current user's project applications
router.get('/my-applications', auth, async (req, res) => {
  try {
    const projects = await Project.find({
      'requiredRoles.appliedBy.user': req.user._id
    })
      .populate('creator', 'firstName lastName profilePicture')
      .populate('requiredRoles.assignedTo', 'firstName lastName profilePicture')
      .populate('requiredRoles.appliedBy.user', 'firstName lastName profilePicture')
      .sort({ createdAt: -1 });

    // Filter applications for current user
    const applications = projects.map(project => {
      const userApplications = project.requiredRoles
        .filter(role => 
          role.appliedBy.some(app => {
            if (!app.user) return false;
            const appId = app.user._id ? app.user._id.toString() : app.user.toString();
            return appId === req.user._id.toString();
          })
        )
        .map(role => ({
          project: {
            _id: project._id,
            title: project.title,
            shortDescription: project.shortDescription,
            category: project.category,
            status: project.status,
            creator: project.creator
          },
          role: role.role,
          sharePercentage: role.sharePercentage,
          application: role.appliedBy.find(app => {
            if (!app.user) return false;
            const appId = app.user._id ? app.user._id.toString() : app.user.toString();
            return appId === req.user._id.toString();
          }),
          appliedAt: role.appliedBy.find(app => {
            if (!app.user) return false;
            const appId = app.user._id ? app.user._id.toString() : app.user.toString();
            return appId === req.user._id.toString();
          })?.appliedAt
        }));

      return userApplications;
    }).flat();

    res.json(applications);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/users/my-commitment-letters
// @desc    Get current user's commitment letters
router.get('/my-commitment-letters', auth, async (req, res) => {
  try {
    const commitmentLetters = await CommitmentLetter.find({
      user: req.user._id
    })
      .populate('project', 'title status category')
      .populate('issuedBy', 'firstName lastName profilePicture')
      .sort({ issuedAt: -1 });

    res.json(commitmentLetters);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/users/add-review
// @desc    Add a review for a user
router.post('/:id/review', auth, [
  body('projectId').isMongoId().withMessage('Valid project ID is required'),
  body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5'),
  body('comment').trim().isLength({ min: 10, max: 500 }).withMessage('Comment must be 10-500 characters')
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

    const { projectId, rating, comment } = req.body;
    const userId = req.params.id;

    // Check if user exists
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Check if project exists and user was part of it
    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    const wasTeamMember = project.team.some(
      member => member.user.toString() === userId.toString()
    ) || project.creator.toString() === userId.toString();

    const isReviewerTeamMember = project.team.some(
      member => member.user.toString() === req.user._id.toString()
    ) || project.creator.toString() === req.user._id.toString();

    if (!wasTeamMember || !isReviewerTeamMember) {
      return res.status(403).json({ message: 'You can only review team members from projects you participated in' });
    }

    // Check if review already exists
    const existingReview = user.reputation.reviews.find(
      review => review.projectId.toString() === projectId.toString() && 
                review.reviewer.toString() === req.user._id.toString()
    );

    if (existingReview) {
      return res.status(400).json({ message: 'You have already reviewed this user for this project' });
    }

    // Add review
    user.reputation.reviews.push({
      projectId,
      rating,
      comment,
      reviewer: req.user._id
    });

    // Update reputation score
    user.updateReputation();

    await user.save();

    res.json({ message: 'Review added successfully' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/users/roles
// @desc    Get all available roles
router.get('/roles', async (req, res) => {
  try {
    const roles = [
      'Creator', 'CTO', 'CFO', 'COO', 'CMO', 'CPO', 'CHRO', 'CISO',
      'Inventor', 'Investor', 'Developer', 'Designer', 'Marketer',
      'Project Manager', 'Sales', 'Business Analyst', 'Data Scientist',
      'Product Manager', 'UX Designer', 'UI Designer', 'Full Stack Developer',
      'Backend Developer', 'Frontend Developer', 'Mobile Developer',
      'DevOps Engineer', 'QA Engineer', 'Technical Writer', 'Consultant',
      'Advisor', 'Mentor', 'Legal Counsel', 'Accountant', 'Financial Analyst'
    ];

    res.json(roles);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/users/:id
// @desc    Get user by ID
router.get('/:id', async (req, res) => {
  try {
    const user = await User.findById(req.params.id)
      .select('-password -faceData -identityCard')
      .populate('reputation.reviews.reviewer', 'firstName lastName profilePicture');

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Get user's projects
    const projects = await Project.find({ creator: user._id })
      .populate('creator', 'firstName lastName profilePicture')
      .populate('requiredRoles.assignedTo', 'firstName lastName profilePicture')
      .sort({ createdAt: -1 });

    // Get user's commitment letters
    const commitmentLetters = await CommitmentLetter.find({ user: user._id })
      .populate('project', 'title status')
      .populate('issuedBy', 'firstName lastName')
      .sort({ issuedAt: -1 });

    res.json({
      user,
      projects,
      commitmentLetters
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/users/profile
// @desc    Update user profile
router.put('/profile', auth, [
  body('firstName').optional().trim().isLength({ min: 2 }).withMessage('First name must be at least 2 characters'),
  body('lastName').optional().trim().isLength({ min: 2 }).withMessage('Last name must be at least 2 characters'),
  body('bio').optional().trim().isLength({ max: 500 }).withMessage('Bio must be less than 500 characters'),
  body('skills').optional().isArray().withMessage('Skills must be an array'),
  body('experience.years').optional().isInt({ min: 0 }).withMessage('Experience years must be a positive integer'),
  body('experience.level').optional().isIn(['Junior', 'Mid-level', 'Senior', 'Expert', 'Executive']).withMessage('Invalid experience level'),
  body('role').optional().isIn(['Creator', 'Inventor', 'Investor']).withMessage('Role must be Creator, Inventor, or Investor')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const {
      firstName,
      lastName,
      bio,
      skills,
      experience,
      location,
      portfolio,
      role
    } = req.body;

    // Update allowed fields
    const allowedUpdates = {
      firstName,
      lastName,
      bio,
      skills,
      experience,
      location,
      portfolio,
      role
    };

    // Remove undefined fields
    Object.keys(allowedUpdates).forEach(key => {
      if (allowedUpdates[key] === undefined) {
        delete allowedUpdates[key];
      }
    });

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { $set: allowedUpdates },
      { new: true, runValidators: true }
    ).select('-password -faceData -identityCard');

    res.json(user);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/users/upload-profile-picture
// @desc    Upload profile picture
router.post('/upload-profile-picture', auth, async (req, res) => {
  try {
    if (!req.user.isVerified || req.user.verificationStatus !== 'verified') {
      return res.status(403).json({ message: 'Account must be fully verified to perform this action' });
    }
    
    const { profilePicture } = req.body;

    if (!profilePicture) {
      return res.status(400).json({ message: 'Profile picture is required' });
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { profilePicture },
      { new: true }
    ).select('-password -faceData -identityCard');

    res.json(user);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
