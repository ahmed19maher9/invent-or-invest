import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import {
  CameraIcon,
  BriefcaseIcon,
  StarIcon,
  DocumentTextIcon,
  ShieldCheckIcon,
  PencilIcon,
  XCircleIcon
} from '@heroicons/react/24/outline';
import { ClipLoader } from 'react-spinners';

const Profile = () => {
  const { userId } = useParams();
  const { user, updateUser, api } = useAuth();
  const navigate = useNavigate();
  const [isEditing, setIsEditing] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');
  const [projects, setProjects] = useState([]);
  const [applications, setApplications] = useState([]);
  const [commitmentLetters, setCommitmentLetters] = useState([]);
  const [reputationData, setReputationData] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [profileUser, setProfileUser] = useState(null);
  const [isProfileLoading, setIsProfileLoading] = useState(false);

  // Determine if viewing own profile or someone else's
  const isOwnProfile = !userId || (user && (userId === user._id || userId === user.id));
  const displayUser = isOwnProfile ? user : profileUser;

  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    bio: '',
    skills: [],
    role: 'Inventor',
    experience: {
      years: 0,
      level: 'Junior'
    },
    location: {
      country: '',
      city: ''
    },
    portfolio: {
      website: '',
      linkedin: '',
      github: '',
      other: ''
    }
  });

  const [newSkill, setNewSkill] = useState('');

  // Fetch other user's profile data when userId is provided
  useEffect(() => {
    const fetchOtherUserProfile = async () => {
      if (!userId || isOwnProfile) return;
      
      setIsProfileLoading(true);
      try {
        const response = await api.get(`/api/users/${userId}`);
        if (response.data) {
          setProfileUser(response.data);
        }
      } catch (error) {
        console.error('Error fetching user profile:', error);
        // Redirect to own profile if user not found
        navigate('/profile');
      } finally {
        setIsProfileLoading(false);
      }
    };

    fetchOtherUserProfile();
  }, [userId, isOwnProfile, api, navigate]);

  useEffect(() => {
    if (user && isOwnProfile) {
      setFormData({
        firstName: user.firstName || '',
        lastName: user.lastName || '',
        bio: user.bio || '',
        skills: user.skills || [],
        role: user.role || 'Inventor',
        experience: user.experience || { years: 0, level: 'Junior' },
        location: user.location || { country: '', city: '' },
        portfolio: user.portfolio || { website: '', linkedin: '', github: '', other: '' }
      });
    }
  }, [user, isOwnProfile]);

  useEffect(() => {
    const fetchUserData = async () => {
      if (!user || !user._id) return;
      
      setIsLoading(true);
      try {
        // Fetch user's projects
        const projectsResponse = await api.get('/api/users/my-projects');
        setProjects(projectsResponse.data);

        // Fetch user's applications
        const applicationsResponse = await api.get('/api/users/my-applications');
        setApplications(applicationsResponse.data);

        // Fetch commitment letters
        const lettersResponse = await api.get('/api/users/my-commitment-letters');
        setCommitmentLetters(lettersResponse.data);

        // Fetch reputation data
        const reputationResponse = await api.get(`/api/reputation/user/${user._id}`);
        setReputationData(reputationResponse.data);
      } catch (error) {
        console.error('Failed to fetch user data:', error);
      } finally {
        setIsLoading(false);
      }
    };

    if (user && user._id) {
      fetchUserData();
    }
  }, [user, api]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    
    if (name.includes('.')) {
      const [parent, child] = name.split('.');
      setFormData(prev => ({
        ...prev,
        [parent]: {
          ...prev[parent],
          [child]: value
        }
      }));
    } else {
      setFormData(prev => ({
        ...prev,
        [name]: value
      }));
    }
  };

  const handleAddSkill = () => {
    if (newSkill.trim() && !formData.skills.includes(newSkill.trim())) {
      setFormData(prev => ({
        ...prev,
        skills: [...prev.skills, newSkill.trim()]
      }));
      setNewSkill('');
    }
  };

  const handleRemoveSkill = (index) => {
    setFormData(prev => ({
      ...prev,
      skills: prev.skills.filter((_, i) => i !== index)
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsUpdating(true);
    
    try {
      await updateUser(formData);
      setIsEditing(false);
    } catch (error) {
      console.error('Failed to update profile:', error);
    } finally {
      setIsUpdating(false);
    }
  };

  const getReputationColor = (score) => {
    if (score >= 80) return 'text-green-600';
    if (score >= 60) return 'text-yellow-600';
    if (score >= 40) return 'text-orange-600';
    return 'text-red-600';
  };

  const getVerificationStatusColor = (status) => {
    switch (status) {
      case 'verified':
        return 'bg-green-100 text-green-800';
      case 'pending':
        return 'bg-yellow-100 text-yellow-800';
      case 'rejected':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  if (isLoading || isProfileLoading || !displayUser) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <ClipLoader color="#3b82f6" size={50} />
          <p className="mt-4 text-gray-600">{isProfileLoading ? 'Fetching profile...' : 'Loading...'}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Profile</h1>
        <p className="text-gray-600">Manage your professional profile and track your progress</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Profile Card */}
        <div className="lg:col-span-1">
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <div className="text-center">
              <div className="relative inline-block">
                <div className="h-24 w-24 rounded-full bg-primary-500 flex items-center justify-center mx-auto">
                  <span className="text-white text-3xl font-bold">
                    {displayUser.firstName?.[0] || ''}{displayUser.lastName?.[0] || ''}
                  </span>
                </div>
                {isOwnProfile && (
                  <button className="absolute bottom-0 right-0 bg-primary-600 text-white p-2 rounded-full hover:bg-primary-700">
                    <CameraIcon className="h-4 w-4" />
                  </button>
                )}
              </div>
              
              <h2 className="mt-4 text-xl font-bold text-gray-900">
                {displayUser.firstName} {displayUser.lastName}
              </h2>
              <p className="text-gray-600">{displayUser.role}</p>
              
              {/* Verification Status */}
              <div className="mt-4">
                <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${getVerificationStatusColor(displayUser.verificationStatus)}`}>
                  <ShieldCheckIcon className="h-4 w-4 mr-1" />
                  {(displayUser.verificationStatus || 'unverified').charAt(0).toUpperCase() + (displayUser.verificationStatus || 'unverified').slice(1)}
                </span>
              </div>

              {/* Reputation Score */}
              {reputationData && (
                <div className="mt-6">
                  <div className="flex items-center justify-center">
                    <StarIcon className={`h-8 w-8 ${getReputationColor(reputationData.score)}`} />
                    <span className={`ml-2 text-3xl font-bold ${getReputationColor(reputationData.score)}`}>
                      {reputationData.score}
                    </span>
                  </div>
                  <p className="text-sm text-gray-600 mt-1">Reputation Score</p>
                </div>
              )}

              {/* Stats */}
              <div className="mt-6 grid grid-cols-3 gap-4 text-center">
                <div>
                  <p className="text-2xl font-bold text-gray-900">{isOwnProfile ? projects.length : (displayUser.projects?.length || 0)}</p>
                  <p className="text-xs text-gray-600">Projects</p>
                </div>
                <div>
                  <p className="text-2xl font-bold text-gray-900">{applications.length}</p>
                  <p className="text-xs text-gray-600">Applications</p>
                </div>
                <div>
                  <p className="text-2xl font-bold text-gray-900">{commitmentLetters.length}</p>
                  <p className="text-xs text-gray-600">Commitments</p>
                </div>
              </div>
            </div>
          </div>

          {/* Badges */}
          {reputationData?.badges && reputationData.badges.length > 0 && (
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mt-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Achievements</h3>
              <div className="space-y-3">
                {reputationData.badges.map((badge, index) => (
                  <div key={index} className="flex items-center">
                    <span className="text-2xl mr-3">{badge.icon}</span>
                    <div>
                      <p className="text-sm font-medium text-gray-900">{badge.name}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Main Content */}
        <div className="lg:col-span-2">
          {/* Tabs */}
          <div className="bg-white rounded-lg shadow-sm border border-gray-200">
            <div className="border-b border-gray-200">
              <nav className="flex -mb-px">
                {(isOwnProfile 
                  ? ['overview', 'projects', 'applications', 'commitments'] 
                  : ['overview', 'projects']
                ).map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={`py-4 px-6 border-b-2 font-medium text-sm ${
                      activeTab === tab
                        ? 'border-primary-500 text-primary-600'
                        : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                    }`}
                  >
                    {tab.charAt(0).toUpperCase() + tab.slice(1)}
                  </button>
                ))}
              </nav>
            </div>

            <div className="p-6">
              {/* Overview Tab */}
              {activeTab === 'overview' && (
                <div>
                  <div className="flex items-center justify-between mb-6">
                    <h3 className="text-lg font-semibold text-gray-900">Profile Information</h3>
                    {isOwnProfile && !isEditing ? (
                      <button
                        onClick={() => setIsEditing(true)}
                        className="flex items-center px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50"
                      >
                        <PencilIcon className="h-4 w-4 mr-2" />
                        Edit Profile
                      </button>
                    ) : isOwnProfile && (
                      <div className="flex space-x-2">
                        <button
                          onClick={() => setIsEditing(false)}
                          className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={handleSubmit}
                          disabled={isUpdating}
                          className="px-4 py-2 bg-primary-600 text-white rounded-lg text-sm font-medium hover:bg-primary-700 disabled:opacity-50"
                        >
                          {isUpdating ? 'Saving...' : 'Save Changes'}
                        </button>
                      </div>
                    )}
                  </div>

                  {isEditing ? (
                    <form onSubmit={handleSubmit} className="space-y-6">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            First Name
                          </label>
                          <input
                            type="text"
                            name="firstName"
                            value={formData.firstName}
                            onChange={handleChange}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Last Name
                          </label>
                          <input
                            type="text"
                            name="lastName"
                            value={formData.lastName}
                            onChange={handleChange}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Bio
                        </label>
                        <textarea
                          name="bio"
                          value={formData.bio}
                          onChange={handleChange}
                          rows={4}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                          placeholder="Tell us about yourself..."
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Account Type
                        </label>
                        <select
                          name="role"
                          value={formData.role}
                          onChange={handleChange}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                        >
                          <option value="Inventor">Inventor - Apply to join projects</option>
                          <option value="Investor">Investor - Fund projects</option>
                          <option value="Creator">Creator - Create, manage and lead projects</option>
                        </select>
                        <p className="mt-1 text-sm text-gray-500">
                          Choose your account type. You can change this anytime.
                        </p>
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Skills
                        </label>
                        <div className="flex gap-2 mb-2">
                          <input
                            type="text"
                            value={newSkill}
                            onChange={(e) => setNewSkill(e.target.value)}
                            onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddSkill())}
                            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                            placeholder="Add a skill"
                          />
                          <button
                            type="button"
                            onClick={handleAddSkill}
                            className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
                          >
                            Add
                          </button>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {formData.skills.map((skill, index) => (
                            <span
                              key={index}
                              className="inline-flex items-center px-3 py-1 rounded-full text-sm bg-primary-100 text-primary-800"
                            >
                              {skill}
                              <button
                                type="button"
                                onClick={() => handleRemoveSkill(index)}
                                className="ml-2 text-primary-600 hover:text-primary-800"
                              >
                                <XCircleIcon className="h-4 w-4" />
                              </button>
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Experience Level
                          </label>
                          <select
                            name="experience.level"
                            value={formData.experience.level}
                            onChange={handleChange}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                          >
                            <option value="Junior">Junior</option>
                            <option value="Mid-level">Mid-level</option>
                            <option value="Senior">Senior</option>
                            <option value="Expert">Expert</option>
                            <option value="Executive">Executive</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Years of Experience
                          </label>
                          <input
                            type="number"
                            name="experience.years"
                            value={formData.experience.years}
                            onChange={handleChange}
                            min="0"
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            City
                          </label>
                          <input
                            type="text"
                            name="location.city"
                            value={formData.location.city}
                            onChange={handleChange}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Country
                          </label>
                          <input
                            type="text"
                            name="location.country"
                            value={formData.location.country}
                            onChange={handleChange}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Website
                          </label>
                          <input
                            type="url"
                            name="portfolio.website"
                            value={formData.portfolio.website}
                            onChange={handleChange}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            LinkedIn
                          </label>
                          <input
                            type="url"
                            name="portfolio.linkedin"
                            value={formData.portfolio.linkedin}
                            onChange={handleChange}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                          />
                        </div>
                      </div>
                    </form>
                  ) : (
                    <div className="space-y-6">
                      <div>
                        <h4 className="text-sm font-medium text-gray-700 mb-2">About</h4>
                        <p className="text-gray-900">
                          {displayUser?.bio || 'No bio provided yet.'}
                        </p>
                      </div>

                      {displayUser?.skills && displayUser.skills.length > 0 && (
                        <div>
                          <h4 className="text-sm font-medium text-gray-700 mb-2">Skills</h4>
                          <div className="flex flex-wrap gap-2">
                            {displayUser.skills?.map((skill, index) => (
                              <span
                                key={index}
                                className="inline-flex items-center px-3 py-1 rounded-full text-sm bg-primary-100 text-primary-800"
                              >
                                {skill}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                          <h4 className="text-sm font-medium text-gray-700 mb-2">Experience</h4>
                          <p className="text-gray-900">
                            {displayUser.experience?.level} • {displayUser.experience?.years || 0} years
                          </p>
                        </div>
                        <div>
                          <h4 className="text-sm font-medium text-gray-700 mb-2">Location</h4>
                          <p className="text-gray-900">
                            {displayUser.location?.city && displayUser.location?.country 
                              ? `${displayUser.location.city}, ${displayUser.location.country}`
                              : displayUser.location?.country || 'Location not specified'
                            }
                          </p>
                        </div>
                      </div>

                      {(displayUser.portfolio?.website || displayUser.portfolio?.linkedin) && (
                        <div>
                          <h4 className="text-sm font-medium text-gray-700 mb-2">Portfolio</h4>
                          <div className="space-y-2">
                            {displayUser.portfolio?.website && (
                              <a
                                href={displayUser.portfolio.website}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-primary-600 hover:text-primary-700"
                              >
                                Website
                              </a>
                            )}
                            {displayUser.portfolio?.linkedin && (
                              <a
                                href={displayUser.portfolio.linkedin}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-primary-600 hover:text-primary-700"
                              >
                                LinkedIn
                              </a>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Projects Tab */}
              {activeTab === 'projects' && (
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">
                    {isOwnProfile ? 'My Projects' : `${displayUser?.firstName || 'User'}'s Projects`}
                  </h3>
                  {isLoading || isProfileLoading ? (
                    <div className="text-center py-8">
                      <ClipLoader color="#3b82f6" size={30} />
                    </div>
                  ) : (isOwnProfile ? projects : (displayUser?.projects || [])).length === 0 ? (
                    <div className="text-center py-8">
                      <BriefcaseIcon className="mx-auto h-12 w-12 text-gray-400" />
                      <h3 className="mt-2 text-sm font-medium text-gray-900">No projects yet</h3>
                      <p className="mt-1 text-sm text-gray-500">
                        {isOwnProfile && user.role === 'Creator' ? 'Create your first project to get started.' : 'No projects found for this user.'}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {(isOwnProfile ? projects : (displayUser?.projects || [])).map((project) => (
                        <div key={project._id} className="border border-gray-200 rounded-lg p-4">
                          <div className="flex items-start justify-between">
                            <div>
                              <h4 className="font-medium text-gray-900">{project.title}</h4>
                              <p className="text-sm text-gray-600 mt-1">{project.shortDescription}</p>
                              <div className="flex items-center mt-2 space-x-4">
                                <span className="text-sm text-gray-500">
                                  {project.category}
                                </span>
                                <span className={`inline-flex items-center px-2 py-1 rounded text-xs font-medium ${
                                  project.status === 'completed' 
                                    ? 'bg-green-100 text-green-800'
                                    : project.status === 'in_progress'
                                    ? 'bg-blue-100 text-blue-800'
                                    : 'bg-yellow-100 text-yellow-800'
                                }`}>
                                  {project.status.replace('_', ' ')}
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Applications Tab */}
              {activeTab === 'applications' && (
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">My Applications</h3>
                  {isLoading ? (
                    <div className="text-center py-8">
                      <ClipLoader color="#3b82f6" size={30} />
                    </div>
                  ) : applications.length === 0 ? (
                    <div className="text-center py-8">
                      <DocumentTextIcon className="mx-auto h-12 w-12 text-gray-400" />
                      <h3 className="mt-2 text-sm font-medium text-gray-900">No applications yet</h3>
                      <p className="mt-1 text-sm text-gray-500">
                        Apply for projects to see them here.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {applications.map((application, index) => (
                        <div key={index} className="border border-gray-200 rounded-lg p-4">
                          <div className="flex items-start justify-between">
                            <div>
                              <h4 className="font-medium text-gray-900">{application.project.title}</h4>
                              <p className="text-sm text-gray-600 mt-1">Applied for: {application.role}</p>
                              <p className="text-sm text-gray-500 mt-1">
                                Applied: {new Date(application.appliedAt).toLocaleDateString()}
                              </p>
                            </div>
                            <span className={`inline-flex items-center px-2 py-1 rounded text-xs font-medium ${
                              application.application.status === 'accepted'
                                ? 'bg-green-100 text-green-800'
                                : 'bg-yellow-100 text-yellow-800'
                            }`}>
                              {application.application.status}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Commitments Tab */}
              {activeTab === 'commitments' && (
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">My Commitment Letters</h3>
                  {isLoading ? (
                    <div className="text-center py-8">
                      <ClipLoader color="#3b82f6" size={30} />
                    </div>
                  ) : commitmentLetters.length === 0 ? (
                    <div className="text-center py-8">
                      <DocumentTextIcon className="mx-auto h-12 w-12 text-gray-400" />
                      <h3 className="mt-2 text-sm font-medium text-gray-900">No commitment letters</h3>
                      <p className="mt-1 text-sm text-gray-500">
                        Get accepted to projects to receive commitment letters.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {commitmentLetters.map((letter) => (
                        <div key={letter._id} className="border border-gray-200 rounded-lg p-4">
                          <div className="flex items-start justify-between">
                            <div>
                              <h4 className="font-medium text-gray-900">{letter.project.title}</h4>
                              <p className="text-sm text-gray-600 mt-1">Role: {letter.role}</p>
                              <p className="text-sm text-gray-500 mt-1">
                                Share: {letter.sharePercentage}%
                              </p>
                              <p className="text-sm text-gray-500 mt-1">
                                Issued: {new Date(letter.issuedAt).toLocaleDateString()}
                              </p>
                            </div>
                            <span className={`inline-flex items-center px-2 py-1 rounded text-xs font-medium ${
                              letter.status === 'active'
                                ? 'bg-green-100 text-green-800'
                                : letter.status === 'fulfilled'
                                ? 'bg-blue-100 text-blue-800'
                                : 'bg-gray-100 text-gray-800'
                            }`}>
                              {letter.status}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Profile;
