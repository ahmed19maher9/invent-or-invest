import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { useProject } from '../contexts/ProjectContext';
import { useAuth } from '../contexts/AuthContext';
import {
  UserIcon,
  MapPinIcon,
  CurrencyDollarIcon,
  CalendarIcon,
  BriefcaseIcon,
  StarIcon,
  ClockIcon,
  UserGroupIcon,
  DocumentTextIcon,
  CheckCircleIcon,
  XCircleIcon,
  ArrowLeftIcon,
  PlusIcon,
  XMarkIcon,
  PencilIcon,
  TrashIcon,
  ArrowsPointingOutIcon,
  ArrowsPointingInIcon
} from '@heroicons/react/24/outline';
import { ClipLoader } from 'react-spinners';
import RatingComponent from '../components/RatingComponent';

// Role hierarchy mapping (same as in ProjectContext)
const ROLE_DEPENDENCIES = {
  // C-Suite Level (Report to CEO)
  'CTO': 'CEO',
  'CFO': 'CEO',
  'COO': 'CEO',
  'CMO': 'CEO',
  'CPO': 'CEO',
  'CHRO': 'CEO',
  'CISO': 'CEO',

  // Senior Management Level
  'VP of Engineering': 'CTO',
  'Head of Product': 'CPO',
  'Head of Design': 'CPO',
  'VP of Sales': 'CMO',
  'VP of Marketing': 'CMO',
  'VP of Finance': 'CFO',

  // Team Lead Level
  'Tech Lead': 'VP of Engineering',
  'Architect': 'Tech Lead',
  'Senior Product Manager': 'Head of Product',
  'Design Director': 'Head of Design',
  'Sales Manager': 'VP of Sales',
  'Marketing Manager': 'VP of Marketing',
  'Finance Manager': 'VP of Finance',

  // Senior Individual Contributors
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

  // Mid-Level Contributors
  'Mid-level Developer': 'Senior Developer',
  'Mid-level Frontend Developer': 'Senior Frontend Developer',
  'Mid-level Backend Developer': 'Senior Backend Developer',
  'Mid-level Mobile Developer': 'Senior Mobile Developer',
  'Mid-level Designer': 'Mid-level Designer',
  'Mid-level UX Designer': 'Mid-level UX Designer',
  'Mid-level UI Designer': 'Mid-level UI Designer',
  'Marketer': 'Senior Marketer',
  'Sales': 'Senior Sales',
  'Business Analyst': 'Finance Manager',

  // Junior Level
  'Junior Developer': 'Mid-level Developer',
  'Junior Frontend Developer': 'Mid-level Frontend Developer',
  'Junior Backend Developer': 'Mid-level Backend Developer',
  'Junior Mobile Developer': 'Mid-level Mobile Developer',
  'Junior Designer': 'Mid-level Designer',

  // Support Roles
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

  // Generic roles (map to existing ones)
  'Developer': 'Tech Lead',
  'Designer': 'Design Director',
  'Full Stack Developer': 'Tech Lead',
  'Backend Developer': 'Tech Lead',
  'Frontend Developer': 'Tech Lead',
  'Mobile Developer': 'Tech Lead',
  'Financial Analyst': 'Finance Manager',
};

const ProjectDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { currentProject, fetchProject, applyToProject, withdrawApplication, acceptApplication, isLoading, updateProject, deleteProject } = useProject();

  const [showApplicationModal, setShowApplicationModal] = useState(false);
  const [selectedRoleIndex, setSelectedRoleIndex] = useState(null);
  const [applicationData, setApplicationData] = useState({
    coverLetter: '',
    proposedShare: 0
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [expandedNodes, setExpandedNodes] = useState(new Set(['CEO'])); // Start with CEO expanded
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    if (id) {
      fetchProject(id);
    }
  }, [id, fetchProject]);

  const getStatusColor = (status) => {
    switch (status) {
      case 'open':
        return 'bg-green-100 text-green-800';
      case 'in_progress':
        return 'bg-blue-100 text-blue-800';
      case 'completed':
        return 'bg-gray-100 text-gray-800';
      case 'cancelled':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getReputationColor = (score) => {
    if (score >= 80) return 'text-green-600';
    if (score >= 60) return 'text-yellow-600';
    if (score >= 40) return 'text-orange-600';
    return 'text-red-600';
  };

  const handleApplyForRole = (roleIndex) => {
    const role = currentProject.requiredRoles[roleIndex];
    setSelectedRoleIndex(parseInt(roleIndex));
    setApplicationData({
      coverLetter: '',
      proposedShare: parseFloat(role.sharePercentage)
    });
    setShowApplicationModal(true);
  };

  const handleSubmitApplication = async (e) => {
    e.preventDefault();
    
    if (!applicationData.coverLetter.trim()) {
      return;
    }

    
    setIsSubmitting(true);
    try {
      await applyToProject(currentProject._id, {
        roleIndex: parseInt(selectedRoleIndex),
        coverLetter: applicationData.coverLetter,
        proposedShare: parseFloat(applicationData.proposedShare)
      });
      
      setShowApplicationModal(false);
      setApplicationData({ coverLetter: '', proposedShare: 0 });
      setSelectedRoleIndex(null);
    } catch (error) {
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleWithdrawApplication = async (roleIndex) => {
    if (!window.confirm('Are you sure you want to withdraw your application?')) {
      return;
    }

    try {
      await withdrawApplication(currentProject._id, roleIndex);
    } catch (error) {
      console.error('Failed to withdraw application:', error);
    }
  };

  const handleAcceptApplication = async (roleIndex, applicantId) => {
    try {
      await acceptApplication(currentProject._id, {
        roleIndex,
        applicantId,
        sharePercentage: currentProject.requiredRoles[roleIndex].sharePercentage
      });
    } catch (error) {
      console.error('Failed to accept application:', error);
    }
  };

  const handleEditProject = () => {
    navigate(`/edit-project/${currentProject._id}`);
  };

  const handleDeleteProject = async () => {
    if (!window.confirm('Are you sure you want to delete this project? This action cannot be undone.')) {
      return;
    }

    try {
      await deleteProject(currentProject._id);
      navigate('/');
    } catch (error) {
      console.error('Failed to delete project:', error);
    }
  };

  const hasUserApplied = (role) => {
    const currentUserId = user?._id || user?.id;
    return role.appliedBy.some(app => (app.user?._id || app.user?.id || app.user) === currentUserId);
  };

  const getUserApplication = (role) => {
    const currentUserId = user?._id || user?.id;
    return role.appliedBy.find(app => (app.user?._id || app.user?.id || app.user) === currentUserId);
  };

  const isProjectCreator = () => {
    return (currentProject?.creator?._id || currentProject?.creator?.id) === (user?._id || user?.id);
  };

  // Build hierarchy tree from project roles
  const buildHierarchyTree = (roles) => {
    const roleMap = {};
    const tree = [];
    
    // Create a map of all roles
    roles.forEach((role, index) => {
      roleMap[role.role] = {
        ...role,
        index,
        children: []
      };
    });

    // Build the tree structure
    roles.forEach((role) => {
      const node = roleMap[role.role];
      const parentRole = ROLE_DEPENDENCIES[role.role];
      
      if (parentRole && roleMap[parentRole]) {
        roleMap[parentRole].children.push(node);
      } else {
        // This is a root node (CEO or roles without dependencies)
        tree.push(node);
      }
    });

    return tree;
  };

  // Check if a role can be recruited based on hierarchy
  const canRecruitRole = (role, allRoles) => {
    const parentRole = ROLE_DEPENDENCIES[role.role];
    if (!parentRole) return true; // No dependency required
    
    const parent = allRoles.find(r => r.role === parentRole);
    return parent && parent.isFilled;
  };

  // Get hierarchy level for styling
  const getHierarchyLevel = (role, level = 0) => {
    const parentRole = ROLE_DEPENDENCIES[role.role];
    if (!parentRole || level >= 5) return level;
    
    const parent = currentProject.requiredRoles.find(r => r.role === parentRole);
    if (parent && parent.isFilled) {
      return getHierarchyLevel(parent, level + 1);
    }
    return level;
  };

  // Build complete hierarchy tree for display in breadth-first order
  const buildHierarchyDisplayTree = () => {
    try {
      // Get all unique roles from ROLE_DEPENDENCIES
      const allRoles = new Set(Object.keys(ROLE_DEPENDENCIES));
      Object.values(ROLE_DEPENDENCIES).forEach(parent => allRoles.add(parent));
      
      // Build tree structure
      const tree = {};
      const levels = [];
      
      // Initialize all nodes
      allRoles.forEach(role => {
        tree[role] = {
          role,
          children: [],
          level: 0,
          isRoot: true
        };
      });
      
      // Build parent-child relationships and calculate levels
      Object.entries(ROLE_DEPENDENCIES).forEach(([child, parent]) => {
        if (tree[child] && tree[parent]) {
          tree[parent].children.push(tree[child]);
          tree[child].isRoot = false;
          tree[child].parent = parent;
        }
      });
      
      // Calculate levels using BFS
      const calculateLevels = () => {
        const queue = [];
        const visited = new Set();
        
        // Find root nodes and start BFS
        Object.values(tree).forEach(node => {
          if (node.isRoot || !tree[node.parent]) {
            node.level = 0;
            queue.push(node);
            visited.add(node.role);
          }
        });
        
        while (queue.length > 0) {
          const current = queue.shift();
          
          // Add to appropriate level
          if (!levels[current.level]) {
            levels[current.level] = [];
          }
          levels[current.level].push(current);
          
          // Process children
          current.children.forEach(child => {
            if (!visited.has(child.role)) {
              child.level = current.level + 1;
              queue.push(child);
              visited.add(child.role);
            }
          });
        }
      };
      
      calculateLevels();
      
      // Ensure we return at least an empty array
      return levels && levels.length > 0 ? levels : [];
    } catch (error) {
      console.error('Error building hierarchy display tree:', error);
      return [];
    }
  };

  // Get color for hierarchy level
  const getLevelColor = (role) => {
    if (role === 'CEO') return 'purple';
    if (role.includes('CEO') || role === 'CEO') return 'purple';
    if (role.startsWith('C') && role.length <= 4) return 'blue'; // C-Suite
    if (role.includes('VP') || role.includes('Head')) return 'green'; // Senior Management
    if (role.includes('Lead') || role.includes('Manager') || role.includes('Director')) return 'orange'; // Team Leads
    if (role.includes('Senior') || role.includes('Developer') || role.includes('Designer')) return 'teal'; // Individual Contributors
    return 'gray'; // Support roles
  };

  // Hierarchy Tree Display Component (Tree Structure)
  const HierarchyTreeDisplay = ({ levels }) => {
    // Add safety check
    if (!levels || !Array.isArray(levels) || levels.length === 0) {
      return (
        <div className="text-center text-gray-500 py-4">
          <p className="text-sm">No hierarchy data available</p>
        </div>
      );
    }

    // Helper function to check if role is in current project
    const isRoleInProject = (roleName) => {
      // CEO is always in project (filled by creator)
      if (roleName === 'CEO' && currentProject.creator) {
        return true;
      }
      return currentProject.requiredRoles.some(projectRole => projectRole.role === roleName);
    };

    // Helper function to get project role status
    const getProjectRoleStatus = (roleName) => {
      // CEO is always filled by project creator
      if (roleName === 'CEO' && currentProject.creator) {
        return 'filled';
      }
      
      const projectRole = currentProject.requiredRoles.find(projectRole => projectRole.role === roleName);
      if (!projectRole) return null;
      
      if (projectRole.isFilled) return 'filled';
      if (projectRole.appliedBy && projectRole.appliedBy.length > 0) return 'has-applications';
      return 'available';
    };

    // Helper function to get user who filled a role
    const getUserFilledRole = (roleName) => {
      // CEO is always filled by the project creator
      if (roleName === 'CEO' && currentProject.creator) {
        return currentProject.creator;
      }
      
      const projectRole = currentProject.requiredRoles.find(projectRole => projectRole.role === roleName);
      if (projectRole && projectRole.isFilled && projectRole.assignedTo) {
        // If assignedTo is just an ID string, try to find the full user object in the team array
        if (typeof projectRole.assignedTo === 'string') {
          const teamMember = currentProject.team?.find(m => 
            (m.user?._id || m.user?.id || m.user) === projectRole.assignedTo
          );
          if (teamMember?.user && typeof teamMember.user === 'object') {
            return teamMember.user;
          }
        }
        return projectRole.assignedTo;
      }
      
      return null;
    };

    // Navigate to user profile
    const navigateToUserProfile = (userOrId) => {
      const targetId = typeof userOrId === 'object' ? (userOrId?._id || userOrId?.id) : userOrId;
      if (targetId) {
        // Navigate to specific user profile
        navigate(`/profile/${targetId}`);
      }
    };

    // Toggle node expansion
    const toggleNodeExpansion = (roleName) => {
      setExpandedNodes(prev => {
        const newSet = new Set(prev);
        if (newSet.has(roleName)) {
          newSet.delete(roleName);
        } else {
          newSet.add(roleName);
        }
        return newSet;
      });
    };

    // Toggle fullscreen mode
    const toggleFullscreen = () => {
      setIsFullscreen(prev => !prev);
    };

    // Build tree structure from levels
    const buildTreeFromLevels = (levels) => {
      const allNodes = {};
      const rootNodes = [];

      // Flatten all nodes and build lookup
      levels.forEach(level => {
        level.forEach(node => {
          allNodes[node.role] = { ...node, children: [], parent: node.parent };
        });
      });

      // Build parent-child relationships
      levels.forEach(level => {
        level.forEach(node => {
          if (node.parent && allNodes[node.parent]) {
            allNodes[node.parent].children.push(allNodes[node.role]);
          } else if (!node.parent) {
            rootNodes.push(allNodes[node.role]);
          }
        });
      });

      return rootNodes;
    };

    // Tree Node Component (Depth-First with Expand/Collapse)
    const TreeNode = ({ node, level = 0 }) => {
      const color = getLevelColor(node.role);
      const isInProject = isRoleInProject(node.role);
      const projectStatus = getProjectRoleStatus(node.role);
      const hasChildren = node.children && node.children.length > 0;
      const isExpanded = expandedNodes.has(node.role);
      
      // Determine border color based on project status
      let borderColor = 'border-gray-300';
      let bgColor = 'bg-white';
      let shadowColor = 'shadow-sm';
      
      if (isInProject) {
        if (projectStatus === 'filled') {
          borderColor = 'border-green-400';
          bgColor = 'bg-green-50';
          shadowColor = 'shadow-green-200';
        } else if (projectStatus === 'has-applications') {
          borderColor = 'border-yellow-400';
          bgColor = 'bg-yellow-50';
          shadowColor = 'shadow-yellow-200';
        } else {
          borderColor = 'border-blue-400';
          bgColor = 'bg-blue-50';
          shadowColor = 'shadow-blue-200';
        }
      } else {
        bgColor = 'bg-gray-50';
        borderColor = 'border-gray-200';
      }

      return (
        <div className="flex flex-col items-center">
          <div className="relative flex flex-col items-center">
            {/* Vertical connector above the node */}
            {level > 0 && (
              <div className="w-0.5 h-8 bg-gray-400 mb-0"></div>
            )}
          
            {/* Node Container */}
            <div className={`
              relative z-10 border-2 rounded-xl p-4 ${borderColor} ${bgColor} ${shadowColor}
              ${!isInProject ? 'opacity-70' : ''}
              transition-all duration-200 hover:shadow-md cursor-pointer
              min-w-[220px] max-w-xs
            `}>
            {/* Role header with expand/collapse button */}
            <div className="flex items-center mb-3">
              {hasChildren && (
                <button
                  onClick={() => toggleNodeExpansion(node.role)}
                  className="mr-2 p-1 rounded hover:bg-gray-200 transition-colors"
                >
                  <svg 
                    className={`w-4 h-4 text-gray-600 transition-transform duration-200 ${isExpanded ? 'rotate-90' : ''}`}
                    fill="none" 
                    stroke="currentColor" 
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              )}
              
              <div className={`
                h-8 w-8 rounded-full flex items-center justify-center text-white text-sm font-bold flex-shrink-0
                ${color === 'purple' ? 'bg-purple-600 shadow-purple-300' : ''}
                ${color === 'blue' ? 'bg-blue-600 shadow-blue-300' : ''}
                ${color === 'green' ? 'bg-green-600 shadow-green-300' : ''}
                ${color === 'orange' ? 'bg-orange-600 shadow-orange-300' : ''}
                ${color === 'teal' ? 'bg-teal-600 shadow-teal-300' : ''}
                ${color === 'gray' ? 'bg-gray-600 shadow-gray-300' : ''}
                shadow-md
              `}>
                {node.role.split(' ').map(word => word[0]).join('').substring(0, 2).toUpperCase()}
              </div>
              <div className="ml-3 min-w-0 flex-1">
                <p className="text-sm font-semibold text-gray-900">{node.role}</p>
                <div className="text-xs text-gray-600">
                  {(() => {
                    const filledUser = getUserFilledRole(node.role);
                    if (filledUser) {
                      const userName = `${filledUser.firstName || ''} ${filledUser.lastName || ''}`.trim() || filledUser.email || 'Unknown User';
                      return (
                        <button
                          onClick={() => navigateToUserProfile(filledUser)}
                          className="text-blue-600 hover:text-blue-800 hover:underline transition-colors"
                          title={`View ${userName}'s profile`}
                        >
                          {userName}
                        </button>
                      );
                    }
                    return node.role === 'CEO' ? 'Root Position' : 
                           node.parent ? `Reports to ${node.parent}` : 'Top Level';
                  })()}
                </div>
              </div>
              
              {/* Children count indicator */}
              {hasChildren && (
                <span className="ml-2 text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded-full">
                  {node.children.length} {node.children.length === 1 ? 'child' : 'children'}
                </span>
              )}
            </div>

            {/* Status & Project Indicators */}
            <div className="mt-3 flex items-center justify-between border-t border-gray-100 pt-2">
              <span className="text-[10px] uppercase tracking-wider font-bold text-gray-400">Status</span>
              {isInProject ? (
                <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold border ${
                  projectStatus === 'filled' ? 'bg-green-100 text-green-800 border-green-200' :
                  projectStatus === 'has-applications' ? 'bg-yellow-100 text-yellow-800 border-yellow-200' :
                  'bg-blue-100 text-blue-800 border-blue-200'
                }`}>
                  {projectStatus === 'filled' ? 'Filled' : projectStatus === 'has-applications' ? 'Apps' : 'Open'}
                </span>
              ) : (
                <span className="text-[10px] font-bold text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">Inactive</span>
              )}
            </div>
          </div>

          {/* Expansion Down Line */}
          {hasChildren && isExpanded && (
            <div className="w-0.5 h-8 bg-gray-400"></div>
          )}

          {/* Children Wrapper */}
          {hasChildren && isExpanded && (
            <div className="flex px-4">
              {node.children.map((child, index) => (
                <div key={child.role} className="flex flex-col items-center relative">
                  {/* Horizontal line segments */}
                  <div className="absolute top-0 left-0 w-full h-0.5 flex">
                    <div className={`flex-1 ${index === 0 ? '' : 'bg-gray-400'}`}></div>
                    <div className={`flex-1 ${index === node.children.length - 1 ? '' : 'bg-gray-400'}`}></div>
                  </div>
                  {/* Junction Dot */}
                  <div className="absolute top-[-3px] left-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-gray-600 z-20"></div>
                  
                  {/* Child Branch */}
                  <div className="px-4">
                    <TreeNode node={child} level={level + 1} />
                  </div>
                </div>
              ))}
            </div>
          )}
          </div>
        </div>
      );
    };

    const treeNodes = buildTreeFromLevels(levels);

    // Fullscreen Tree Component (uses Portal)
    const FullscreenTree = () => {
      return createPortal(
        <div className="fixed inset-0 z-50 bg-gradient-to-br from-gray-50 to-white">
          {/* Fullscreen header */}
          <div className="bg-white border-b border-gray-200 p-4 flex items-center justify-between shadow-sm">
            <h3 className="text-lg font-semibold text-gray-900">Organizational Hierarchy</h3>
            <button
              onClick={toggleFullscreen}
              className="flex items-center px-4 py-2 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
            >
              <ArrowsPointingInIcon className="h-5 w-5 mr-2" />
              Exit Fullscreen
            </button>
          </div>
          
          <div className="overflow-auto h-full p-6" style={{ height: 'calc(100vh - 73px)' }}>
            <div className="inline-block min-w-max">
              {treeNodes.map((node, index) => (
                <div key={node.role} className="mb-12">
                  <TreeNode node={node} level={0} />
                </div>
              ))}
            </div>
          </div>
        </div>,
        document.body
      );
    };

    return (
      <>
        {/* Normal mode */}
        {!isFullscreen && (
          <div className="bg-gradient-to-br from-gray-50 to-white rounded-lg overflow-hidden relative">
            <div className="overflow-auto max-h-96 p-6" style={{ overflow: 'auto' }}>
              <div className="inline-block min-w-max">
                {treeNodes.map((node, index) => (
                  <div key={node.role} className="mb-12">
                    <TreeNode node={node} level={0} />
                  </div>
                ))}
              </div>
            </div>
            
            {/* Fullscreen toggle button */}
            <button
              onClick={toggleFullscreen}
              className="absolute top-4 right-4 flex items-center px-3 py-2 bg-white hover:bg-gray-100 border border-gray-300 rounded-lg shadow-sm transition-colors"
              title="View Fullscreen"
            >
              <ArrowsPointingOutIcon className="h-4 w-4" />
            </button>
          </div>
        )}
        
        {/* Fullscreen mode */}
        {isFullscreen && <FullscreenTree />}
      </>
    );
  };

  // Hierarchy Node Component
  const HierarchyNode = ({ node, level = 0 }) => {
    const isBlocked = !canRecruitRole(node, currentProject.requiredRoles);
    const nodeLevel = getHierarchyLevel(node);
    
    return (
      <div className={`ml-${Math.min(level * 6, 12)}`} style={{ marginLeft: level > 0 ? `${level * 1.5}rem` : '0' }}>
        <div className={`
          relative p-4 rounded-lg border-2 mb-3 transition-all duration-200
          ${node.isFilled 
            ? 'bg-green-50 border-green-300' 
            : isBlocked 
              ? 'bg-gray-50 border-gray-300 opacity-60'
              : 'bg-blue-50 border-blue-300 hover:border-blue-400'
          }
        `}>
          {/* Connection line for child nodes */}
          {level > 0 && (
            <div className="absolute left-0 top-0 bottom-0 w-0.5 bg-gray-300" style={{ left: '-1.5rem' }} />
          )}
          
          <div className="flex items-center justify-between">
            <div className="flex-1">
              <div className="flex items-center space-x-3">
                <div className={`
                  h-10 w-10 rounded-full flex items-center justify-center text-white font-semibold
                  ${node.isFilled ? 'bg-green-500' : isBlocked ? 'bg-gray-400' : 'bg-blue-500'}
                `}>
                  {node.role.split(' ').map(word => word[0]).join('').substring(0, 2).toUpperCase()}
                </div>
                <div>
                  <h4 className="font-semibold text-gray-900">{node.role}</h4>
                  <p className="text-sm text-gray-600">{node.sharePercentage}% share</p>
                </div>
              </div>
              
              {node.description && (
                <p className="text-sm text-gray-700 mt-2 ml-13">{node.description}</p>
              )}
              
              {/* Status indicator */}
              <div className="flex items-center mt-2 ml-13 space-x-2">
                {node.isFilled ? (
                  <span className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-green-100 text-green-800">
                    <CheckCircleIcon className="h-3 w-3 mr-1" />
                    Filled - {node.assignedTo?.firstName} {node.assignedTo?.lastName}
                  </span>
                ) : isBlocked ? (
                  <span className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-gray-100 text-gray-600">
                    <XCircleIcon className="h-3 w-3 mr-1" />
                    Blocked - Requires {ROLE_DEPENDENCIES[node.role]}
                  </span>
                ) : (
                  <span className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-blue-100 text-blue-800">
                    <ClockIcon className="h-3 w-3 mr-1" />
                    Available
                  </span>
                )}
                
                {/* Applications count */}
                {node.appliedBy && node.appliedBy.length > 0 && (
                  <span className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-yellow-100 text-yellow-800">
                    {node.appliedBy.length} application{node.appliedBy.length > 1 ? 's' : ''}
                  </span>
                )}
              </div>
            </div>
            
            {/* Action button */}
            {!node.isFilled && !isBlocked && user && user.isVerified && !isProjectCreator() && !hasUserApplied(node) && (
              <button
                onClick={() => handleApplyForRole(node.index)}
                className="ml-4 px-3 py-1 bg-blue-600 text-white text-sm rounded hover:bg-blue-700"
              >
                Apply
              </button>
            )}
          </div>
        </div>
        
        {/* Render children */}
        {node.children && node.children.length > 0 && (
          <div className="ml-4 border-l-2 border-gray-200">
            {node.children.map((child, index) => (
              <HierarchyNode key={`${child.role}-${index}`} node={child} level={level + 1} />
            ))}
          </div>
        )}
      </div>
    );
  };

  if (isLoading || !currentProject) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <ClipLoader color="#3b82f6" size={50} />
          <p className="mt-4 text-gray-600">Loading project details...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="mb-8">
        <button
          onClick={() => navigate(-1)}
          className="flex items-center text-gray-600 hover:text-gray-900 mb-4"
        >
          <ArrowLeftIcon className="h-5 w-5 mr-2" />
          Back to Projects
        </button>
        
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between">
          <div className="flex-1">
            <h1 className="text-3xl font-bold text-gray-900 mb-2">
              {currentProject.title}
            </h1>
            <div className="flex items-center space-x-4 mb-4">
              <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(currentProject.status)}`}>
                {currentProject.status.replace('_', ' ')}
              </span>
              <span className="text-sm text-gray-500">
                Created {new Date(currentProject.createdAt).toLocaleDateString()}
              </span>
            </div>
          </div>
          
          {/* Action buttons for project creator */}
          {isProjectCreator() && (
            <div className="flex space-x-2 mt-4 lg:mt-0">
              <button
                onClick={handleEditProject}
                className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                <PencilIcon className="h-4 w-4 mr-2" />
                Edit
              </button>
              <button
                onClick={handleDeleteProject}
                className="flex items-center px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
              >
                <TrashIcon className="h-4 w-4 mr-2" />
                Delete
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-8">
          {/* Project Description */}
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">Project Overview</h2>
            <p className="text-gray-700 mb-6">
              {currentProject.description}
            </p>
            
            {/* Tags */}
            {currentProject.tags && currentProject.tags.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {currentProject.tags.map((tag, index) => (
                  <span
                    key={index}
                    className="inline-flex items-center px-3 py-1 rounded-full text-sm bg-gray-100 text-gray-800"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Required Roles */}
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">Required Roles</h2>
            
            <div className="space-y-4">
              {currentProject.requiredRoles.map((role, index) => (
                <div key={index} className="border border-gray-200 rounded-lg p-4">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <h3 className="text-lg font-medium text-gray-900">
                        {role.role}
                      </h3>
                      <p className="text-sm text-gray-600">
                        Share: {role.sharePercentage}%
                      </p>
                    </div>
                    <div className="flex items-center space-x-2">
                      {role.isFilled ? (
                        <span className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-green-100 text-green-800">
                          <CheckCircleIcon className="h-3 w-3 mr-1" />
                          Filled
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-yellow-100 text-yellow-800">
                          Open
                        </span>
                      )}
                    </div>
                  </div>

                  {role.description && (
                    <p className="text-gray-700 mb-3">{role.description}</p>
                  )}

                  {role.requirements && role.requirements.length > 0 && (
                    <div className="mb-3">
                      <h4 className="text-sm font-medium text-gray-900 mb-2">Requirements:</h4>
                      <ul className="text-sm text-gray-600 list-disc list-inside">
                        {role.requirements.map((req, reqIndex) => (
                          <li key={reqIndex}>{req}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Assigned User */}
                  {role.assignedTo && (
                    <div className="flex items-center p-3 bg-green-50 rounded-lg">
                      <div className="h-8 w-8 rounded-full bg-green-500 flex items-center justify-center">
                        <span className="text-white text-xs font-medium">
                          {role.assignedTo.firstName?.[0] || '?'}{role.assignedTo.lastName?.[0] || '?'}
                        </span>
                      </div>
                      <div className="ml-3">
                        <p className="text-sm font-medium text-gray-900">
                          {role.assignedTo.firstName || 'Unknown'} {role.assignedTo.lastName || 'User'}
                        </p>
                        <p className="text-xs text-gray-500">Assigned</p>
                      </div>
                    </div>
                  )}

                  {/* Applications */}
                  {role.appliedBy && role.appliedBy.length > 0 && (
                    <div className="mt-4">
                      <h4 className="text-sm font-medium text-gray-900 mb-2">
                        Applications ({role.appliedBy.length})
                      </h4>
                      <div className="space-y-2">
                        {role.appliedBy.map((application, appIndex) => (
                          <div key={appIndex} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                            <div className="flex items-center">
                              <div className="h-8 w-8 rounded-full bg-gray-500 flex items-center justify-center">
                                <span className="text-white text-xs font-medium">
                                  {application.user?.firstName?.[0]}{application.user?.lastName?.[0] || 'U'}
                                </span>
                              </div>
                              <div className="ml-3">
                                <p className="text-sm font-medium text-gray-900">
                                  {application.user?.firstName || 'Unknown'} {application.user?.lastName || 'User'}
                                </p>
                                <p className="text-xs text-gray-500">
                                  Applied {new Date(application.appliedAt).toLocaleDateString()}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center space-x-2">
                              {application.status === 'pending' && isProjectCreator() && (
                                <button
                                  onClick={() => handleAcceptApplication(index, application.user?._id)}
                                  className="px-3 py-1 bg-green-600 text-white text-xs rounded hover:bg-green-700"
                                >
                                  Accept
                                </button>
                              )}
                              {application.status === 'pending' && (
                                (application.user?._id || application.user?.id || application.user) === (user?._id || user?.id) && (
                                  <button
                                    onClick={() => handleWithdrawApplication(index)}
                                    className="px-3 py-1 bg-red-600 text-white text-xs rounded hover:bg-red-700"
                                  >
                                    Withdraw
                                  </button>
                                )
                              )}
                              <span className={`inline-flex items-center px-2 py-1 rounded text-xs font-medium ${
                                application.status === 'accepted' 
                                  ? 'bg-green-100 text-green-800'
                                  : 'bg-yellow-100 text-yellow-800'
                              }`}>
                                {application.status}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Apply Button */}
                  {!role.isFilled && user && user.isVerified && !isProjectCreator() && !hasUserApplied(role) && (
                    <button
                      onClick={() => handleApplyForRole(index)}
                      className="mt-4 w-full px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
                    >
                      Apply for this Role
                    </button>
                  )}

                  {/* Application Status */}
                  {hasUserApplied(role) && (
                    <div className="mt-4 p-3 bg-blue-50 rounded-lg">
                      <div className="flex items-center">
                        <ClockIcon className="h-5 w-5 text-blue-600 mr-2" />
                        <span className="text-sm text-blue-800">
                          Your application is {getUserApplication(role).status}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Team Hierarchy */}
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-semibold text-gray-900">Team Hierarchy</h2>
              <div className="flex items-center space-x-4 text-sm">
                <div className="flex items-center">
                  <div className="h-3 w-3 rounded-full bg-green-500 mr-2"></div>
                  <span className="text-gray-600">Filled</span>
                </div>
                <div className="flex items-center">
                  <div className="h-3 w-3 rounded-full bg-blue-500 mr-2"></div>
                  <span className="text-gray-600">Available</span>
                </div>
                <div className="flex items-center">
                  <div className="h-3 w-3 rounded-full bg-gray-400 mr-2"></div>
                  <span className="text-gray-600">Blocked</span>
                </div>
              </div>
            </div>
            
            <div className="text-sm text-gray-600 mb-6">
              <p>Positions must be filled in hierarchy order. Each position requires the parent role to be filled first.</p>
            </div>

            {/* Hierarchy Tree */}
            <div className="space-y-2">
              {buildHierarchyTree(currentProject.requiredRoles).map((node, index) => (
                <HierarchyNode key={`${node.role}-${index}`} node={node} level={0} />
              ))}
            </div>

            {/* Hierarchy Rules Tree */}
            <div className="mt-8 p-4 bg-gray-50 rounded-lg">
              <h3 className="text-sm font-semibold text-gray-900 mb-4">Complete Organizational Hierarchy:</h3>
              
              <div className="text-xs text-gray-600 mb-4">
                <p>Shows the full organizational structure. Roles in this project are highlighted with status indicators.</p>
              </div>

              {/* Dynamic Hierarchy Tree */}
              <div className="max-h-96 overflow-y-auto">
                <HierarchyTreeDisplay levels={buildHierarchyDisplayTree()} />
              </div>

              {/* Color Legend */}
              <div className="mt-6 pt-4 border-t border-gray-200">
                <h4 className="text-xs font-semibold text-gray-900 mb-2">Hierarchy Levels:</h4>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="flex items-center">
                    <div className="h-3 w-3 rounded-full bg-purple-500 mr-2"></div>
                    <span className="text-gray-600">CEO (Root)</span>
                  </div>
                  <div className="flex items-center">
                    <div className="h-3 w-3 rounded-full bg-blue-500 mr-2"></div>
                    <span className="text-gray-600">C-Suite</span>
                  </div>
                  <div className="flex items-center">
                    <div className="h-3 w-3 rounded-full bg-green-500 mr-2"></div>
                    <span className="text-gray-600">Senior Management</span>
                  </div>
                  <div className="flex items-center">
                    <div className="h-3 w-3 rounded-full bg-orange-500 mr-2"></div>
                    <span className="text-gray-600">Team Leads</span>
                  </div>
                  <div className="flex items-center">
                    <div className="h-3 w-3 rounded-full bg-teal-500 mr-2"></div>
                    <span className="text-gray-600">Individual Contributors</span>
                  </div>
                  <div className="flex items-center">
                    <div className="h-3 w-3 rounded-full bg-gray-500 mr-2"></div>
                    <span className="text-gray-600">Support Roles</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Project Updates */}
          {currentProject.updates && currentProject.updates.length > 0 && (
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <h2 className="text-xl font-semibold text-gray-900 mb-4">Project Updates</h2>
              <div className="space-y-4">
                {currentProject.updates.map((update, index) => (
                  <div key={index} className="border-l-2 border-gray-200 pl-4">
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="font-medium text-gray-900">{update.title}</h3>
                      <span className="text-xs text-gray-500">
                        {new Date(update.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-gray-700 text-sm">{update.content}</p>
                    <div className="mt-2">
                      <span className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-gray-100 text-gray-800">
                        {update.type}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Creator Info */}
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Project Creator</h2>
            <div className="flex items-center mb-4">
              <div className="h-12 w-12 rounded-full bg-primary-500 flex items-center justify-center">
                <span className="text-white text-lg font-medium">
                  {currentProject.creator.firstName[0]}{currentProject.creator.lastName[0]}
                </span>
              </div>
              <div className="ml-4">
                <h3 className="font-medium text-gray-900">
                  {currentProject.creator.firstName} {currentProject.creator.lastName}
                </h3>
                <p className="text-sm text-gray-500">{currentProject.creator.role}</p>
                <div className="flex items-center mt-1">
                  <StarIcon className={`h-4 w-4 ${getReputationColor(currentProject.creator.reputation?.score || 0)}`} />
                  <span className={`ml-1 text-sm font-medium ${getReputationColor(currentProject.creator.reputation?.score || 0)}`}>
                    {currentProject.creator.reputation?.score || 0}
                  </span>
                </div>
              </div>
            </div>
            {currentProject.creator.bio && (
              <p className="text-gray-700 text-sm">{currentProject.creator.bio}</p>
            )}
          </div>

          {/* Project Details */}
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Project Details</h2>
            <div className="space-y-3">
              <div className="flex items-center text-sm text-gray-600">
                <BriefcaseIcon className="h-5 w-5 mr-3 text-gray-400" />
                <span className="font-medium">Category:</span>
                <span className="ml-2">{currentProject.category}</span>
              </div>
              
              {currentProject.location && (
                <div className="flex items-center text-sm text-gray-600">
                  <MapPinIcon className="h-5 w-5 mr-3 text-gray-400" />
                  <span className="font-medium">Location:</span>
                  <span className="ml-2">{currentProject.location}</span>
                </div>
              )}

              <div className="flex items-center text-sm text-gray-600">
                <UserGroupIcon className="h-5 w-5 mr-3 text-gray-400" />
                <span className="font-medium">Team Size:</span>
                <span className="ml-2">{currentProject.team?.length || 0} members</span>
              </div>

              {currentProject.investment?.required > 0 && (
                <div className="flex items-center text-sm text-gray-600">
                  <CurrencyDollarIcon className="h-5 w-5 mr-3 text-gray-400" />
                  <span className="font-medium">Investment:</span>
                  <span className="ml-2">
                    ${currentProject.investment.required.toLocaleString()}
                  </span>
                </div>
              )}

              {/* Rating Section */}
              <RatingComponent
                projectId={currentProject._id}
                ratings={currentProject.ratings || []}
                userRating={currentProject.ratings?.find(r => r.user?._id === user?._id)}
                averageRating={currentProject.averageRating || 0}
                totalRatings={currentProject.totalRatings || 0}
                onRatingUpdate={async (updatedProject) => {
                  // Refetch project to get updated rating data
                  await fetchProject(id);
                }}
              />

              {currentProject.timeline?.startDate && (
                <div className="flex items-center text-sm text-gray-600">
                  <CalendarIcon className="h-5 w-5 mr-3 text-gray-400" />
                  <span className="font-medium">Timeline:</span>
                  <span className="ml-2">
                    {new Date(currentProject.timeline.startDate).toLocaleDateString()} - 
                    {currentProject.timeline.endDate ? new Date(currentProject.timeline.endDate).toLocaleDateString() : 'Ongoing'}
                  </span>
                </div>
              )}

              <div className="flex items-center text-sm text-gray-600">
                <DocumentTextIcon className="h-5 w-5 mr-3 text-gray-400" />
                <span className="font-medium">Revenue Model:</span>
                <span className="ml-2 capitalize">{currentProject.revenueSharing?.model}</span>
              </div>
            </div>
          </div>

          {/* Team Members */}
          {currentProject.team && currentProject.team.length > 0 && (
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Team Members</h2>
              <div className="space-y-3">
                {currentProject.team.map((member, index) => (
                  <div key={index} className="flex items-center">
                    <div className="h-8 w-8 rounded-full bg-primary-500 flex items-center justify-center">
                      <span className="text-white text-xs font-medium">
                        {member.user?.firstName?.[0]}{member.user?.lastName?.[0] || 'U'}
                      </span>
                    </div>
                    <div className="ml-3">
                      <p className="text-sm font-medium text-gray-900">
                        {member.user?.firstName || 'Unknown'} {member.user?.lastName || 'Member'}
                      </p>
                      <p className="text-xs text-gray-500">
                        {member.role} ({member.sharePercentage}%)
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Application Modal */}
      {showApplicationModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex items-center justify-center min-h-screen px-4">
            <div className="fixed inset-0 bg-gray-500 bg-opacity-75" onClick={() => setShowApplicationModal(false)} />
            
            <div className="relative bg-white rounded-lg max-w-md w-full p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-medium text-gray-900">
                  Apply for {currentProject.requiredRoles[selectedRoleIndex]?.role}
                </h3>
                <button
                  onClick={() => setShowApplicationModal(false)}
                  className="text-gray-400 hover:text-gray-500"
                >
                  <XMarkIcon className="h-6 w-6" />
                </button>
              </div>

              <form onSubmit={handleSubmitApplication}>
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Cover Letter *
                  </label>
                  <textarea
                    value={applicationData.coverLetter}
                    onChange={(e) => setApplicationData(prev => ({ ...prev, coverLetter: e.target.value }))}
                    rows={4}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                    placeholder="Tell us why you're perfect for this role..."
                    required
                  />
                </div>

                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Proposed Share (%)
                  </label>
                  <input
                    type="number"
                    value={applicationData.proposedShare}
                    onChange={(e) => setApplicationData(prev => ({ ...prev, proposedShare: parseFloat(e.target.value) || 0 }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                    min="0"
                    max="100"
                    step="0.1"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Original offer: {currentProject.requiredRoles[selectedRoleIndex]?.sharePercentage}%
                  </p>
                </div>

                <div className="flex space-x-3">
                  <button
                    type="button"
                    onClick={() => setShowApplicationModal(false)}
                    className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex-1 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50"
                  >
                    {isSubmitting ? (
                      <ClipLoader color="#ffffff" size={20} />
                    ) : (
                      'Submit Application'
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProjectDetails;
