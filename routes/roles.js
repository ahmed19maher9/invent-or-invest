const express = require('express');
const router = express.Router();

// @route   GET /api/roles
// @desc    Get all available professional roles
router.get('/', async (req, res) => {
  try {
    const roles = {
      executive: [
        { value: 'Creator', label: 'Project Creator', description: 'Creates and manages projects on the platform' },
        { value: 'CTO', label: 'Chief Technology Officer', description: 'Oversees technology development and IT strategy' },
        { value: 'CFO', label: 'Chief Financial Officer', description: 'Manages financial planning and risk management' },
        { value: 'COO', label: 'Chief Operating Officer', description: 'Handles day-to-day operations and business processes' },
        { value: 'CMO', label: 'Chief Marketing Officer', description: 'Leads marketing strategy and brand development' },
        { value: 'CPO', label: 'Chief Product Officer', description: 'Oversees product development and strategy' },
        { value: 'CHRO', label: 'Chief Human Resources Officer', description: 'Manages human resources and talent acquisition' },
        { value: 'CISO', label: 'Chief Information Security Officer', description: 'Responsible for information security and data protection' }
      ],
      technical: [
        { value: 'Full Stack Developer', label: 'Full Stack Developer', description: 'Develops both frontend and backend applications' },
        { value: 'Backend Developer', label: 'Backend Developer', description: 'Specializes in server-side development and databases' },
        { value: 'Frontend Developer', label: 'Frontend Developer', description: 'Focuses on user interface and client-side development' },
        { value: 'Mobile Developer', label: 'Mobile Developer', description: 'Creates applications for iOS and Android platforms' },
        { value: 'DevOps Engineer', label: 'DevOps Engineer', description: 'Manages deployment pipelines and infrastructure' },
        { value: 'QA Engineer', label: 'QA Engineer', description: 'Ensures software quality through testing and automation' },
        { value: 'Data Scientist', label: 'Data Scientist', description: 'Analyzes data and builds machine learning models' },
        { value: 'Technical Writer', label: 'Technical Writer', description: 'Creates technical documentation and guides' }
      ],
      design: [
        { value: 'Designer', label: 'Designer', description: 'Creates visual designs and user experiences' },
        { value: 'UX Designer', label: 'UX Designer', description: 'Focuses on user experience and usability' },
        { value: 'UI Designer', label: 'UI Designer', description: 'Specializes in user interface design and visual elements' }
      ],
      business: [
        { value: 'Inventor', label: 'Inventor', description: 'Creates new ideas and innovations' },
        { value: 'Investor', label: 'Investor', description: 'Provides funding and strategic guidance' },
        { value: 'Project Manager', label: 'Project Manager', description: 'Manages project timelines and team coordination' },
        { value: 'Product Manager', label: 'Product Manager', description: 'Defines product vision and manages product lifecycle' },
        { value: 'Business Analyst', label: 'Business Analyst', description: 'Analyzes business processes and requirements' },
        { value: 'Sales', label: 'Sales Professional', description: 'Drives revenue through customer acquisition' },
        { value: 'Marketer', label: 'Marketing Professional', description: 'Develops and executes marketing strategies' },
        { value: 'Accountant', label: 'Accountant', description: 'Manages financial records and accounting' },
        { value: 'Financial Analyst', label: 'Financial Analyst', description: 'Analyzes financial data and provides insights' }
      ],
      consulting: [
        { value: 'Consultant', label: 'Consultant', description: 'Provides expert advice and guidance' },
        { value: 'Advisor', label: 'Advisor', description: 'Offers strategic advice and mentorship' },
        { value: 'Mentor', label: 'Mentor', description: 'Guides and supports team members' },
        { value: 'Legal Counsel', label: 'Legal Counsel', description: 'Provides legal advice and compliance guidance' }
      ]
    };

    res.json(roles);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/roles/skills
// @desc    Get skills associated with each role
router.get('/skills', async (req, res) => {
  try {
    const roleSkills = {
      'Creator': ['Leadership', 'Project Management', 'Strategic Planning', 'Team Building', 'Communication'],
      'CTO': ['Technical Leadership', 'System Architecture', 'Cloud Computing', 'DevOps', 'Security'],
      'CFO': ['Financial Planning', 'Risk Management', 'Investment Strategy', 'Compliance', 'Financial Analysis'],
      'COO': ['Operations Management', 'Process Optimization', 'Supply Chain', 'Quality Control', 'Team Leadership'],
      'CMO': ['Marketing Strategy', 'Brand Management', 'Digital Marketing', 'Market Research', 'Content Strategy'],
      'CPO': ['Product Strategy', 'User Research', 'Product Development', 'Agile Methodology', 'Market Analysis'],
      'CHRO': ['Human Resources', 'Talent Acquisition', 'Performance Management', 'Training & Development', 'Compliance'],
      'CISO': ['Information Security', 'Risk Assessment', 'Compliance', 'Incident Response', 'Security Architecture'],
      'Full Stack Developer': ['JavaScript', 'React', 'Node.js', 'MongoDB', 'Express.js', 'HTML/CSS', 'Git'],
      'Backend Developer': ['Node.js', 'Python', 'Java', 'Databases', 'APIs', 'Cloud Services', 'Microservices'],
      'Frontend Developer': ['React', 'Vue.js', 'Angular', 'JavaScript', 'HTML/CSS', 'Responsive Design', 'UI/UX'],
      'Mobile Developer': ['React Native', 'Flutter', 'Swift', 'Kotlin', 'Mobile UI', 'App Store Deployment'],
      'DevOps Engineer': ['Docker', 'Kubernetes', 'CI/CD', 'AWS', 'Azure', 'Linux', 'Monitoring'],
      'QA Engineer': ['Testing', 'Automation', 'Selenium', 'Test Planning', 'Bug Tracking', 'Performance Testing'],
      'Data Scientist': ['Python', 'Machine Learning', 'Statistics', 'Data Visualization', 'SQL', 'Deep Learning'],
      'Technical Writer': ['Technical Writing', 'Documentation', 'API Documentation', 'User Guides', 'Markdown'],
      'Designer': ['Adobe Creative Suite', 'Figma', 'Sketch', 'Design Systems', 'Typography', 'Color Theory'],
      'UX Designer': ['User Research', 'Wireframing', 'Prototyping', 'Usability Testing', 'Information Architecture'],
      'UI Designer': ['Visual Design', 'Design Systems', 'Figma', 'Adobe XD', 'Typography', 'Color Theory'],
      'Inventor': ['Innovation', 'Research', 'Problem Solving', 'Prototyping', 'Patent Knowledge'],
      'Investor': ['Financial Analysis', 'Due Diligence', 'Portfolio Management', 'Risk Assessment', 'Negotiation'],
      'Project Manager': ['Project Management', 'Agile', 'Scrum', 'Team Leadership', 'Risk Management', 'Planning'],
      'Product Manager': ['Product Strategy', 'User Research', 'Roadmap Planning', 'Analytics', 'Stakeholder Management'],
      'Business Analyst': ['Requirements Analysis', 'Process Modeling', 'Data Analysis', 'Stakeholder Management'],
      'Sales': ['Sales Strategy', 'Negotiation', 'CRM', 'Lead Generation', 'Customer Relations'],
      'Marketer': ['Digital Marketing', 'SEO/SEM', 'Content Marketing', 'Social Media', 'Analytics'],
      'Accountant': ['Accounting', 'Financial Reporting', 'Tax Planning', 'Bookkeeping', 'Auditing'],
      'Financial Analyst': ['Financial Modeling', 'Excel', 'Valuation', 'Risk Analysis', 'Investment Analysis'],
      'Consultant': ['Problem Solving', 'Industry Knowledge', 'Presentation Skills', 'Client Management'],
      'Advisor': ['Strategic Thinking', 'Mentorship', 'Industry Expertise', 'Communication'],
      'Mentor': ['Leadership', 'Communication', 'Coaching', 'Industry Knowledge', 'Empathy'],
      'Legal Counsel': ['Contract Law', 'Compliance', 'Intellectual Property', 'Corporate Law', 'Negotiation']
    };

    res.json(roleSkills);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
