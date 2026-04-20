import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useProject } from '../contexts/ProjectContext';
import {
  BriefcaseIcon,
  UserGroupIcon,
  DocumentTextIcon,
  StarIcon,
  ChartBarIcon,
  PlusCircleIcon,
  ClockIcon,
  CheckCircleIcon,
  ExclamationTriangleIcon,
  ArrowRightIcon,
  CalendarIcon,
  CurrencyDollarIcon,
  XCircleIcon
} from '@heroicons/react/24/outline';
import { ClipLoader } from 'react-spinners';

const Dashboard = () => {
  const { user, api } = useAuth();
  const { projects, fetchProjects } = useProject();
  
  const [dashboardData, setDashboardData] = useState({
    myProjects: [],
    myApplications: [],
    myCommitments: [],
    recentActivity: [],
    stats: {
      totalProjects: 0,
      activeProjects: 0,
      completedProjects: 0,
      totalApplications: 0,
      acceptedApplications: 0,
      activeCommitments: 0
    }
  });
  const [isLoading, setIsLoading] = useState(true);

  const fetchDashboardData = useCallback(async () => {
    if (!user) return;
    
    setIsLoading(true);
    try {
      // Fetch user's projects
      const projectsResponse = await api.get('/api/users/my-projects');
      const userProjects = projectsResponse.data;

      // Fetch user's applications
      const applicationsResponse = await api.get('/api/users/my-applications');
      const userApplications = applicationsResponse.data;

      // Fetch commitment letters
      const commitmentsResponse = await api.get('/api/users/my-commitment-letters');
      const userCommitments = commitmentsResponse.data;

      // Calculate stats
      const stats = {
        totalProjects: userProjects.length,
        activeProjects: userProjects.filter(p => p.status === 'in_progress').length,
        completedProjects: userProjects.filter(p => p.status === 'completed').length,
        totalApplications: userApplications.length,
        acceptedApplications: userApplications.filter(a => a.application.status === 'accepted').length,
        activeCommitments: userCommitments.filter(c => c.status === 'active').length
      };

      // Create recent activity
      const recentActivity = [
        ...userProjects.map(p => ({
          type: 'project',
          title: `Created project: ${p.title}`,
          date: p.createdAt,
          status: p.status
        })),
        ...userApplications.map(a => ({
          type: 'application',
          title: `Applied for ${a.role} at ${a.project.title}`,
          date: a.appliedAt,
          status: a.application.status
        })),
        ...userCommitments.map(c => ({
          type: 'commitment',
          title: `Commitment letter for ${c.role} at ${c.project.title}`,
          date: c.issuedAt,
          status: c.status
        }))
      ].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 5);

      setDashboardData({
        myProjects: userProjects,
        myApplications: userApplications,
        myCommitments: userCommitments,
        recentActivity,
        stats
      });
    } catch (error) {
      console.error('Failed to fetch dashboard data:', error);
    } finally {
      setIsLoading(false);
    }
  }, [user, api]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  const getStatusColor = (status) => {
    switch (status) {
      case 'active':
      case 'in_progress':
        return 'bg-blue-100 text-blue-800';
      case 'completed':
      case 'accepted':
      case 'fulfilled':
        return 'bg-green-100 text-green-800';
      case 'pending':
        return 'bg-yellow-100 text-yellow-800';
      case 'cancelled':
      case 'rejected':
      case 'breached':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getActivityIcon = (type) => {
    switch (type) {
      case 'project':
        return <BriefcaseIcon className="h-5 w-5" />;
      case 'application':
        return <DocumentTextIcon className="h-5 w-5" />;
      case 'commitment':
        return <CheckCircleIcon className="h-5 w-5" />;
      default:
        return <ClockIcon className="h-5 w-5" />;
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <ClipLoader color="#3b82f6" size={50} />
          <p className="mt-4 text-gray-600">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-600">
          Welcome back, {user?.firstName}! Here's an overview of your activity.
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0 bg-primary-100 rounded-lg p-3">
              <BriefcaseIcon className="h-6 w-6 text-primary-600" />
            </div>
            <div className="ml-4">
              <p className="text-2xl font-bold text-gray-900">{dashboardData.stats.totalProjects}</p>
              <p className="text-sm text-gray-600">Total Projects</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0 bg-green-100 rounded-lg p-3">
              <CheckCircleIcon className="h-6 w-6 text-green-600" />
            </div>
            <div className="ml-4">
              <p className="text-2xl font-bold text-gray-900">{dashboardData.stats.completedProjects}</p>
              <p className="text-sm text-gray-600">Completed Projects</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0 bg-yellow-100 rounded-lg p-3">
              <DocumentTextIcon className="h-6 w-6 text-yellow-600" />
            </div>
            <div className="ml-4">
              <p className="text-2xl font-bold text-gray-900">{dashboardData.stats.totalApplications}</p>
              <p className="text-sm text-gray-600">Applications</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0 bg-blue-100 rounded-lg p-3">
              <UserGroupIcon className="h-6 w-6 text-blue-600" />
            </div>
            <div className="ml-4">
              <p className="text-2xl font-bold text-gray-900">{dashboardData.stats.activeCommitments}</p>
              <p className="text-sm text-gray-600">Active Commitments</p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Recent Activity */}
        <div className="lg:col-span-2">
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-semibold text-gray-900">Recent Activity</h2>
              <Link to="/profile" className="text-sm text-primary-600 hover:text-primary-500">
                View all
              </Link>
            </div>

            {dashboardData.recentActivity.length === 0 ? (
              <div className="text-center py-8">
                <ClockIcon className="mx-auto h-12 w-12 text-gray-400" />
                <h3 className="mt-2 text-sm font-medium text-gray-900">No recent activity</h3>
                <p className="mt-1 text-sm text-gray-500">
                  Get started by creating a project or applying for roles.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {dashboardData.recentActivity.map((activity, index) => (
                  <div key={index} className="flex items-start space-x-3">
                    <div className="flex-shrink-0">
                      <div className="flex items-center justify-center h-8 w-8 rounded-full bg-gray-100">
                        {getActivityIcon(activity.type)}
                      </div>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-gray-900">{activity.title}</p>
                      <div className="flex items-center mt-1 space-x-2">
                        <span className="text-xs text-gray-500">
                          {new Date(activity.date).toLocaleDateString()}
                        </span>
                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${getStatusColor(activity.status)}`}>
                          {activity.status}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Quick Actions */}
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mt-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-6">Quick Actions</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {user?.role === 'CEO' && (
                <Link
                  to="/create-project"
                  className="flex items-center justify-center px-4 py-3 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
                >
                  <PlusCircleIcon className="h-5 w-5 mr-2" />
                  Create Project
                </Link>
              )}
              <Link
                to="/"
                className="flex items-center justify-center px-4 py-3 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
              >
                <BriefcaseIcon className="h-5 w-5 mr-2" />
                Browse Projects
              </Link>
              <Link
                to="/commitment-letters"
                className="flex items-center justify-center px-4 py-3 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
              >
                <DocumentTextIcon className="h-5 w-5 mr-2" />
                My Commitments
              </Link>
              <Link
                to="/profile"
                className="flex items-center justify-center px-4 py-3 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
              >
                <UserGroupIcon className="h-5 w-5 mr-2" />
                Edit Profile
              </Link>
            </div>
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Pending Items */}
          {(dashboardData.myApplications.some(a => a.application.status === 'pending') ||
            dashboardData.myCommitments.some(c => c.status === 'active')) && (
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Pending Items</h2>
              <div className="space-y-3">
                {dashboardData.myApplications
                  .filter(a => a.application.status === 'pending')
                  .slice(0, 3)
                  .map((application, index) => (
                    <div key={index} className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-gray-900">
                          {application.project.title}
                        </p>
                        <p className="text-xs text-gray-500">Application pending</p>
                      </div>
                      <ExclamationTriangleIcon className="h-5 w-5 text-yellow-500" />
                    </div>
                  ))}
                {dashboardData.myCommitments
                  .filter(c => c.status === 'active')
                  .slice(0, 2)
                  .map((commitment, index) => (
                    <div key={index} className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-gray-900">
                          {commitment.project.title}
                        </p>
                        <p className="text-xs text-gray-500">Active commitment</p>
                      </div>
                      <CheckCircleIcon className="h-5 w-5 text-blue-500" />
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* Recent Projects */}
          {dashboardData.myProjects.length > 0 && (
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-gray-900">Recent Projects</h2>
                <Link to="/profile" className="text-sm text-primary-600 hover:text-primary-500">
                  View all
                </Link>
              </div>
              <div className="space-y-3">
                {dashboardData.myProjects.slice(0, 3).map((project) => (
                  <div key={project._id} className="border-b border-gray-100 pb-3 last:border-0">
                    <h3 className="text-sm font-medium text-gray-900">{project.title}</h3>
                    <p className="text-xs text-gray-500 mt-1">{project.category}</p>
                    <div className="flex items-center justify-between mt-2">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${getStatusColor(project.status)}`}>
                        {project.status.replace('_', ' ')}
                      </span>
                      <Link
                        to={`/project/${project._id}`}
                        className="text-xs text-primary-600 hover:text-primary-500"
                      >
                        View
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Verification Status */}
          {user && !user.isVerified && user.verificationStatus !== 'pending' && user.verificationStatus !== 'rejected' && (
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6">
              <div className="flex items-center mb-4">
                <ExclamationTriangleIcon className="h-5 w-5 text-yellow-600 mr-2" />
                <h2 className="text-lg font-semibold text-yellow-900">Complete Your Profile</h2>
              </div>
              <p className="text-sm text-yellow-800 mb-4">
                Verify your identity to unlock all features and increase your credibility.
              </p>
              <Link
                to="/verify-identity"
                className="w-full flex items-center justify-center px-4 py-2 bg-yellow-600 text-white rounded-lg hover:bg-yellow-700"
              >
                Verify Identity
              </Link>
            </div>
          )}

          {/* Verification Pending Status */}
          {user && !user.isVerified && user.verificationStatus === 'pending' && (
            <div className="bg-orange-50 border border-orange-200 rounded-lg p-6">
              <div className="flex items-center mb-4">
                <ClockIcon className="h-5 w-5 text-orange-600 mr-2" />
                <h2 className="text-lg font-semibold text-orange-900">Verification Pending</h2>
              </div>
              <p className="text-sm text-orange-800 mb-4">
                Your identity verification has been submitted and is under review. You'll be notified once approved.
              </p>
              <div className="w-full flex items-center justify-center px-4 py-2 bg-orange-600 text-white rounded-lg">
                <ClockIcon className="h-4 w-4 mr-2" />
                Under Review
              </div>
            </div>
          )}

          {/* Verification Rejected Status */}
          {user && !user.isVerified && user.verificationStatus === 'rejected' && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-6">
              <div className="flex items-center mb-4">
                <XCircleIcon className="h-5 w-5 text-red-600 mr-2" />
                <h2 className="text-lg font-semibold text-red-900">Verification Rejected</h2>
              </div>
              <p className="text-sm text-red-800 mb-4">
                Your identity verification was rejected. Please review the requirements and resubmit your verification documents.
              </p>
              <Link
                to="/verify-identity"
                className="w-full flex items-center justify-center px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
              >
                <XCircleIcon className="h-4 w-4 mr-2" />
                Resubmit Verification
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
