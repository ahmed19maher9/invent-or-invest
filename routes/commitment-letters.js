const express = require('express');
const { body, validationResult } = require('express-validator');
const CommitmentLetter = require('../models/CommitmentLetter');
const Project = require('../models/Project');
const User = require('../models/User');
const AuditLogger = require('../utils/auditLogger');
const { auth } = require('../middleware/auth');
const router = express.Router();

// @route   GET /api/commitment-letters
// @desc    Get all commitment letters for a user
router.get('/user', auth, async (req, res) => {
  try {
    const letters = await CommitmentLetter.find({ user: req.user._id })
      .populate('project', 'title status category')
      .populate('issuedBy', 'firstName lastName')
      .sort({ issuedAt: -1 });

    res.json(letters);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/commitment-letters/:id
// @desc    Get commitment letter by ID
router.get('/:id', auth, async (req, res) => {
  try {
    const letter = await CommitmentLetter.findById(req.params.id)
      .populate('project', 'title status category description')
      .populate('user', 'firstName lastName email')
      .populate('issuedBy', 'firstName lastName email');

    if (!letter) {
      return res.status(404).json({ message: 'Commitment letter not found' });
    }

    // Check if user is authorized to view this letter
    if (letter.user._id.toString() !== req.user._id.toString() && 
        letter.issuedBy._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to view this commitment letter' });
    }

    res.json(letter);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/commitment-letters
// @desc    Create a new commitment letter
router.post('/', auth, [
  body('project').isMongoId().withMessage('Valid project ID is required'),
  body('user').isMongoId().withMessage('Valid user ID is required'),
  body('role').notEmpty().withMessage('Role is required'),
  body('sharePercentage').isFloat({ min: 0, max: 100 }).withMessage('Share percentage must be between 0 and 100'),
  body('terms').notEmpty().withMessage('Terms are required'),
  body('conditions').isArray({ min: 1 }).withMessage('At least one condition is required'),
  body('responsibilities').isArray({ min: 1 }).withMessage('At least one responsibility is required')
], async (req, res) => {
  try {
    if (!req.user.isVerified || req.user.verificationStatus !== 'verified') {
      return res.status(403).json({ message: 'Account must be fully verified to perform this action' });
    }
    
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const {
      project,
      user: userId,
      role,
      sharePercentage,
      terms,
      conditions,
      responsibilities,
      deliverables
    } = req.body;

    // Check if project exists
    const projectDoc = await Project.findById(project);
    if (!projectDoc) {
      return res.status(404).json({ message: 'Project not found' });
    }

    // Check if user is the project creator
    if (projectDoc.creator.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Only project creator can issue commitment letters' });
    }

    // Check if commitment letter already exists
    const existingLetter = await CommitmentLetter.findOne({
      project,
      user: userId,
      role
    });

    if (existingLetter) {
      return res.status(400).json({ message: 'Commitment letter already exists for this role' });
    }

    // Create commitment letter
    const commitmentLetter = new CommitmentLetter({
      project,
      user: userId,
      role,
      sharePercentage,
      terms,
      conditions,
      responsibilities,
      deliverables: deliverables || [],
      issuedBy: req.user._id,
      status: 'draft'
    });

    await commitmentLetter.save();

    // Generate PDF document
    const documentUrl = await generateCommitmentLetterPDF(commitmentLetter);
    commitmentLetter.documentUrl = documentUrl;
    await commitmentLetter.save();

    const populatedLetter = await CommitmentLetter.findById(commitmentLetter._id)
      .populate('project', 'title status')
      .populate('user', 'firstName lastName')
      .populate('issuedBy', 'firstName lastName');

    res.status(201).json(populatedLetter);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/commitment-letters/:id/accept
// @desc    Accept a commitment letter
router.put('/:id/accept', auth, async (req, res) => {
  try {
    if (!req.user.isVerified || req.user.verificationStatus !== 'verified') {
      return res.status(403).json({ message: 'Account must be fully verified to perform this action' });
    }

    const letter = await CommitmentLetter.findById(req.params.id);

    if (!letter) {
      return res.status(404).json({ message: 'Commitment letter not found' });
    }

    // Check if user is the letter recipient
    if (letter.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to accept this commitment letter' });
    }

    if (letter.status !== 'draft') {
      return res.status(400).json({ message: 'Commitment letter cannot be accepted' });
    }

    // Update letter status
    letter.status = 'active';
    letter.acceptedAt = new Date();
    letter.signature.userSignature = 'digital_signature_' + Date.now();
    letter.signature.signedAt = new Date();

    await letter.save();

    // Create audit log entry for commitment letter signing
    await AuditLogger.commitmentLetterSigned(letter, req.user, req);

    // Update user's commitment letters
    await User.findByIdAndUpdate(req.user._id, {
      $push: {
        commitmentLetters: {
          project: letter.project,
          role: letter.role,
          sharePercentage: letter.sharePercentage,
          issuedAt: letter.issuedAt,
          status: 'active'
        }
      }
    });

    res.json({ message: 'Commitment letter accepted successfully' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/commitment-letters/:id/deliverables
// @desc    Update deliverables for a commitment letter
router.put('/:id/deliverables', auth, [
  body('deliverables').isArray().withMessage('Deliverables must be an array'),
  body('deliverables.*.title').notEmpty().withMessage('Deliverable title is required'),
  body('deliverables.*.description').notEmpty().withMessage('Deliverable description is required'),
  body('deliverables.*.dueDate').isISO8601().withMessage('Valid due date is required')
], async (req, res) => {
  try {
    if (!req.user.isVerified || req.user.verificationStatus !== 'verified') {
      return res.status(403).json({ message: 'Account must be fully verified to perform this action' });
    }
    
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const letter = await CommitmentLetter.findById(req.params.id);

    if (!letter) {
      return res.status(404).json({ message: 'Commitment letter not found' });
    }

    // Check if user is authorized (letter recipient or issuer)
    if (letter.user.toString() !== req.user._id.toString() && 
        letter.issuedBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to update this commitment letter' });
    }

    const { deliverables } = req.body;

    // Update deliverables
    letter.deliverables = deliverables;
    await letter.save();

    res.json({ message: 'Deliverables updated successfully' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/commitment-letters/:id/deliverables/:deliverableId/complete
// @desc    Mark a deliverable as completed
router.post('/:id/deliverables/:deliverableId/complete', auth, async (req, res) => {
  try {
    if (!req.user.isVerified || req.user.verificationStatus !== 'verified') {
      return res.status(403).json({ message: 'Account must be fully verified to perform this action' });
    }

    const letter = await CommitmentLetter.findById(req.params.id);

    if (!letter) {
      return res.status(404).json({ message: 'Commitment letter not found' });
    }

    // Check if user is the letter recipient
    if (letter.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to update this commitment letter' });
    }

    const deliverableId = req.params.deliverableId;
    const deliverable = letter.deliverables.id(deliverableId);

    if (!deliverable) {
      return res.status(404).json({ message: 'Deliverable not found' });
    }

    // Mark deliverable as completed
    deliverable.completed = true;
    deliverable.completedAt = new Date();

    // Update performance metrics
    const completedCount = letter.deliverables.filter(d => d.completed).length;
    letter.performanceMetrics.tasksCompleted = completedCount;
    letter.performanceMetrics.tasksTotal = letter.deliverables.length;

    // Check if all deliverables are completed
    if (completedCount === letter.deliverables.length) {
      letter.status = 'fulfilled';
      letter.fulfilledAt = new Date();
    }

    await letter.save();

    res.json({ message: 'Deliverable marked as completed' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/commitment-letters/:id/breach
// @desc    Report a breach of commitment (two-way: user can report creator, creator can report user)
router.post('/:id/breach', auth, [
  body('reason').notEmpty().withMessage('Breach reason is required'),
  body('evidence').isArray().withMessage('Evidence must be an array')
], async (req, res) => {
  try {
    if (!req.user.isVerified || req.user.verificationStatus !== 'verified') {
      return res.status(403).json({ message: 'Account must be fully verified to perform this action' });
    }
    
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const letter = await CommitmentLetter.findById(req.params.id);

    if (!letter) {
      return res.status(404).json({ message: 'Commitment letter not found' });
    }

    // Check if user is authorized (either issuer or recipient)
    const isIssuer = letter.issuedBy.toString() === req.user._id.toString();
    const isRecipient = letter.user.toString() === req.user._id.toString();

    if (!isIssuer && !isRecipient) {
      return res.status(403).json({ message: 'Only the issuer or recipient can report a breach' });
    }

    const { reason, evidence } = req.body;

    // Update breach details
    letter.status = 'breached';
    letter.breachDetails = {
      reason,
      evidence,
      reportedBy: req.user._id,
      reportedAt: new Date(),
      reporterRole: isIssuer ? 'issuer' : 'recipient'
    };

    await letter.save();

    // Create audit log entry for contract breach
    await AuditLogger.contractBreach(letter, req.user, reason, req);

    // Determine who to ban based on who reported the breach
    let userToBan, banReason;
    if (isIssuer) {
      // Creator reports user breach
      userToBan = letter.user;
      banReason = `Breach of commitment for project: ${letter.project} (reported by creator)`;
    } else {
      // User reports creator breach
      userToBan = letter.issuedBy;
      banReason = `Breach of commitment as project creator for project: ${letter.project} (reported by user)`;
    }

    // Ban the appropriate party
    await User.findByIdAndUpdate(userToBan, {
      isBanned: true,
      banReason,
      bannedAt: new Date()
    });

    res.json({ 
      message: 'Breach reported successfully',
      reporterRole: isIssuer ? 'creator' : 'user',
      bannedParty: isIssuer ? 'user' : 'creator'
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/commitment-letters/project/:projectId
// @desc    Get all commitment letters for a project
router.get('/project/:projectId', auth, async (req, res) => {
  try {
    const project = await Project.findById(req.params.projectId);

    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    // Check if user is the project creator
    if (project.creator.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to view project commitment letters' });
    }

    const letters = await CommitmentLetter.find({ project: req.params.projectId })
      .populate('user', 'firstName lastName email')
      .sort({ issuedAt: -1 });

    res.json(letters);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Helper function to generate PDF
async function generateCommitmentLetterPDF(letter) {
  // In a real implementation, you would use a PDF library like PDFKit or puppeteer
  // For now, we'll return a placeholder URL
  return `https://example.com/commitment-letters/${letter._id}.pdf`;
}

module.exports = router;
