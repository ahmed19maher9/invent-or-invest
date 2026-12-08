// Test utility for role hierarchy validation
export const testRoleHierarchy = () => {
  const mockProject = {
    requiredRoles: [
      { role: 'CEO', isFilled: true },
      { role: 'CTO', isFilled: true },
      { role: 'Tech Lead', isFilled: true },
      { role: 'Senior Developer', isFilled: false },
      { role: 'Junior Developer', isFilled: false },
    ]
  };

  const testCases = [
    { role: 'CTO', shouldPass: true, description: 'CTO requires CEO (filled)' },
    { role: 'Tech Lead', shouldPass: true, description: 'Tech Lead requires CTO (filled)' },
    { role: 'Senior Developer', shouldPass: true, description: 'Senior Developer requires Tech Lead (filled)' },
    { role: 'Junior Developer', shouldPass: false, description: 'Junior Developer requires Senior Developer (not filled)' },
    { role: 'Mentor', shouldPass: true, description: 'Mentor has no dependencies' },
    { role: 'CFO', shouldPass: true, description: 'CFO requires CEO (filled)' },
    { role: 'VP of Finance', shouldPass: false, description: 'VP of Finance requires CFO (not filled)' },
  ];

  return testCases;
};

// Helper function to check if a role can be hired
export const canHireRole = (project, targetRole) => {
  // This would be the same logic as in ProjectContext
  const roleDependencies = {
    'CTO': 'CEO',
    'CFO': 'CEO',
    'COO': 'CEO',
    'CMO': 'CEO',
    'CPO': 'CEO',
    'CHRO': 'CEO',
    'CISO': 'CEO',
    'VP of Engineering': 'CTO',
    'Head of Product': 'CPO',
    'Head of Design': 'CPO',
    'VP of Sales': 'CMO',
    'VP of Marketing': 'CMO',
    'VP of Finance': 'CFO',
    'Tech Lead': 'VP of Engineering',
    'Architect': 'Tech Lead',
    'Senior Product Manager': 'Head of Product',
    'Design Director': 'Head of Product',
    'Sales Manager': 'VP of Sales',
    'Marketing Manager': 'VP of Marketing',
    'Finance Manager': 'VP of Finance',
    'Senior Developer': 'Tech Lead',
    'Senior Frontend Developer': 'Tech Lead',
    'Senior Backend Developer': 'Tech Lead',
    'Senior Mobile Developer': 'Tech Lead',
    'Senior DevOps Engineer': 'Tech Lead',
    'Senior Designer': 'Design Director',
    'Senior UX Designer': 'Design Director',
    'Senior UI Designer': 'Design Director',
    'Product Manager': 'Senior Product Manager',
    'Senior Marketer': 'Marketing Manager',
    'Senior Sales': 'Sales Manager',
    'Senior Financial Analyst': 'Finance Manager',
    'Mid-level Developer': 'Senior Developer',
    'Mid-level Frontend Developer': 'Senior Frontend Developer',
    'Mid-level Backend Developer': 'Senior Backend Developer',
    'Mid-level Mobile Developer': 'Senior Mobile Developer',
    'Mid-level Designer': 'Senior Designer',
    'Mid-level UX Designer': 'Senior UX Designer',
    'Mid-level UI Designer': 'Senior UI Designer',
    'Marketer': 'Senior Marketer',
    'Sales': 'Senior Sales',
    'Business Analyst': 'Finance Manager',
    'Junior Developer': 'Mid-level Developer',
    'Junior Frontend Developer': 'Mid-level Frontend Developer',
    'Junior Backend Developer': 'Mid-level Backend Developer',
    'Junior Mobile Developer': 'Mid-level Mobile Developer',
    'Junior Designer': 'Mid-level Designer',
    'QA Engineer': 'Tech Lead',
    'Technical Writer': 'Senior Product Manager',
    'Accountant': 'Finance Manager',
    'Legal Counsel': 'CEO',
    'Consultant': 'CEO',
    'Advisor': 'CEO',
    'Data Scientist': 'Tech Lead',
    'DevOps Engineer': 'Tech Lead',
    'Project Manager': 'Tech Lead',
    'UX Designer': 'Design Director',
    'UI Designer': 'Design Director',
    'Developer': 'Tech Lead',
    'Designer': 'Design Director',
    'Full Stack Developer': 'Tech Lead',
    'Backend Developer': 'Tech Lead',
    'Frontend Developer': 'Tech Lead',
    'Mobile Developer': 'Tech Lead',
    'Financial Analyst': 'Finance Manager',
  };

  const flexibleRoles = ['Mentor', 'Consultant', 'Advisor'];
  if (flexibleRoles.includes(targetRole)) {
    return { allowed: true };
  }

  if (targetRole === 'Project Manager') {
    const hasSeniorRole = project.requiredRoles.some(role => 
      role.isFilled && (
        role.role.includes('Senior') ||
        role.role.includes('Manager') ||
        role.role.includes('Lead') ||
        role.role.includes('Director') ||
        role.role.includes('VP') ||
        role.role.includes('CTO') ||
        role.role.includes('CFO') ||
        role.role.includes('CMO') ||
        role.role.includes('CPO') ||
        role.role.includes('COO')
      )
    );
    return hasSeniorRole ? { allowed: true } : { allowed: false, requiredRole: 'any senior role' };
  }

  const requiredParent = roleDependencies[targetRole];
  if (!requiredParent) return { allowed: true };

  const isParentFilled = project.requiredRoles.some(r => r.role === requiredParent && r.isFilled);
  
  return isParentFilled ? { allowed: true } : { allowed: false, requiredRole: requiredParent };
};
