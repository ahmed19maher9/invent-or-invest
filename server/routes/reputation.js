const express = require('express');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const Project = require('../models/Project');
const CommitmentLetter = require('../models/CommitmentLetter');
const { auth } = require('../middleware/auth');
const router = express.Router();

// @route   GET /api/reputation/user/:userId
// @desc    Get user's reputation details
router.get('/user/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    
    // Validate userId
    if (!userId || userId === 'undefined') {
      return res.status(400).json({ message: 'Valid user ID is required' });
    }
    
    const user = await User.findById(userId)
      .select('firstName lastName role reputation profilePicture')
      .populate('reputation.reviews.reviewer', 'firstName lastName profilePicture')
      .populate('reputation.reviews.projectId', 'title');

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Get additional reputation data
    const projects = await Project.find({ creator: userId });
    const completedProjects = projects.filter(p => p.status === 'completed');
    const activeProjects = projects.filter(p => p.status === 'in_progress');
    const totalInvestment = projects.reduce((sum, p) => sum + (p.investment?.raised || 0), 0);

    // Get commitment letters performance
    const commitmentLetters = await CommitmentLetter.find({ issuedBy: userId });
    const fulfilledLetters = commitmentLetters.filter(l => l.status === 'fulfilled');
    const breachedLetters = commitmentLetters.filter(l => l.status === 'breached');

    const reputationData = {
      user: {
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        profilePicture: user.profilePicture
      },
      score: user.reputation.score,
      successfulProjects: user.reputation.successfulProjects,
      totalProjects: user.reputation.totalProjects,
      reviews: user.reputation.reviews,
      stats: {
        completedProjects: completedProjects.length,
        activeProjects: activeProjects.length,
        totalProjects: projects.length,
        totalInvestment,
        fulfilledCommitments: fulfilledLetters.length,
        totalCommitments: commitmentLetters.length,
        breachedCommitments: breachedLetters.length
      },
      badges: calculateBadges(user.reputation, projects.length, totalInvestment),
      ranking: await calculateRanking(user.reputation.score)
    };

    res.json(reputationData);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/reputation/leaderboard
// @desc    Get reputation leaderboard
router.get('/leaderboard', async (req, res) => {
  try {
    const { limit = 10, role } = req.query;
    
    let filter = { isActive: true, isBanned: false };
    if (role) {
      filter.role = role;
    }

    const topUsers = await User.find(filter)
      .select('firstName lastName role reputation profilePicture')
      .sort({ 'reputation.score': -1 })
      .limit(parseInt(limit));

    const leaderboard = topUsers.map((user, index) => ({
      rank: index + 1,
      user: {
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        profilePicture: user.profilePicture
      },
      score: user.reputation.score,
      successfulProjects: user.reputation.successfulProjects,
      totalProjects: user.reputation.totalProjects,
      badges: calculateBadges(user.reputation, user.reputation.totalProjects)
    }));

    res.json(leaderboard);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/reputation/review
// @desc    Add a review to a user's reputation
router.post('/review', auth, [
  body('userId').isMongoId().withMessage('Valid user ID is required'),
  body('projectId').isMongoId().withMessage('Valid project ID is required'),
  body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5'),
  body('comment').optional().isLength({ max: 500 }).withMessage('Comment must be less than 500 characters')
], async (req, res) => {
  try {
    if (!req.user.isVerified || req.user.verificationStatus !== 'verified') {
      return res.status(403).json({ message: 'Account must be fully verified to perform this action' });
    }

    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { userId, projectId, rating, comment } = req.body;

    // Check if user exists
    const reviewee = await User.findById(userId);
    if (!reviewee) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Check if project exists
    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    // Check if reviewer was part of the project
    const wasTeamMember = project.team.some(
      member => member.user.toString() === req.user._id.toString()
    ) || project.creator.toString() === req.user._id.toString();

    const isRevieweeTeamMember = project.team.some(
      member => member.user.toString() === userId.toString()
    ) || project.creator.toString() === userId.toString();

    if (!wasTeamMember || !isRevieweeTeamMember) {
      return res.status(403).json({ message: 'You can only review team members from projects you participated in' });
    }

    // Check if review already exists
    const existingReview = reviewee.reputation.reviews.find(
      review => review.projectId.toString() === projectId.toString() && 
                review.reviewer.toString() === req.user._id.toString()
    );

    if (existingReview) {
      return res.status(400).json({ message: 'You have already reviewed this user for this project' });
    }

    // Add review
    reviewee.reputation.reviews.push({
      projectId,
      rating,
      comment,
      reviewer: req.user._id
    });

    // Update reputation score
    reviewee.updateReputation();

    await reviewee.save();

    res.json({ message: 'Review added successfully' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/reputation/project-completion
// @desc    Mark a project as completed and update reputation
router.post('/project-completion', auth, [
  body('projectId').isMongoId().withMessage('Valid project ID is required'),
  body('successMetrics').isObject().withMessage('Success metrics are required')
], async (req, res) => {
  try {
    if (!req.user.isVerified || req.user.verificationStatus !== 'verified') {
      return res.status(403).json({ message: 'Account must be fully verified to perform this action' });
    }
    
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { projectId, successMetrics } = req.body;

    // Check if project exists
    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    // Check if user is the project creator
    if (project.creator.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Only project creator can mark project as completed' });
    }

    // Update project status
    project.status = 'completed';
    await project.save();

    // Update Creator's reputation
    const creator = await User.findById(project.creator);
    creator.reputation.successfulProjects += 1;
    creator.updateReputation();
    await creator.save();

    // Update all team members' reputation
    for (const teamMember of project.team) {
      if (teamMember.user.toString() !== project.creator.toString()) {
        const member = await User.findById(teamMember.user);
        member.reputation.successfulProjects += 1;
        member.updateReputation();
        await member.save();
      }
    }

    // Update commitment letters
    const commitmentLetters = await CommitmentLetter.find({ project: projectId });
    for (const letter of commitmentLetters) {
      if (letter.status === 'active') {
        letter.status = 'fulfilled';
        letter.fulfilledAt = new Date();
        
        // Update performance metrics
        letter.performanceMetrics = {
          ...letter.performanceMetrics,
          ...successMetrics
        };
        
        await letter.save();
      }
    }

    res.json({ message: 'Project marked as completed and reputation updated' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/reputation/analytics/:userId
// @desc    Get detailed reputation analytics for a user
router.get('/analytics/:userId', auth, async (req, res) => {
  try {
    const { userId } = req.params;
    
    // Validate userId
    if (!userId || userId === 'undefined') {
      return res.status(400).json({ message: 'Valid user ID is required' });
    }
    
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const projects = await Project.find({ creator: userId });
    const commitmentLetters = await CommitmentLetter.find({ issuedBy: userId });

    // Calculate analytics
    const analytics = {
      projectSuccessRate: user.reputation.totalProjects > 0 
        ? (user.reputation.successfulProjects / user.reputation.totalProjects) * 100 
        : 0,
      averageRating: user.reputation.reviews.length > 0
        ? user.reputation.reviews.reduce((sum, review) => sum + review.rating, 0) / user.reputation.reviews.length
        : 0,
      totalReviews: user.reputation.reviews.length,
      projectCompletionTime: calculateAverageCompletionTime(projects),
      commitmentFulfillmentRate: commitmentLetters.length > 0
        ? (commitmentLetters.filter(l => l.status === 'fulfilled').length / commitmentLetters.length) * 100
        : 0,
      ratingDistribution: calculateRatingDistribution(user.reputation.reviews),
      monthlyProgress: calculateMonthlyProgress(user.reputation.reviews),
      topSkills: calculateTopSkills(projects),
      reputationTrend: calculateReputationTrend(user.reputation.reviews)
    };

    res.json(analytics);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Helper functions
function calculateBadges(reputation, totalProjects, totalInvestment = 0) {
  const badges = [];

  if (reputation.score >= 90) {
    badges.push({ name: 'Elite Performer', icon: '🏆', color: 'gold' });
  } else if (reputation.score >= 80) {
    badges.push({ name: 'Top Performer', icon: '⭐', color: 'silver' });
  } else if (reputation.score >= 70) {
    badges.push({ name: 'Rising Star', icon: '🌟', color: 'bronze' });
  }

  if (reputation.successfulProjects >= 10) {
    badges.push({ name: 'Serial Entrepreneur', icon: '🚀', color: 'purple' });
  } else if (reputation.successfulProjects >= 5) {
    badges.push({ name: 'Experienced Leader', icon: '💼', color: 'blue' });
  } else if (reputation.successfulProjects >= 1) {
    badges.push({ name: 'Project Founder', icon: '🎯', color: 'green' });
  }

  if (totalInvestment >= 1000000) {
    badges.push({ name: 'Million Dollar Founder', icon: '💰', color: 'gold' });
  } else if (totalInvestment >= 100000) {
    badges.push({ name: 'Six Figure Founder', icon: '💵', color: 'silver' });
  }

  if (reputation.reviews.length >= 50) {
    badges.push({ name: 'Highly Reviewed', icon: '⭐', color: 'yellow' });
  }

  return badges;
}

async function calculateRanking(score) {
  const usersWithHigherScore = await User.countDocuments({
    'reputation.score': { $gt: score },
    isActive: true,
    isBanned: false
  });
  
  return usersWithHigherScore + 1;
}

function calculateAverageCompletionTime(projects) {
  const completedProjects = projects.filter(p => p.status === 'completed' && p.timeline?.startDate);
  if (completedProjects.length === 0) return 0;

  const totalDays = completedProjects.reduce((sum, project) => {
    const start = new Date(project.timeline.startDate);
    const end = project.timeline.endDate ? new Date(project.timeline.endDate) : new Date();
    return sum + Math.ceil((end - start) / (1000 * 60 * 60 * 24));
  }, 0);

  return Math.round(totalDays / completedProjects.length);
}

function calculateRatingDistribution(reviews) {
  const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  reviews.forEach(review => {
    distribution[review.rating]++;
  });
  return distribution;
}

function calculateMonthlyProgress(reviews) {
  const monthlyData = {};
  const now = new Date();
  
  // Initialize last 12 months
  for (let i = 11; i >= 0; i--) {
    const month = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const monthKey = `${month.getFullYear()}-${month.getMonth() + 1}`;
    monthlyData[monthKey] = 0;
  }

  // Count reviews per month
  reviews.forEach(review => {
    const reviewDate = new Date(review.createdAt);
    const monthKey = `${reviewDate.getFullYear()}-${reviewDate.getMonth() + 1}`;
    if (monthlyData[monthKey] !== undefined) {
      monthlyData[monthKey]++;
    }
  });

  return Object.entries(monthlyData).map(([month, count]) => ({
    month,
    count
  }));
}

function calculateTopSkills(projects) {
  const skillCount = {};
  
  projects.forEach(project => {
    if (project.tags) {
      project.tags.forEach(tag => {
        skillCount[tag] = (skillCount[tag] || 0) + 1;
      });
    }
  });

  return Object.entries(skillCount)
    .sort(([,a], [,b]) => b - a)
    .slice(0, 10)
    .map(([skill, count]) => ({ skill, count }));
}

function calculateReputationTrend(reviews) {
  if (reviews.length === 0) return [];

  const sortedReviews = reviews.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  const trend = [];
  let cumulativeRating = 0;

  sortedReviews.forEach((review, index) => {
    cumulativeRating += review.rating;
    trend.push({
      date: review.createdAt,
      averageRating: cumulativeRating / (index + 1),
      totalReviews: index + 1
    });
  });

  return trend;
}

module.exports = router;
