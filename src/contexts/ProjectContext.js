import React, { createContext, useContext, useReducer, useEffect, useCallback } from 'react';
import { useAuth } from './AuthContext';
import toast from 'react-hot-toast';

// Project context
const ProjectContext = createContext();

// Role Hierarchy and Dependencies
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
  'Mid-level Designer': 'Senior Designer',
  'Mid-level UX Designer': 'Senior UX Designer',
  'Mid-level UI Designer': 'Senior UI Designer',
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

// Initial state
const getInitialFilters = () => {
  const saved = sessionStorage.getItem('projectFilters');
  if (saved) {
    try {
      return JSON.parse(saved);
    } catch (e) {
      console.error('Failed to parse saved filters', e);
    }
  }
  return {
    category: '',
    status: 'open',
    search: '',
    sortBy: 'createdAt',
    sortOrder: 'desc',
    remote: '',
    location: '',
    page: 1,
    limit: 10
  };
};

const initialState = {
  projects: [],
  currentProject: null,
  categories: [
    'Technology', 'Healthcare', 'Finance', 'Education', 'Entertainment',
    'E-commerce', 'Social Impact', 'Real Estate', 'Manufacturing',
    'Agriculture', 'Transportation', 'Energy', 'Food & Beverage',
    'Fashion', 'Sports', 'Travel', 'Media', 'Gaming', 'AI/ML',
    'Blockchain', 'IoT', 'Biotechnology', 'CleanTech', 'Other'
  ],
  filters: getInitialFilters(),
  pagination: {
    page: 1,
    limit: 10,
    total: 0,
    pages: 0
  },
  isLoading: false,
  error: null,
};

// Action types
const PROJECT_ACTIONS = {
  SET_LOADING: 'SET_LOADING',
  SET_PROJECTS: 'SET_PROJECTS',
  SET_CURRENT_PROJECT: 'SET_CURRENT_PROJECT',
  ADD_PROJECT: 'ADD_PROJECT',
  UPDATE_PROJECT: 'UPDATE_PROJECT',
  DELETE_PROJECT: 'DELETE_PROJECT',
  SET_FILTERS: 'SET_FILTERS',
  SET_PAGINATION: 'SET_PAGINATION',
  SET_ERROR: 'SET_ERROR',
  CLEAR_ERROR: 'CLEAR_ERROR',
  APPLY_TO_PROJECT: 'APPLY_TO_PROJECT',
  ACCEPT_APPLICATION: 'ACCEPT_APPLICATION',
  ADD_PROJECT_UPDATE: 'ADD_PROJECT_UPDATE',
  UPDATE_MILESTONE: 'UPDATE_MILESTONE',
  SUBMIT_WORK: 'SUBMIT_WORK',
};

// Reducer
const projectReducer = (state, action) => {
  switch (action.type) {
    case PROJECT_ACTIONS.SET_LOADING:
      return {
        ...state,
        isLoading: action.payload,
      };
    case PROJECT_ACTIONS.SET_PROJECTS:
      return {
        ...state,
        projects: action.payload.projects,
        pagination: action.payload.pagination,
        isLoading: false,
        error: null,
      };
    case PROJECT_ACTIONS.SET_CURRENT_PROJECT:
      return {
        ...state,
        currentProject: action.payload,
        isLoading: false,
        error: null,
      };
    case PROJECT_ACTIONS.ADD_PROJECT:
      return {
        ...state,
        projects: [action.payload, ...state.projects],
        isLoading: false,
        error: null,
      };
    case PROJECT_ACTIONS.UPDATE_PROJECT:
      return {
        ...state,
        projects: state.projects.map(project =>
          project._id === action.payload._id ? action.payload : project
        ),
        currentProject: state.currentProject?._id === action.payload._id 
          ? action.payload 
          : state.currentProject,
        isLoading: false,
        error: null,
      };
    case PROJECT_ACTIONS.DELETE_PROJECT:
      return {
        ...state,
        projects: state.projects.filter(project => project._id !== action.payload),
        currentProject: state.currentProject?._id === action.payload ? null : state.currentProject,
        isLoading: false,
        error: null,
      };
    case PROJECT_ACTIONS.SET_FILTERS:
      return {
        ...state,
        filters: { ...state.filters, ...action.payload },
      };
    case PROJECT_ACTIONS.SET_PAGINATION:
      return {
        ...state,
        pagination: { ...state.pagination, ...action.payload },
      };
    case PROJECT_ACTIONS.SET_ERROR:
      return {
        ...state,
        isLoading: false,
        error: action.payload,
      };
    case PROJECT_ACTIONS.CLEAR_ERROR:
      return {
        ...state,
        error: null,
      };
    case PROJECT_ACTIONS.APPLY_TO_PROJECT:
      return {
        ...state,
        currentProject: {
          ...state.currentProject,
          requiredRoles: state.currentProject.requiredRoles.map((role, index) =>
            index === action.payload.roleIndex
              ? {
                  ...role,
                  appliedBy: [...role.appliedBy, action.payload.application],
                }
              : role
          ),
          metrics: {
            ...state.currentProject.metrics,
            applications: state.currentProject.metrics.applications + 1,
          },
        },
      };
    case PROJECT_ACTIONS.ACCEPT_APPLICATION:
      return {
        ...state,
        currentProject: {
          ...state.currentProject,
          requiredRoles: state.currentProject.requiredRoles.map((role, index) =>
            index === action.payload.roleIndex
              ? {
                  ...role,
                  isFilled: true,
                  assignedTo: action.payload.applicantId,
                  appliedBy: role.appliedBy.map(app =>
                    app.user._id === action.payload.applicantId
                      ? { ...app, status: 'accepted' }
                      : app
                  ),
                }
              : role
          ),
          team: [
            ...state.currentProject.team,
            {
              user: action.payload.applicantId,
              role: state.currentProject.requiredRoles[action.payload.roleIndex].role,
              sharePercentage: action.payload.sharePercentage,
            },
          ],
        },
      };
    case PROJECT_ACTIONS.ADD_PROJECT_UPDATE:
      return {
        ...state,
        currentProject: {
          ...state.currentProject,
          updates: [...state.currentProject.updates, action.payload],
        },
      };
    case PROJECT_ACTIONS.UPDATE_MILESTONE:
      return {
        ...state,
        currentProject: {
          ...state.currentProject,
          milestones: state.currentProject.milestones.map(m =>
            m._id === action.payload.milestoneId 
              ? { ...m, status: action.payload.status, completedAt: action.payload.status === 'completed' ? new Date() : null }
              : m
          ),
        },
      };
    case PROJECT_ACTIONS.SUBMIT_WORK:
      return {
        ...state,
        currentProject: {
          ...state.currentProject,
          deliverables: [...(state.currentProject.deliverables || []), action.payload],
        },
      };
    default:
      return state;
  }
};

// Project provider
export const ProjectProvider = ({ children }) => {
  const [state, dispatch] = useReducer(projectReducer, initialState);
  const { api } = useAuth();

  // Function to get suggested roles based on project category
  const getSuggestedRoles = useCallback((category) => {
    const commonRoles = [
      'CEO', 'COO', 'CPO', 'CMO', 'CHRO', 
      'Product Manager', 'Project Manager', 
      'Designer', 'Marketer', 'Sales', 
      'Advisor', 'Consultant', 'Mentor'
    ];
    
    const categorySpecific = {
      'Technology': ['CTO', 'VP of Engineering', 'Tech Lead', 'Software Architect', 'Senior Developer', 'DevOps Engineer', 'QA Engineer', 'Data Scientist'],
      'Finance': ['CFO', 'VP of Finance', 'Finance Manager', 'Financial Analyst', 'Accountant', 'Legal Counsel', 'Compliance Officer'],
      'Healthcare': ['Chief Medical Officer', 'Health Informatics Specialist', 'Clinical Researcher', 'Regulatory Affairs Manager', 'Medical Advisor'],
      'AI/ML': ['CTO', 'AI Research Lead', 'Machine Learning Engineer', 'Data Scientist', 'Data Engineer', 'NLP Engineer', 'Computer Vision Engineer'],
      'Blockchain': ['CTO', 'Blockchain Developer', 'Smart Contract Auditor', 'Tokenomics Expert', 'Cryptography Lead', 'Web3 Architect'],
      'E-commerce': ['Head of Operations', 'E-commerce Manager', 'Digital Marketer', 'Logistics Coordinator', 'Inventory Manager', 'Customer Success Lead'],
      'Social Impact': ['Impact Director', 'Community Manager', 'Partnerships Lead', 'Grant Writer', 'Program Coordinator', 'Volunteer Manager'],
      'Gaming': ['Creative Director', 'Game Producer', 'Game Developer', 'Level Designer', 'Character Artist', 'Game Designer'],
      'Education': ['Head of Curriculum', 'Learning Designer', 'Educational Consultant', 'Academic Advisor', 'Content Creator'],
      'Real Estate': ['Head of Real Estate', 'Acquisitions Manager', 'Property Manager', 'Real Estate Analyst', 'Asset Manager'],
      'Manufacturing': ['Production Manager', 'Supply Chain Manager', 'Quality Control Lead', 'Industrial Engineer', 'Operations Lead'],
      'Energy': ['Energy Analyst', 'Sustainability Consultant', 'Project Engineer', 'Field Operations Lead', 'Regulatory Specialist'],
      'Food & Beverage': ['Culinary Director', 'Food Technologist', 'Supply Chain Manager', 'Restaurant Manager', 'Brand Manager'],
      'Entertainment': ['Creative Director', 'Producer', 'Talent Manager', 'Media Coordinator', 'Events Manager'],
      'Transportation': ['Logistics Manager', 'Fleet Manager', 'Operations Analyst', 'Route Planner', 'Safety Coordinator'],
      'Fashion': ['Creative Director', 'Fashion Designer', 'Supply Chain Manager', 'Brand Manager', 'Retail Specialist', 'Textile Designer'],
      'Sports': ['Team Manager', 'Coach', 'Sports Analyst', 'Athletic Trainer', 'Marketing Director', 'Sponsorship Manager'],
      'Travel': ['Operations Manager', 'Travel Consultant', 'Partnerships Manager', 'Customer Success Lead', 'Product Manager'],
      'Media': ['Content Director', 'Producer', 'Editor', 'Journalist', 'Social Media Manager', 'Media Planner'],
      'IoT': ['CTO', 'Hardware Engineer', 'Embedded Systems Developer', 'IoT Architect', 'Firmware Engineer', 'Product Designer'],
      'Biotechnology': ['Chief Scientific Officer', 'R&D Lead', 'Bioinformatics Scientist', 'Laboratory Manager', 'Regulatory Specialist'],
      'CleanTech': ['Sustainability Director', 'Renewable Energy Engineer', 'Environmental Consultant', 'Product Manager', 'Policy Advisor']
    };

    const specific = categorySpecific[category] || [];
    // Combine common roles with category-specific ones and remove duplicates
    const combined = [...new Set([...commonRoles, ...specific])];
    
    return combined.sort();
  }, []);

  // Logic to enforce recruitment hierarchy
  const checkRecruitmentHierarchy = (project, targetRole) => {
    // Special cases - roles that can be hired without strict hierarchy
    const flexibleRoles = ['Mentor', 'Consultant', 'Advisor'];
    if (flexibleRoles.includes(targetRole)) {
      return { allowed: true };
    }

    // Check if any senior role is filled for Project Manager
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

    const requiredParent = ROLE_DEPENDENCIES[targetRole];
    if (!requiredParent) return { allowed: true };

    const isParentFilled = project.requiredRoles.some(r => r.role === requiredParent && r.isFilled);
    
    return isParentFilled ? { allowed: true } : { allowed: false, requiredRole: requiredParent };
  };

  // Fetch projects
  const fetchProjects = useCallback(async (filters = {}) => {
    try {
      dispatch({ type: PROJECT_ACTIONS.SET_LOADING, payload: true });
      
      const queryParams = new URLSearchParams(filters).toString();
      const response = await api.get(`/api/projects?${queryParams}`);
      
      dispatch({
        type: PROJECT_ACTIONS.SET_PROJECTS,
        payload: response.data,
      });
      
      return response.data;
    } catch (error) {
      const errorMessage = error.response?.data?.message || 'Failed to fetch projects';
      dispatch({ type: PROJECT_ACTIONS.SET_ERROR, payload: errorMessage });
      toast.error(errorMessage);
      throw error;
    }
  }, [api]);

  // Fetch single project
  const fetchProject = useCallback(async (projectId) => {
    try {
      dispatch({ type: PROJECT_ACTIONS.SET_LOADING, payload: true });
      
      const response = await api.get(`/api/projects/${projectId}`);
      
      dispatch({
        type: PROJECT_ACTIONS.SET_CURRENT_PROJECT,
        payload: response.data,
      });
      
      return response.data;
    } catch (error) {
      const errorMessage = error.response?.data?.message || 'Failed to fetch project';
      dispatch({ type: PROJECT_ACTIONS.SET_ERROR, payload: errorMessage });
      toast.error(errorMessage);
      throw error;
    }
  }, [api]);

  // Create project
  const createProject = async (projectData) => {
    try {
      dispatch({ type: PROJECT_ACTIONS.SET_LOADING, payload: true });
      
      const response = await api.post('/api/projects', projectData);
      
      dispatch({
        type: PROJECT_ACTIONS.ADD_PROJECT,
        payload: response.data,
      });
      
      toast.success('Project created successfully!');
      return response.data;
    } catch (error) {
      const errorMessage = error.response?.data?.message || 'Failed to create project';
      dispatch({ type: PROJECT_ACTIONS.SET_ERROR, payload: errorMessage });
      toast.error(errorMessage);
      throw error;
    }
  };

  // Update project
  const updateProject = async (projectId, projectData) => {
    try {
      dispatch({ type: PROJECT_ACTIONS.SET_LOADING, payload: true });

      const response = await api.put(`/api/projects/${projectId}`, projectData);
      
      dispatch({
        type: PROJECT_ACTIONS.UPDATE_PROJECT,
        payload: response.data,
      });
      
      toast.success('Project updated successfully!');
      return response.data;
    } catch (error) {
      const errorMessage = error.response?.data?.message || 'Failed to update project';
      dispatch({ type: PROJECT_ACTIONS.SET_ERROR, payload: errorMessage });
      toast.error(errorMessage);
      throw error;
    }
  };

  // Delete project
  const deleteProject = async (projectId) => {
    try {
      dispatch({ type: PROJECT_ACTIONS.SET_LOADING, payload: true });
      
      await api.delete(`/api/projects/${projectId}`);
      
      dispatch({
        type: PROJECT_ACTIONS.DELETE_PROJECT,
        payload: projectId,
      });
      
      toast.success('Project deleted successfully!');
    } catch (error) {
      const errorMessage = error.response?.data?.message || 'Failed to delete project';
      dispatch({ type: PROJECT_ACTIONS.SET_ERROR, payload: errorMessage });
      toast.error(errorMessage);
      throw error;
    }
  };

  // Apply to project
  const applyToProject = async (projectId, applicationData) => {
    try {
      const response = await api.post(`/api/projects/${projectId}/apply`, applicationData);
      
      dispatch({
        type: PROJECT_ACTIONS.SET_CURRENT_PROJECT,
        payload: response.data,
      });
      
      toast.success('Application submitted successfully!');
      return response.data;
    } catch (error) {
      const errorMessage = error.response?.data?.message || 'Failed to submit application';
      toast.error(errorMessage);
      throw error;
    }
  };

  // Withdraw application
  const withdrawApplication = async (projectId, roleIndex) => {
    try {
      const response = await api.post(`/api/projects/${projectId}/withdraw-application`, { roleIndex });
      
      dispatch({
        type: PROJECT_ACTIONS.SET_CURRENT_PROJECT,
        payload: response.data,
      });
      
      toast.success('Application withdrawn successfully!');
      return response.data;
    } catch (error) {
      const errorMessage = error.response?.data?.message || 'Failed to withdraw application';
      toast.error(errorMessage);
      throw error;
    }
  };
  const acceptApplication = async (projectId, applicationData) => {
    try {
      // Validate Hierarchy before proceeding
      const targetRole = state.currentProject.requiredRoles[applicationData.roleIndex].role;
      const validation = checkRecruitmentHierarchy(state.currentProject, targetRole);

      if (!validation.allowed) {
        const error = `Cannot hire ${targetRole} until a ${validation.requiredRole} is onboarded.`;
        toast.error(error);
        return;
      }

      const response = await api.post(`/api/projects/${projectId}/accept-application`, applicationData);
      
      dispatch({
        type: PROJECT_ACTIONS.SET_CURRENT_PROJECT,
        payload: response.data,
      });
      
      toast.success('Application accepted successfully!');
    } catch (error) {
      const errorMessage = error.response?.data?.message || 'Failed to accept application';
      toast.error(errorMessage);
      throw error;
    }
  };

  // Add project update
  const addProjectUpdate = async (projectId, updateData) => {
    try {
      const response = await api.post(`/api/projects/${projectId}/updates`, updateData);
      
      dispatch({
        type: PROJECT_ACTIONS.ADD_PROJECT_UPDATE,
        payload: response.data,
      });
      
      toast.success('Update added successfully!');
      return response.data;
    } catch (error) {
      const errorMessage = error.response?.data?.message || 'Failed to add update';
      toast.error(errorMessage);
      throw error;
    }
  };

  // Submit "Done Work" (Deliverables) linked to milestones
  const submitProjectWork = async (projectId, workData) => {
    try {
      const response = await api.post(`/api/projects/${projectId}/work`, workData);
      
      dispatch({
        type: PROJECT_ACTIONS.SUBMIT_WORK,
        payload: response.data,
      });
      
      toast.success('Work submitted and logged successfully!');
      return response.data;
    } catch (error) {
      const errorMessage = error.response?.data?.message || 'Failed to submit work';
      toast.error(errorMessage);
      throw error;
    }
  };

  // Update project milestone status
  const updateMilestoneStatus = async (projectId, milestoneId, status) => {
    try {
      const response = await api.patch(`/api/projects/${projectId}/milestones/${milestoneId}`, { status });
      
      dispatch({
        type: PROJECT_ACTIONS.UPDATE_MILESTONE,
        payload: { milestoneId, status },
      });
      
      toast.success(`Milestone marked as ${status}`);
      return response.data;
    } catch (error) {
      const errorMessage = error.response?.data?.message || 'Failed to update milestone';
      toast.error(errorMessage);
      throw error;
    }
  };

  // Update filters
  const updateFilters = (newFilters) => {
    dispatch({
      type: PROJECT_ACTIONS.SET_FILTERS,
      payload: newFilters,
    });
  };

  // Clear error
  const clearError = () => {
    dispatch({ type: PROJECT_ACTIONS.CLEAR_ERROR });
  };

  // Combined effect to handle all project fetching logic with debounce and persistence
  useEffect(() => {
    // Save filters to session storage whenever they change
    sessionStorage.setItem('projectFilters', JSON.stringify(state.filters));

    // Debounce the API call to prevent excessive requests (e.g., while typing in search)
    const debounceTimer = setTimeout(() => {
      fetchProjects(state.filters);
    }, 400);

    // Cleanup timer if filters change again before the timeout completes
    return () => clearTimeout(debounceTimer);
  }, [state.filters, fetchProjects]);

  const value = {
    ...state,
    fetchProjects,
    fetchProject,
    createProject,
    updateProject,
    deleteProject,
    applyToProject,
    withdrawApplication,
    acceptApplication,
    addProjectUpdate,
    getSuggestedRoles,
    submitProjectWork,
    updateMilestoneStatus,
    updateFilters,
    clearError,
  };

  return <ProjectContext.Provider value={value}>{children}</ProjectContext.Provider>;
};

// Custom hook to use project context
export const useProject = () => {
  const context = useContext(ProjectContext);
  if (!context) {
    throw new Error('useProject must be used within a ProjectProvider');
  }
  return context;
};

export default ProjectContext;
