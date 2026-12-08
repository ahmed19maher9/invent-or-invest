const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Project = require('../models/Project');
const CommitmentLetter = require('../models/CommitmentLetter');

// Sample users data
const sampleUsers = [
  {
    firstName: 'John',
    lastName: 'Anderson',
    email: 'john.anderson@techcorp.com',
    password: '123456',
    role: 'Admin', // Changed from 'CEO' to 'Admin'
    bio: 'Experienced technology executive with 15+ years in startup leadership and venture capital.',
    skills: ['Leadership', 'Strategic Planning', 'Fundraising', 'Product Management'],
    experience: { years: 15, level: 'Executive' },
    location: { country: 'USA', city: 'San Francisco' },
    portfolio: {
      website: 'https://johnanderson.tech',
      linkedin: 'https://linkedin.com/in/johnanderson',
      github: 'https://github.com/johnanderson'
    },
    isVerified: true,
    verificationStatus: 'verified',
    reputation: {
      score: 85,
      successfulProjects: 8,
      totalProjects: 10
    }
  },
  {
    firstName: 'Sarah',
    lastName: 'Chen',
    email: 'sarah.chen@innovate.io',
    password: '123456',
    role: 'CTO',
    bio: 'Full-stack developer and AI specialist passionate about building scalable solutions.',
    skills: ['JavaScript', 'Python', 'Machine Learning', 'Cloud Architecture', 'DevOps'],
    experience: { years: 8, level: 'Senior' },
    location: { country: 'USA', city: 'Seattle' },
    portfolio: {
      website: 'https://sarahchen.dev',
      linkedin: 'https://linkedin.com/in/sarahchen',
      github: 'https://github.com/sarahchen'
    },
    isVerified: true,
    verificationStatus: 'verified',
    reputation: {
      score: 92,
      successfulProjects: 12,
      totalProjects: 13
    }
  },
  {
    firstName: 'Michael',
    lastName: 'Rodriguez',
    email: 'michael.rodriguez@capital.com',
    password: '123456',
    role: 'Investor',
    bio: 'Angel investor focusing on early-stage tech startups with sustainable business models.',
    skills: ['Financial Analysis', 'Due Diligence', 'M&A', 'Portfolio Management'],
    experience: { years: 12, level: 'Expert' },
    location: { country: 'USA', city: 'New York' },
    portfolio: {
      website: 'https://rodriguezcapital.com',
      linkedin: 'https://linkedin.com/in/michaelrodriguez'
    },
    isVerified: true,
    verificationStatus: 'verified',
    reputation: {
      score: 78,
      successfulProjects: 15,
      totalProjects: 20
    }
  },
  {
    firstName: 'Emily',
    lastName: 'Watson',
    email: 'emily.watson@design.studio',
    password: '123456',
    role: 'UX Designer',
    bio: 'User experience designer creating intuitive and beautiful digital products.',
    skills: ['UI/UX Design', 'Figma', 'User Research', 'Prototyping', 'Design Systems'],
    experience: { years: 6, level: 'Senior' },
    location: { country: 'UK', city: 'London' },
    portfolio: {
      website: 'https://emilywatson.design',
      linkedin: 'https://linkedin.com/in/emilywatson',
      github: 'https://github.com/emilywatson'
    },
    isVerified: true,
    verificationStatus: 'verified',
    reputation: {
      score: 88,
      successfulProjects: 9,
      totalProjects: 10
    }
  },
  {
    firstName: 'David',
    lastName: 'Kim',
    email: 'david.kim@mobile.dev',
    password: '123456',
    role: 'Mobile Developer',
    bio: 'iOS and Android developer specializing in cross-platform applications.',
    skills: ['React Native', 'Flutter', 'Swift', 'Kotlin', 'Mobile UI'],
    experience: { years: 5, level: 'Mid-level' },
    location: { country: 'South Korea', city: 'Seoul' },
    portfolio: {
      website: 'https://davidkim.dev',
      linkedin: 'https://linkedin.com/in/davidkim',
      github: 'https://github.com/davidkim'
    },
    isVerified: true,
    verificationStatus: 'verified',
    reputation: {
      score: 75,
      successfulProjects: 6,
      totalProjects: 7
    }
  },
  {
    firstName: 'Lisa',
    lastName: 'Thompson',
    email: 'lisa.thompson@market.pro',
    password: '123456',
    role: 'Marketer',
    bio: 'Digital marketing expert with focus on growth hacking and content strategy.',
    skills: ['SEO', 'Content Marketing', 'Social Media', 'Analytics', 'Growth Hacking'],
    experience: { years: 7, level: 'Senior' },
    location: { country: 'Canada', city: 'Toronto' },
    portfolio: {
      website: 'https://lisathompson.marketing',
      linkedin: 'https://linkedin.com/in/lisathompson'
    },
    isVerified: true,
    verificationStatus: 'verified',
    reputation: {
      score: 82,
      successfulProjects: 11,
      totalProjects: 12
    }
  },
  {
    firstName: 'James',
    lastName: 'Wilson',
    email: 'james.wilson@legal.advisors',
    password: '123456',
    role: 'Legal Counsel',
    bio: 'Corporate lawyer specializing in startup law, contracts, and intellectual property.',
    skills: ['Contract Law', 'Corporate Law', 'IP Law', 'Compliance', 'Due Diligence'],
    experience: { years: 10, level: 'Expert' },
    location: { country: 'USA', city: 'Boston' },
    portfolio: {
      website: 'https://wilsonlegal.com',
      linkedin: 'https://linkedin.com/in/jameswilson'
    },
    isVerified: true,
    verificationStatus: 'verified',
    reputation: {
      score: 90,
      successfulProjects: 18,
      totalProjects: 20
    }
  },
  {
    firstName: 'Anna',
    lastName: 'Müller',
    email: 'anna.muller@data.science',
    password: '123456',
    role: 'Data Scientist',
    bio: 'Data scientist and machine learning engineer passionate about predictive analytics.',
    skills: ['Python', 'R', 'TensorFlow', 'Statistics', 'Data Visualization'],
    experience: { years: 4, level: 'Mid-level' },
    location: { country: 'Germany', city: 'Berlin' },
    portfolio: {
      website: 'https://annamuller.science',
      linkedin: 'https://linkedin.com/in/annamuller',
      github: 'https://github.com/annamuller'
    },
    isVerified: true,
    verificationStatus: 'verified',
    reputation: {
      score: 79,
      successfulProjects: 5,
      totalProjects: 6
    }
  },
  {
    firstName: 'Robert',
    lastName: 'Taylor',
    email: 'robert.taylor@blockchain.tech',
    password: '123456',
    role: 'Full Stack Developer',
    bio: 'Blockchain developer specializing in DeFi and smart contract development.',
    skills: ['Solidity', 'Web3.js', 'Ethereum', 'Smart Contracts', 'Cryptography'],
    experience: { years: 3, level: 'Mid-level' },
    location: { country: 'Switzerland', city: 'Zurich' },
    portfolio: {
      website: 'https://roberttaylor.crypto',
      linkedin: 'https://linkedin.com/in/roberttaylor',
      github: 'https://github.com/roberttaylor'
    },
    isVerified: true,
    verificationStatus: 'verified',
    reputation: {
      score: 73,
      successfulProjects: 4,
      totalProjects: 5
    }
  },
  {
    firstName: 'Maria',
    lastName: 'Garcia',
    email: 'maria.garcia@pm.express',
    password: '123456',
    role: 'Project Manager',
    bio: 'Agile project manager with experience in coordinating cross-functional teams.',
    skills: ['Agile', 'Scrum', 'Team Leadership', 'Risk Management', 'JIRA'],
    experience: { years: 6, level: 'Senior' },
    location: { country: 'Spain', city: 'Barcelona' },
    portfolio: {
      website: 'https://mariagarcia.pm',
      linkedin: 'https://linkedin.com/in/mariagarcia'
    },
    isVerified: true,
    verificationStatus: 'verified',
    reputation: {
      score: 86,
      successfulProjects: 14,
      totalProjects: 15
    }
  }
];

// Sample projects data
const sampleProjects = [
  {
    title: 'AI-Powered Healthcare Assistant',
    description: 'An intelligent healthcare platform that uses AI to provide personalized medical advice, appointment scheduling, and symptom analysis. The system will integrate with electronic health records and provide real-time health monitoring through wearable devices.',
    shortDescription: 'AI-driven personal healthcare assistant with symptom analysis and appointment management.',
    category: 'Healthcare',
    status: 'open',
    requiredRoles: [
      {
        role: 'AI/ML Engineer',
        sharePercentage: 15,
        description: 'Develop machine learning models for symptom analysis and prediction',
        requirements: ['Experience with medical AI', 'Python expertise', 'TensorFlow/PyTorch'],
        isFilled: false
      },
      {
        role: 'Mobile Developer',
        sharePercentage: 10,
        description: 'Create cross-platform mobile application for patient interaction',
        requirements: ['React Native experience', 'Healthcare app development', 'UI/UX understanding'],
        isFilled: false
      },
      {
        role: 'Backend Developer',
        sharePercentage: 12,
        description: 'Build scalable API and database infrastructure',
        requirements: ['Node.js expertise', 'PostgreSQL', 'HIPAA compliance'],
        isFilled: false
      },
      {
        role: 'UX Designer',
        sharePercentage: 8,
        description: 'Design intuitive user interfaces for patients and doctors',
        requirements: ['Healthcare UI design', 'Accessibility standards', 'User research'],
        isFilled: false
      }
    ],
    investment: {
      required: 500000,
      raised: 125000,
      currency: 'USD'
    },
    timeline: {
      startDate: new Date('2024-06-01'),
      endDate: new Date('2025-12-31'),
      milestones: [
        {
          title: 'MVP Development',
          description: 'Complete minimum viable product with core features',
          dueDate: new Date('2024-09-30'),
          completed: false
        },
        {
          title: 'Beta Testing',
          description: 'Launch beta version with select medical partners',
          dueDate: new Date('2024-12-31'),
          completed: false
        },
        {
          title: 'FDA Approval Process',
          description: 'Submit for regulatory approval',
          dueDate: new Date('2025-06-30'),
          completed: false
        }
      ]
    },
    tags: ['AI', 'Healthcare', 'Mobile App', 'Machine Learning', 'Medical Tech'],
    visibility: 'public',
    featured: true,
    priority: 'high',
    location: 'Remote',
    remote: true
  },
  {
    title: 'Sustainable E-Commerce Platform',
    description: 'An eco-friendly marketplace connecting sustainable product manufacturers with conscious consumers. Features carbon footprint tracking, eco-certifications, and a rewards system for sustainable purchasing decisions.',
    shortDescription: 'Green marketplace for sustainable products with carbon tracking.',
    category: 'E-commerce',
    status: 'open',
    requiredRoles: [
      {
        role: 'Full Stack Developer',
        sharePercentage: 18,
        description: 'Lead development of the e-commerce platform',
        requirements: ['React/Next.js', 'Node.js', 'Payment integration', 'E-commerce experience'],
        isFilled: false
      },
      {
        role: 'Marketing Specialist',
        sharePercentage: 10,
        description: 'Develop and execute marketing strategy for sustainable brands',
        requirements: ['Digital marketing', 'Content creation', 'SEO/SEM', 'Brand partnerships'],
        isFilled: false
      },
      {
        role: 'UI/UX Designer',
        sharePercentage: 8,
        description: 'Create engaging and intuitive shopping experience',
        requirements: ['E-commerce design', 'Mobile-first approach', 'Conversion optimization'],
        isFilled: false
      }
    ],
    investment: {
      required: 250000,
      raised: 75000,
      currency: 'USD'
    },
    timeline: {
      startDate: new Date('2024-07-01'),
      endDate: new Date('2025-06-30'),
      milestones: [
        {
          title: 'Platform Launch',
          description: 'Launch basic marketplace functionality',
          dueDate: new Date('2024-10-31'),
          completed: false
        },
        {
          title: 'Mobile App Release',
          description: 'Release iOS and Android applications',
          dueDate: new Date('2025-01-31'),
          completed: false
        },
        {
          title: 'International Expansion',
          description: 'Expand to European markets',
          dueDate: new Date('2025-04-30'),
          completed: false
        }
      ]
    },
    tags: ['E-commerce', 'Sustainability', 'Green Tech', 'Marketplace', 'Environment'],
    visibility: 'public',
    featured: true,
    priority: 'medium',
    location: 'Remote',
    remote: true
  },
  {
    title: 'Blockchain Supply Chain Solution',
    description: 'A decentralized supply chain management system using blockchain technology to ensure transparency, traceability, and authenticity of products from manufacturer to end consumer.',
    shortDescription: 'Blockchain-based supply chain transparency and authenticity platform.',
    category: 'Blockchain',
    status: 'in_progress',
    requiredRoles: [
      {
        role: 'Blockchain Developer',
        sharePercentage: 20,
        description: 'Develop smart contracts and blockchain infrastructure',
        requirements: ['Solidity expertise', 'Ethereum development', 'DeFi knowledge'],
        isFilled: false
      },
      {
        role: 'Backend Developer',
        sharePercentage: 12,
        description: 'Build API and integration layer for existing systems',
        requirements: ['Node.js', 'Database design', 'API development'],
        isFilled: false
      },
      {
        role: 'Frontend Developer',
        sharePercentage: 10,
        description: 'Create dashboard for supply chain visualization',
        requirements: ['React', 'D3.js', 'Data visualization'],
        isFilled: false
      }
    ],
    investment: {
      required: 750000,
      raised: 300000,
      currency: 'USD'
    },
    timeline: {
      startDate: new Date('2024-05-01'),
      endDate: new Date('2025-09-30'),
      milestones: [
        {
          title: 'Smart Contract Development',
          description: 'Complete core blockchain functionality',
          dueDate: new Date('2024-08-31'),
          completed: true
        },
        {
          title: 'Pilot Program',
          description: 'Launch with 3 manufacturing partners',
          dueDate: new Date('2024-11-30'),
          completed: false
        },
        {
          title: 'Full Platform Launch',
          description: 'Public launch of complete platform',
          dueDate: new Date('2025-02-28'),
          completed: false
        }
      ]
    },
    tags: ['Blockchain', 'Supply Chain', 'Smart Contracts', 'Transparency', 'IoT'],
    visibility: 'public',
    featured: false,
    priority: 'high',
    location: 'Remote',
    remote: true
  },
  {
    title: 'EdTech Virtual Reality Classroom',
    description: 'An immersive VR education platform that enables students to attend virtual classes, conduct science experiments in 3D environments, and collaborate with peers globally in virtual spaces.',
    shortDescription: 'VR platform for immersive education and virtual classrooms.',
    category: 'Education',
    status: 'open',
    requiredRoles: [
      {
        role: 'VR/AR Developer',
        sharePercentage: 22,
        description: 'Lead VR application development and 3D environment creation',
        requirements: ['Unity3D', 'C#', 'VR development', '3D modeling'],
        isFilled: false
      },
      {
        role: 'Backend Developer',
        sharePercentage: 12,
        description: 'Build multiplayer infrastructure and data management',
        requirements: ['WebRTC', 'Socket.io', 'Cloud infrastructure', 'Real-time systems'],
        isFilled: false
      },
      {
        role: 'Educational Content Designer',
        sharePercentage: 10,
        description: 'Create engaging educational content for VR environment',
        requirements: ['Curriculum development', 'Educational technology', 'Content creation'],
        isFilled: false
      },
      {
        role: 'QA Engineer',
        sharePercentage: 6,
        description: 'Ensure quality and performance across VR platforms',
        requirements: ['VR testing', 'Performance optimization', 'Cross-platform testing'],
        isFilled: false
      }
    ],
    investment: {
      required: 600000,
      raised: 150000,
      currency: 'USD'
    },
    timeline: {
      startDate: new Date('2024-08-01'),
      endDate: new Date('2026-03-31'),
      milestones: [
        {
          title: 'VR Prototype',
          description: 'Complete basic VR classroom environment',
          dueDate: new Date('2024-12-31'),
          completed: false
        },
        {
          title: 'Content Library',
          description: 'Develop 50+ educational VR experiences',
          dueDate: new Date('2025-06-30'),
          completed: false
        },
        {
          title: 'School Partnerships',
          description: 'Partner with 100+ educational institutions',
          dueDate: new Date('2025-12-31'),
          completed: false
        }
      ]
    },
    tags: ['VR', 'Education', 'EdTech', 'Virtual Reality', 'Gaming'],
    visibility: 'public',
    featured: true,
    priority: 'high',
    location: 'Remote',
    remote: true
  },
  {
    title: 'Smart City IoT Platform',
    description: 'Comprehensive IoT platform for smart city management including traffic monitoring, waste management, energy optimization, and public safety systems with real-time analytics dashboard.',
    shortDescription: 'IoT platform for integrated smart city management and optimization.',
    category: 'IoT',
    status: 'open',
    requiredRoles: [
      {
        role: 'IoT Engineer',
        sharePercentage: 18,
        description: 'Design and implement IoT sensor networks and communication protocols',
        requirements: ['IoT protocols', 'Embedded systems', 'MQTT', 'Sensor integration'],
        isFilled: false
      },
      {
        role: 'Data Engineer',
        sharePercentage: 15,
        description: 'Build data pipeline and analytics infrastructure',
        requirements: ['Big data technologies', 'Real-time analytics', 'Data visualization'],
        isFilled: false
      },
      {
        role: 'Full Stack Developer',
        sharePercentage: 12,
        description: 'Develop dashboard and management interface',
        requirements: ['React', 'Node.js', 'Real-time dashboards', 'API design'],
        isFilled: false
      },
      {
        role: 'DevOps Engineer',
        sharePercentage: 8,
        description: 'Set up cloud infrastructure and deployment pipeline',
        requirements: ['AWS/Azure', 'Kubernetes', 'CI/CD', 'Monitoring'],
        isFilled: false
      }
    ],
    investment: {
      required: 1200000,
      raised: 400000,
      currency: 'USD'
    },
    timeline: {
      startDate: new Date('2024-06-15'),
      endDate: new Date('2026-12-31'),
      milestones: [
        {
          title: 'Pilot City Launch',
          description: 'Deploy in first partner city',
          dueDate: new Date('2025-03-31'),
          completed: false
        },
        {
          title: 'Platform Optimization',
          description: 'Scale to handle 1M+ sensors',
          dueDate: new Date('2025-09-30'),
          completed: false
        },
        {
          title: 'Multi-City Expansion',
          description: 'Expand to 10+ cities globally',
          dueDate: new Date('2026-06-30'),
          completed: false
        }
      ]
    },
    tags: ['IoT', 'Smart City', 'Big Data', 'Analytics', 'Infrastructure'],
    visibility: 'public',
    featured: false,
    priority: 'medium',
    location: 'Remote',
    remote: true
  }
];

// Sample commitment letters data
const sampleCommitmentLetters = [
  {
    role: 'Lead Developer',
    sharePercentage: 15,
    terms: 'The developer commits to delivering a fully functional, tested, and documented codebase within the agreed timeline. All code will follow industry best practices and be maintainable.',
    conditions: [
      'Weekly progress reports must be submitted',
      'Code must pass all automated tests',
      'Documentation must be kept up to date',
      'Availability for team meetings and code reviews'
    ],
    responsibilities: [
      'Lead the technical development team',
      'Architect the overall system design',
      'Write clean, maintainable code',
      'Mentor junior developers',
      'Ensure code quality and security standards'
    ],
    deliverables: [
      {
        title: 'System Architecture Document',
        description: 'Complete technical architecture and system design documentation',
        dueDate: new Date('2024-07-15'),
        completed: false
      },
      {
        title: 'Core API Development',
        description: 'RESTful API with full CRUD operations and authentication',
        dueDate: new Date('2024-09-30'),
        completed: false
      },
      {
        title: 'Database Implementation',
        description: 'Complete database schema, migrations, and optimization',
        dueDate: new Date('2024-10-15'),
        completed: false
      },
      {
        title: 'Testing Suite',
        description: 'Comprehensive unit and integration tests with 90%+ coverage',
        dueDate: new Date('2024-11-30'),
        completed: false
      }
    ],
    legal: {
      jurisdiction: 'Delaware, USA',
      governingLaw: 'United States Law',
      disputeResolution: 'Arbitration',
      confidentialityClause: 'All project information remains confidential during and after engagement',
      ipOwnership: 'All IP created during the project belongs to the company'
    }
  },
  {
    role: 'UX/UI Designer',
    sharePercentage: 10,
    terms: 'The designer will create a complete user experience including wireframes, mockups, prototypes, and final design assets. The design will be user-centered, accessible, and aligned with brand guidelines.',
    conditions: [
      'User research must be conducted and documented',
      'Designs must be responsive across all devices',
      'Accessibility standards (WCAG 2.1) must be met',
      'Regular design reviews with stakeholders'
    ],
    responsibilities: [
      'Conduct user research and analysis',
      'Create wireframes and user flows',
      'Design high-fidelity mockups and prototypes',
      'Develop design system and component library',
      'Collaborate with developers on implementation'
    ],
    deliverables: [
      {
        title: 'User Research Report',
        description: 'Comprehensive user analysis and persona documentation',
        dueDate: new Date('2024-07-30'),
        completed: false
      },
      {
        title: 'Wireframe Set',
        description: 'Complete wireframes for all user flows and screens',
        dueDate: new Date('2024-08-15'),
        completed: false
      },
      {
        title: 'Design System',
        description: 'Complete design system with components, colors, typography',
        dueDate: new Date('2024-09-15'),
        completed: false
      },
      {
        title: 'High-Fidelity Mockups',
        description: 'Final design mockups for all screens and states',
        dueDate: new Date('2024-10-30'),
        completed: false
      }
    ],
    legal: {
      jurisdiction: 'California, USA',
      governingLaw: 'United States Law',
      disputeResolution: 'Mediation then Arbitration',
      confidentialityClause: 'All designs and research data remain confidential',
      ipOwnership: 'All design assets and IP rights transfer to the company upon completion'
    }
  },
  {
    role: 'Marketing Manager',
    sharePercentage: 12,
    terms: 'The marketing manager will develop and execute a comprehensive marketing strategy including branding, digital marketing, content creation, and growth hacking initiatives to achieve user acquisition targets.',
    conditions: [
      'Monthly marketing performance reports required',
      'Budget adherence within 5% variance',
      'Compliance with all advertising regulations',
      'Regular strategy meetings with leadership team'
    ],
    responsibilities: [
      'Develop comprehensive marketing strategy',
      'Manage digital marketing campaigns',
      'Create and execute content strategy',
      'Analyze marketing metrics and optimize campaigns',
      'Build brand awareness and reputation'
    ],
    deliverables: [
      {
        title: 'Marketing Strategy Document',
        description: 'Complete 12-month marketing strategy with budget allocation',
        dueDate: new Date('2024-07-20'),
        completed: false
      },
      {
        title: 'Brand Guidelines',
        description: 'Complete brand identity guidelines and messaging framework',
        dueDate: new Date('2024-08-10'),
        completed: false
      },
      {
        title: 'Launch Campaign',
        description: 'Multi-channel marketing campaign for product launch',
        dueDate: new Date('2024-09-01'),
        completed: false
      },
      {
        title: 'Growth Marketing System',
        description: 'Automated marketing funnel and lead generation system',
        dueDate: new Date('2024-11-15'),
        completed: false
      }
    ],
    legal: {
      jurisdiction: 'New York, USA',
      governingLaw: 'United States Law',
      disputeResolution: 'Litigation in New York courts',
      confidentialityClause: 'Marketing strategies and performance data remain confidential',
      ipOwnership: 'All marketing materials and strategies become company property'
    }
  }
];

async function seedDatabase() {
  try {
    // Clear existing data
    await User.deleteMany({});
    await Project.deleteMany({});
    await CommitmentLetter.deleteMany({});
    
    console.log('Cleared existing data');
    
    // Create users
    const createdUsers = [];
    for (const userData of sampleUsers) {
      const user = new User(userData);
      await user.save();
      createdUsers.push(user);
      console.log(`Created user: ${user.firstName} ${user.lastName} (${user.role})`);
    }
    
    // Create projects
    const createdProjects = [];
    for (let i = 0; i < sampleProjects.length; i++) {
      const projectData = { ...sampleProjects[i] };
      // Assign a creator from users
      projectData.creator = createdUsers[i % createdUsers.length]._id;
      
      const project = new Project(projectData);
      await project.save();
      createdProjects.push(project);
      console.log(`Created project: ${project.title}`);
    }
    
    // Create commitment letters
    for (let i = 0; i < sampleCommitmentLetters.length; i++) {
      const letterData = { ...sampleCommitmentLetters[i] };
      // Assign project and user
      letterData.project = createdProjects[i % createdProjects.length]._id;
      letterData.user = createdUsers[(i + 1) % createdUsers.length]._id;
      letterData.issuedBy = createdUsers[0]._id; // First user issues all letters
      
      const letter = new CommitmentLetter(letterData);
      await letter.save();
      console.log(`Created commitment letter for: ${letter.role}`);
    }
    
    // Add some reviews to users
    const reviews = [
      {
        projectId: createdProjects[0]._id,
        rating: 5,
        comment: 'Excellent work! Delivered on time and exceeded expectations.',
        reviewer: createdUsers[1]._id
      },
      {
        projectId: createdProjects[1]._id,
        rating: 4,
        comment: 'Good collaboration, minor delays but quality work.',
        reviewer: createdUsers[2]._id
      },
      {
        projectId: createdProjects[2]._id,
        rating: 5,
        comment: 'Outstanding technical skills and problem-solving abilities.',
        reviewer: createdUsers[3]._id
      }
    ];
    
    // Add reviews to some users
    for (let i = 0; i < Math.min(reviews.length, createdUsers.length); i++) {
      createdUsers[i].reputation.reviews.push(reviews[i]);
      await createdUsers[i].save();
    }
    
    // Add some investors to projects
    const investors = [
      {
        user: createdUsers[2]._id, // Michael Rodriguez (Investor)
        amount: 50000,
        sharePercentage: 5
      },
      {
        user: createdUsers[2]._id,
        amount: 75000,
        sharePercentage: 8
      }
    ];
    
    createdProjects[0].investment.investors.push(investors[0]);
    createdProjects[1].investment.investors.push(investors[1]);
    await createdProjects[0].save();
    await createdProjects[1].save();
    
    console.log('\n✅ Sample data populated successfully!');
    console.log(`📊 Created ${createdUsers.length} users`);
    console.log(`🚀 Created ${createdProjects.length} projects`);
    console.log(`📄 Created ${sampleCommitmentLetters.length} commitment letters`);
    
  } catch (error) {
    console.error('❌ Error seeding database:', error);
  }
}

module.exports = seedDatabase;
