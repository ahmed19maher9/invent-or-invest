import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useProject } from '../contexts/ProjectContext';
import toast from 'react-hot-toast';
import {
  PlusIcon,
  XMarkIcon,
  ChevronDownIcon,
  InformationCircleIcon,
  CurrencyDollarIcon,
  CalendarIcon,
  MapPinIcon,
  GlobeAltIcon,
  DocumentTextIcon
} from '@heroicons/react/24/outline';
import { ClipLoader } from 'react-spinners';

const CreateProject = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { categories, createProject, getSuggestedRoles } = useProject();
  const toastShown = useRef(false);

  // Check if user is verified Creator
  useEffect(() => {
    if (user?.role !== 'Creator') {
      // Show toast message before redirecting
      if (!toastShown.current) {
        toast('To create projects, please change your account type to Creator or you can browse the existing projects and apply to join them');
        toastShown.current = true;
      }
      navigate('/dashboard');
      return;
    }
    if (!user?.isVerified) {
      navigate('/verify-identity');
      return;
    }
  }, [user, navigate]);

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    shortDescription: '',
    category: '',
    requiredRoles: [],
    investment: {
      required: 0,
      investors: []
    },
    timeline: {
      startDate: '',
      endDate: '',
      milestones: []
    },
    tags: [],
    location: '',
    remote: true,
    visibility: 'public',
    revenueSharing: {
      model: 'equity',
      details: ''
    },
    legal: {
      terms: '',
      ndaRequired: false,
      jurisdiction: ''
    }
  });

  const [currentRole, setCurrentRole] = useState({
    role: '',
    sharePercentage: 0,
    description: '',
    requirements: []
  });

  const [currentRequirement, setCurrentRequirement] = useState('');
  const [currentTag, setCurrentTag] = useState('');
  const [currentMilestone, setCurrentMilestone] = useState({
    title: '',
    description: '',
    dueDate: ''
  });

  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    
    if (name.includes('.')) {
      const [parent, child] = name.split('.');
      setFormData(prev => ({
        ...prev,
        [parent]: {
          ...prev[parent],
          [child]: type === 'checkbox' ? checked : value
        }
      }));
    } else if (type === 'checkbox') {
      setFormData(prev => ({
        ...prev,
        [name]: checked
      }));
    } else {
      setFormData(prev => ({
        ...prev,
        [name]: value
      }));
    }
  };

  const addRole = () => {
    if (currentRole.role && currentRole.sharePercentage > 0) {
      setFormData(prev => ({
        ...prev,
        requiredRoles: [...prev.requiredRoles, { ...currentRole }]
      }));
      setCurrentRole({
        role: '',
        sharePercentage: 0,
        description: '',
        requirements: []
      });
    }
  };

  const removeRole = (index) => {
    setFormData(prev => ({
      ...prev,
      requiredRoles: prev.requiredRoles.filter((_, i) => i !== index)
    }));
  };

  const addRequirement = () => {
    if (currentRequirement.trim()) {
      setCurrentRole(prev => ({
        ...prev,
        requirements: [...prev.requirements, currentRequirement.trim()]
      }));
      setCurrentRequirement('');
    }
  };

  const removeRequirement = (index) => {
    setCurrentRole(prev => ({
      ...prev,
      requirements: prev.requirements.filter((_, i) => i !== index)
    }));
  };

  const addTag = () => {
    if (currentTag.trim() && !formData.tags.includes(currentTag.trim())) {
      setFormData(prev => ({
        ...prev,
        tags: [...prev.tags, currentTag.trim()]
      }));
      setCurrentTag('');
    }
  };

  const removeTag = (index) => {
    setFormData(prev => ({
      ...prev,
      tags: prev.tags.filter((_, i) => i !== index)
    }));
  };

  const addMilestone = () => {
    if (currentMilestone.title && currentMilestone.dueDate) {
      setFormData(prev => ({
        ...prev,
        timeline: {
          ...prev.timeline,
          milestones: [...prev.timeline.milestones, { ...currentMilestone }]
        }
      }));
      setCurrentMilestone({
        title: '',
        description: '',
        dueDate: ''
      });
    }
  };

  const removeMilestone = (index) => {
    setFormData(prev => ({
      ...prev,
      timeline: {
        ...prev.timeline,
        milestones: prev.timeline.milestones.filter((_, i) => i !== index)
      }
    }));
  };

  const calculateTotalShares = () => {
    const roleShares = formData.requiredRoles.reduce((total, role) => total + role.sharePercentage, 0);
    const investorShares = formData.investment.investors.reduce((total, investor) => total + investor.sharePercentage, 0);
    return roleShares + investorShares;
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData.title.trim()) newErrors.title = 'Title is required';
    if (!formData.description.trim()) newErrors.description = 'Description is required';
    if (!formData.shortDescription.trim()) newErrors.shortDescription = 'Short description is required';
    if (!formData.category) newErrors.category = 'Category is required';
    if (formData.requiredRoles.length === 0) newErrors.requiredRoles = 'At least one role is required';
    
    const totalShares = calculateTotalShares();
    if (totalShares > 100) {
      newErrors.shares = 'Total shares cannot exceed 100%';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!validateForm()) return;

    setIsSubmitting(true);
    try {
      await createProject(formData);
      navigate('/');
    } catch (error) {
      console.error('Failed to create project:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!user || user.role !== 'Creator') {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Access Denied</h2>
          <p className="text-gray-600">Only verified Creators can create projects.</p>
        </div>
      </div>
    );
  }

  if (!user.isVerified) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Verification Required</h2>
          <p className="text-gray-600 mb-4">You must verify your identity before creating projects.</p>
          <button
            onClick={() => navigate('/verify-identity')}
            className="btn-primary"
          >
            Verify Identity
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Create New Project</h1>
        <p className="text-gray-600">
          Share your innovative idea and build a team to bring it to life
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-8">
        {/* Basic Information */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">Basic Information</h2>
          
          <div className="grid grid-cols-1 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Project Title *
              </label>
              <input
                type="text"
                name="title"
                value={formData.title}
                onChange={handleInputChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                placeholder="Enter your project title"
              />
              {errors.title && <p className="mt-1 text-sm text-red-600">{errors.title}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Short Description *
              </label>
              <textarea
                name="shortDescription"
                value={formData.shortDescription}
                onChange={handleInputChange}
                rows={3}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                placeholder="Brief description (max 300 characters)"
              />
              {errors.shortDescription && <p className="mt-1 text-sm text-red-600">{errors.shortDescription}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Full Description *
              </label>
              <textarea
                name="description"
                value={formData.description}
                onChange={handleInputChange}
                rows={6}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                placeholder="Detailed description of your project"
              />
              {errors.description && <p className="mt-1 text-sm text-red-600">{errors.description}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Category *
              </label>
              <select
                name="category"
                value={formData.category}
                onChange={handleInputChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              >
                <option value="">Select a category</option>
                {categories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
              {errors.category && <p className="mt-1 text-sm text-red-600">{errors.category}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Tags
              </label>
              <div className="flex gap-2 mb-2">
                <input
                  type="text"
                  value={currentTag}
                  onChange={(e) => setCurrentTag(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addTag())}
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  placeholder="Add tags (press Enter)"
                />
                <button
                  type="button"
                  onClick={addTag}
                  className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
                >
                  Add
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {formData.tags.map((tag, index) => (
                  <span
                    key={index}
                    className="inline-flex items-center px-3 py-1 rounded-full text-sm bg-primary-100 text-primary-800"
                  >
                    #{tag}
                    <button
                      type="button"
                      onClick={() => removeTag(index)}
                      className="ml-2 text-primary-600 hover:text-primary-800"
                    >
                      <XMarkIcon className="h-4 w-4" />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Required Roles */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">Required Roles & Shares</h2>
          
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Role Title
                </label>
                <select
                  value={currentRole.role}
                  onChange={(e) => setCurrentRole(prev => ({ ...prev, role: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                >
                  <option value="">Select a role</option>
                  {getSuggestedRoles(formData.category).map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                </select>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Share Percentage (%)
                </label>
                <input
                  type="number"
                  value={currentRole.sharePercentage}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (value === '' || value === '-') {
                      setCurrentRole(prev => ({ ...prev, sharePercentage: 0 }));
                    } else {
                      const numValue = parseFloat(value);
                      setCurrentRole(prev => ({ ...prev, sharePercentage: isNaN(numValue) ? 0 : numValue }));
                    }
                  }}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  placeholder="0-100"
                  min="0"
                  max="100"
                  step="0.1"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Role Description
              </label>
              <textarea
                value={currentRole.description}
                onChange={(e) => setCurrentRole(prev => ({ ...prev, description: e.target.value }))}
                rows={3}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                placeholder="Describe the responsibilities and expectations for this role"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Requirements
              </label>
              <div className="flex gap-2 mb-2">
                <input
                  type="text"
                  value={currentRequirement}
                  onChange={(e) => setCurrentRequirement(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addRequirement())}
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  placeholder="Add requirement (press Enter)"
                />
                <button
                  type="button"
                  onClick={addRequirement}
                  className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
                >
                  Add
                </button>
              </div>
              <div className="space-y-1">
                {currentRole.requirements.map((req, index) => (
                  <div key={index} className="flex items-center justify-between bg-gray-50 px-3 py-2 rounded">
                    <span className="text-sm">{req}</span>
                    <button
                      type="button"
                      onClick={() => removeRequirement(index)}
                      className="text-red-600 hover:text-red-800"
                    >
                      <XMarkIcon className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={addRole}
              className="flex items-center px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
            >
              <PlusIcon className="h-5 w-5 mr-2" />
              Add Role
            </button>

            {/* Added Roles */}
            {formData.requiredRoles.length > 0 && (
              <div className="mt-6">
                <h3 className="text-lg font-medium text-gray-900 mb-4">Added Roles</h3>
                <div className="space-y-3">
                  {formData.requiredRoles.map((role, index) => (
                    <div key={index} className="border border-gray-200 rounded-lg p-4">
                      <div className="flex justify-between items-start">
                        <div className="flex-1">
                          <h4 className="font-medium text-gray-900">
                            {role.role} ({role.sharePercentage}%)
                          </h4>
                          {role.description && (
                            <p className="text-sm text-gray-600 mt-1">{role.description}</p>
                          )}
                          {role.requirements.length > 0 && (
                            <div className="mt-2">
                              <p className="text-sm font-medium text-gray-700">Requirements:</p>
                              <ul className="text-sm text-gray-600 list-disc list-inside">
                                {role.requirements.map((req, reqIndex) => (
                                  <li key={reqIndex}>{req}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => removeRole(index)}
                          className="ml-4 text-red-600 hover:text-red-800"
                        >
                          <XMarkIcon className="h-5 w-5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                
                <div className="mt-4 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                  <div className="flex items-center">
                    <InformationCircleIcon className="h-5 w-5 text-yellow-600 mr-2" />
                    <span className="text-sm text-yellow-800">
                      Total shares allocated: {calculateTotalShares()}% 
                      {calculateTotalShares() > 100 && ' (Exceeds 100%!)'}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {errors.requiredRoles && (
              <p className="mt-1 text-sm text-red-600">{errors.requiredRoles}</p>
            )}
            {errors.shares && (
              <p className="mt-1 text-sm text-red-600">{errors.shares}</p>
            )}
          </div>
        </div>

        {/* Investment */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">Investment Requirements</h2>
          
          <div className="space-y-4">
            <div className="flex items-center">
              <input
                type="checkbox"
                name="hasInvestment"
                id="hasInvestment"
                checked={formData.investment.required > 0}
                onChange={(e) => {
                  const hasInvestment = e.target.checked;
                  setFormData(prev => ({
                    ...prev,
                    investment: {
                      ...prev.investment,
                      required: hasInvestment ? 1000 : 0,
                      raised: prev.investment.raised || 0,
                      investors: prev.investment.investors || []
                    }
                  }));
                }}
                className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 rounded"
              />
              <label htmlFor="hasInvestment" className="ml-2 block text-sm text-gray-900">
                This project requires investment
              </label>
            </div>

            {/* Current Investment Amount (shown only when project doesn't require investment) */}
            {formData.investment.required === 0 && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Current Investment Amount ($)
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500">$</span>
                  <input
                    type="number"
                    name="investment.raised"
                    value={formData.investment.raised || 0}
                    onChange={handleInputChange}
                    className="w-full pl-8 pr-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                    placeholder="0"
                    min="0"
                    step="100"
                  />
                </div>
                <p className="mt-1 text-sm text-gray-500">
                  Amount already invested in this project (leave 0 if no investment yet)
                </p>
              </div>
            )}

            {formData.investment.required > 0 && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Required Investment Amount ($)
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500">$</span>
                  <input
                    type="number"
                    name="investment.required"
                    value={formData.investment.required}
                    onChange={(e) => {
                      const value = e.target.value;
                      if (value === '' || value === '-') {
                        setFormData(prev => ({
                          ...prev,
                          investment: {
                            ...prev.investment,
                            required: 1000
                          }
                        }));
                      } else {
                        const numValue = parseFloat(value);
                        setFormData(prev => ({
                          ...prev,
                          investment: {
                            ...prev.investment,
                            required: isNaN(numValue) || numValue < 1000 ? 1000 : numValue
                          }
                        }));
                      }
                    }}
                    className="w-full pl-8 pr-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                    placeholder="1000"
                    min="1000"
                    step="1"
                  />
                </div>
                <p className="mt-1 text-sm text-gray-500">
                  Enter the total investment amount needed for this project
                </p>
              </div>
            )}

            {/* Raised Amount (shown when project requires investment) */}
            {formData.investment.required > 0 && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Amount Already Raised ($)
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500">$</span>
                  <input
                    type="number"
                    name="investment.raised"
                    value={formData.investment.raised || 0}
                    onChange={handleInputChange}
                    className="w-full pl-8 pr-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                    placeholder="0"
                    min="0"
                    step="1"
                  />
                </div>
                <p className="mt-1 text-sm text-gray-500">
                  Amount already raised for this project (leave 0 if no investment yet)
                </p>
              </div>
            )}

            {/* Investment Progress Display */}
            {formData.investment.raised > 0 && (
              <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-blue-800">
                    Investment Progress:
                  </span>
                  <span className="text-sm font-bold text-blue-800">
                    ${formData.investment.raised.toLocaleString()}
                    {formData.investment.required > 0 && ` / $${formData.investment.required.toLocaleString()}`}
                  </span>
                </div>
                {formData.investment.required > 0 && (
                  <div className="mt-2">
                    <div className="w-full bg-blue-200 rounded-full h-2">
                      <div 
                        className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                        style={{ width: `${Math.min((formData.investment.raised / formData.investment.required) * 100, 100)}%` }}
                      />
                    </div>
                    <p className="text-xs text-blue-700 mt-1">
                      {Math.round((formData.investment.raised / formData.investment.required) * 100)}% funded
                    </p>
                  </div>
                )}
              </div>
            )}

            {formData.investment.required > 0 && (
              <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
                <div className="flex items-center">
                  <InformationCircleIcon className="h-5 w-5 text-green-600 mr-2" />
                  <span className="text-sm text-green-800">
                    Investors can apply to fund your project. You'll receive applications and can choose who to accept.
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Location & Work Type */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">Location & Work Type</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Location (if on-site)
              </label>
              <input
                type="text"
                name="location"
                value={formData.location}
                onChange={handleInputChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                placeholder="City, Country"
              />
            </div>

            <div className="flex items-center pt-6">
              <input
                type="checkbox"
                name="remote"
                id="remote"
                checked={formData.remote}
                onChange={handleInputChange}
                className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 rounded"
              />
              <label htmlFor="remote" className="ml-2 block text-sm text-gray-900">
                Remote work available
              </label>
            </div>
          </div>
        </div>

        {/* Advanced Settings */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <button
            type="button"
            onClick={() => setShowAdvanced(!showAdvanced)}
            className="flex items-center justify-between w-full text-left"
          >
            <h2 className="text-xl font-semibold text-gray-900">Advanced Settings</h2>
            <ChevronDownIcon className={`h-5 w-5 transform transition-transform ${showAdvanced ? 'rotate-180' : ''}`} />
          </button>

          {showAdvanced && (
            <div className="mt-6 space-y-6">
              {/* Timeline */}
              <div>
                <h3 className="text-lg font-medium text-gray-900 mb-4">Timeline</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Start Date
                    </label>
                    <input
                      type="date"
                      name="startDate"
                      value={formData.timeline.startDate}
                      onChange={(e) => handleInputChange({ target: { name: 'timeline.startDate', value: e.target.value } })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      End Date
                    </label>
                    <input
                      type="date"
                      name="endDate"
                      value={formData.timeline.endDate}
                      onChange={(e) => handleInputChange({ target: { name: 'timeline.endDate', value: e.target.value } })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                    />
                  </div>
                </div>
              </div>

              {/* Revenue Sharing */}
              <div>
                <h3 className="text-lg font-medium text-gray-900 mb-4">Revenue Sharing Model</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Model
                    </label>
                    <select
                      name="revenueSharing.model"
                      value={formData.revenueSharing.model}
                      onChange={handleInputChange}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                    >
                      <option value="equity">Equity</option>
                      <option value="profit_sharing">Profit Sharing</option>
                      <option value="royalty">Royalty</option>
                      <option value="hybrid">Hybrid</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Details
                    </label>
                    <input
                      type="text"
                      name="revenueSharing.details"
                      value={formData.revenueSharing.details}
                      onChange={handleInputChange}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                      placeholder="Additional details about revenue sharing"
                    />
                  </div>
                </div>
              </div>

              {/* Legal */}
              <div>
                <h3 className="text-lg font-medium text-gray-900 mb-4">Legal Information</h3>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Terms & Conditions
                    </label>
                    <textarea
                      name="legal.terms"
                      value={formData.legal.terms}
                      onChange={handleInputChange}
                      rows={4}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                      placeholder="Legal terms and conditions for the project"
                    />
                  </div>
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Jurisdiction
                      </label>
                      <input
                        type="text"
                        name="legal.jurisdiction"
                        value={formData.legal.jurisdiction}
                        onChange={handleInputChange}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                        placeholder="e.g., California, USA"
                      />
                    </div>
                    <div className="flex items-center pt-6">
                      <input
                        type="checkbox"
                        name="legal.ndaRequired"
                        id="ndaRequired"
                        checked={formData.legal.ndaRequired}
                        onChange={handleInputChange}
                        className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 rounded"
                      />
                      <label htmlFor="ndaRequired" className="ml-2 block text-sm text-gray-900">
                        NDA Required
                      </label>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Submit Button */}
        <div className="flex justify-end space-x-4">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="px-6 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="px-6 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
          >
            {isSubmitting ? (
              <>
                <ClipLoader color="#ffffff" size={20} className="mr-2" />
                Creating...
              </>
            ) : (
              'Create Project'
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

export default CreateProject;
