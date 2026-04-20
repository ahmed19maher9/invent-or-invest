import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext';
import {
  DocumentTextIcon,
  CheckCircleIcon,
  ClockIcon,
  XCircleIcon,
  ExclamationTriangleIcon,
  EyeIcon,
  CalendarIcon
} from '@heroicons/react/24/outline';
import { ClipLoader } from 'react-spinners';
import jsPDF from 'jspdf';

const CommitmentLetters = () => {
  const { user, api } = useAuth();
  const [letters, setLetters] = useState([]);
  const [selectedLetter, setSelectedLetter] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showBreachModal, setShowBreachModal] = useState(false);
  const [submittingLetters, setSubmittingLetters] = useState(new Set());
  const [isSubmittingBreach, setIsSubmittingBreach] = useState(false);
  const [breachForm, setBreachForm] = useState({
    reason: '',
    evidence: ['']
  });
  const [retryCount, setRetryCount] = useState(0);

  const fetchCommitmentLetters = useCallback(async () => {
    try {
      setIsLoading(true);
      const response = await api.get('/api/users/my-commitment-letters');
      setLetters(response.data);
      setRetryCount(0); // Reset retry count on success
    } catch (error) {
      console.error('Failed to fetch commitment letters:', error);
      // Don't set letters to empty array on error to preserve existing data
      if (error.response?.status === 429 && retryCount < 2) {
        // Rate limited - wait and retry (max 2 times)
        setRetryCount(prev => prev + 1);
        setTimeout(() => {
          fetchCommitmentLetters();
        }, 2000 * (retryCount + 1)); // Exponential backoff
      }
    } finally {
      setIsLoading(false);
    }
  }, [api, retryCount]);

  useEffect(() => {
    fetchCommitmentLetters();
  }, [user, fetchCommitmentLetters]);

  const getStatusColor = (status) => {
    switch (status) {
      case 'active':
        return 'bg-green-100 text-green-800';
      case 'fulfilled':
        return 'bg-blue-100 text-blue-800';
      case 'breached':
        return 'bg-red-100 text-red-800';
      case 'terminated':
        return 'bg-gray-100 text-gray-800';
      case 'draft':
        return 'bg-yellow-100 text-yellow-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'active':
        return <CheckCircleIcon className="h-5 w-5 text-green-600" />;
      case 'fulfilled':
        return <CheckCircleIcon className="h-5 w-5 text-blue-600" />;
      case 'breached':
        return <XCircleIcon className="h-5 w-5 text-red-600" />;
      case 'terminated':
        return <XCircleIcon className="h-5 w-5 text-gray-600" />;
      case 'draft':
        return <ClockIcon className="h-5 w-5 text-yellow-600" />;
      default:
        return <ClockIcon className="h-5 w-5 text-gray-600" />;
    }
  };

  const generatePDF = async (letter) => {
    const pdf = new jsPDF();
    
    // Add title
    pdf.setFontSize(20);
    pdf.text('COMMITMENT LETTER', 105, 20, { align: 'center' });
    
    // Add project info
    pdf.setFontSize(14);
    pdf.text(`Project: ${letter.project.title}`, 20, 40);
    pdf.text(`Role: ${letter.role}`, 20, 50);
    pdf.text(`Share Percentage: ${letter.sharePercentage}%`, 20, 60);
    
    // Add dates
    pdf.setFontSize(12);
    pdf.text(`Issued: ${new Date(letter.issuedAt).toLocaleDateString()}`, 20, 80);
    if (letter.acceptedAt) {
      pdf.text(`Accepted: ${new Date(letter.acceptedAt).toLocaleDateString()}`, 20, 90);
    }
    
    // Add terms
    pdf.setFontSize(14);
    pdf.text('Terms and Conditions:', 20, 110);
    pdf.setFontSize(11);
    const splitTerms = pdf.splitTextToSize(letter.terms, 170);
    pdf.text(splitTerms, 20, 120);
    
    // Add responsibilities
    let yPosition = 120 + (splitTerms.length * 5) + 10;
    pdf.setFontSize(14);
    pdf.text('Responsibilities:', 20, yPosition);
    pdf.setFontSize(11);
    letter.responsibilities.forEach((responsibility, index) => {
      yPosition += 7;
      const splitResp = pdf.splitTextToSize(`${index + 1}. ${responsibility}`, 170);
      pdf.text(splitResp, 20, yPosition);
      yPosition += (splitResp.length - 1) * 5;
    });
    
    // Add conditions
    yPosition += 10;
    pdf.setFontSize(14);
    pdf.text('Conditions:', 20, yPosition);
    pdf.setFontSize(11);
    letter.conditions.forEach((condition, index) => {
      yPosition += 7;
      const splitCond = pdf.splitTextToSize(`${index + 1}. ${condition}`, 170);
      pdf.text(splitCond, 20, yPosition);
      yPosition += (splitCond.length - 1) * 5;
    });
    
    // Add footer
    pdf.setFontSize(10);
    pdf.text('This is a legally binding document. Failure to fulfill obligations may result in permanent banning from the platform.', 20, 280);
    
    // Save the PDF
    pdf.save(`commitment-letter-${letter._id}.pdf`);
  };

  const viewLetterDetails = (letter) => {
    setSelectedLetter(letter);
    setShowModal(true);
  };

  const acceptLetter = async (letterId) => {
    try {
      setSubmittingLetters(prev => new Set(prev).add(letterId));
      await api.put(`/api/commitment-letters/${letterId}/accept`);
      
      // Update the letter in local state
      setLetters(prev => prev.map(letter => 
        letter._id === letterId 
          ? { ...letter, status: 'active', acceptedAt: new Date() }
          : letter
      ));
      
      // No need to refresh - local state update is sufficient
    } catch (error) {
      console.error('Failed to accept commitment letter:', error);
    } finally {
      setSubmittingLetters(prev => {
        const newSet = new Set(prev);
        newSet.delete(letterId);
        return newSet;
      });
    }
  };

  const completeDeliverable = async (letterId, deliverableId) => {
    try {
      setSubmittingLetters(prev => new Set(prev).add(letterId));
      await api.put(`/api/commitment-letters/${letterId}/deliverables/${deliverableId}/complete`);
      
      // Update the letter in local state
      setLetters(prev => prev.map(letter => {
        if (letter._id === letterId) {
          const updatedDeliverables = letter.deliverables?.map(d => 
            d._id === deliverableId 
              ? { ...d, completed: true, completedAt: new Date() }
              : d
          );
          
          // Check if all deliverables are completed
          const allCompleted = updatedDeliverables?.every(d => d.completed);
          
          return {
            ...letter,
            deliverables: updatedDeliverables,
            status: allCompleted ? 'fulfilled' : letter.status,
            fulfilledAt: allCompleted ? new Date() : letter.fulfilledAt
          };
        }
        return letter;
      }));
    } catch (error) {
      console.error('Failed to complete deliverable:', error);
    } finally {
      setSubmittingLetters(prev => {
        const newSet = new Set(prev);
        newSet.delete(letterId);
        return newSet;
      });
    }
  };

  const reportBreach = async (letterId) => {
    try {
      setIsSubmittingBreach(true);
      await api.post(`/api/commitment-letters/${letterId}/breach`, breachForm);
      
      // Update the letter in local state
      setLetters(prev => prev.map(letter => 
        letter._id === letterId 
          ? { ...letter, status: 'breached', breachedAt: new Date() }
          : letter
      ));
      
      setShowBreachModal(false);
      setBreachForm({ reason: '', evidence: [''] });
      
      // No need to refresh - local state update is sufficient
    } catch (error) {
      console.error('Failed to report breach:', error);
    } finally {
      setIsSubmittingBreach(false);
    }
  };

  const addEvidenceField = () => {
    setBreachForm(prev => ({
      ...prev,
      evidence: [...prev.evidence, '']
    }));
  };

  const updateEvidenceField = (index, value) => {
    setBreachForm(prev => ({
      ...prev,
      evidence: prev.evidence.map((evidence, i) => 
        i === index ? value : evidence
      )
    }));
  };

  const removeEvidenceField = (index) => {
    setBreachForm(prev => ({
      ...prev,
      evidence: prev.evidence.filter((_, i) => i !== index)
    }));
  };

  const openBreachModal = (letter) => {
    setSelectedLetter(letter);
    setShowBreachModal(true);
    // Reset form
    setBreachForm({ reason: '', evidence: [''] });
  };

  const getBreachContext = () => {
    if (!selectedLetter) return '';
    
    // Check if current user is the creator (issuer) or the recipient
    const isIssuer = selectedLetter.issuedBy?._id === user?._id;
    const isRecipient = selectedLetter.user?._id === user?._id;
    
    if (isIssuer) {
      return `You are reporting a breach by ${selectedLetter.user?.firstName || 'the user'} who committed to the ${selectedLetter.role} role.`;
    } else if (isRecipient) {
      return `You are reporting a breach by ${selectedLetter.issuedBy?.firstName || 'the creator'} who issued this commitment letter.`;
    }
    
    return 'You are reporting a breach of this commitment letter.';
  };

  const calculateCompletionPercentage = (letter) => {
    if (!letter.deliverables || letter.deliverables.length === 0) return 0;
    const completed = letter.deliverables.filter(d => d.completed).length;
    return Math.round((completed / letter.deliverables.length) * 100);
  };

  const getDaysUntilNextDeliverable = (letter) => {
    if (!letter.deliverables || letter.deliverables.length === 0) return null;
    const pendingDeliverables = letter.deliverables
      .filter(d => !d.completed && d.dueDate)
      .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));
    
    if (pendingDeliverables.length === 0) return null;
    
    const nextDue = new Date(pendingDeliverables[0].dueDate);
    const today = new Date();
    const diffTime = nextDue - today;
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <ClipLoader color="#3b82f6" size={50} />
          <p className="mt-4 text-gray-600">Loading commitment letters...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">My Commitment Letters</h1>
        <p className="text-gray-600">
          View and manage your legally binding commitment letters for project participation
        </p>
      </div>

      {letters.length === 0 ? (
        <div className="text-center py-12">
          <DocumentTextIcon className="mx-auto h-12 w-12 text-gray-400" />
          <h3 className="mt-2 text-sm font-medium text-gray-900">No commitment letters</h3>
          <p className="mt-1 text-sm text-gray-500">
            You haven't been accepted to any projects yet, or no commitment letters have been issued.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {letters.map((letter) => (
            <div
              key={letter._id}
              className="bg-white rounded-lg shadow-sm border border-gray-200 hover:shadow-md transition-shadow duration-200"
            >
              {/* Letter Header */}
              <div className="p-6">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex-1">
                    <h3 className="text-lg font-semibold text-gray-900 mb-1">
                      {letter.project.title}
                    </h3>
                    <p className="text-sm text-gray-600">{letter.role}</p>
                  </div>
                  <div className="flex items-center">
                    {getStatusIcon(letter.status)}
                  </div>
                </div>

                {/* Status Badge */}
                <div className="mb-4">
                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(letter.status)}`}>
                    {letter.status.charAt(0).toUpperCase() + letter.status.slice(1)}
                  </span>
                </div>

                {/* Share Information */}
                <div className="mb-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-gray-900">Share Percentage:</span>
                    <span className="text-lg font-bold text-primary-600">{letter.sharePercentage}%</span>
                  </div>
                </div>

                {/* Dates */}
                <div className="space-y-2 mb-4">
                  <div className="flex items-center text-sm text-gray-600">
                    <CalendarIcon className="h-4 w-4 mr-2" />
                    <span>Issued: {new Date(letter.issuedAt).toLocaleDateString()}</span>
                  </div>
                  {letter.acceptedAt && (
                    <div className="flex items-center text-sm text-gray-600">
                      <CheckCircleIcon className="h-4 w-4 mr-2" />
                      <span>Accepted: {new Date(letter.acceptedAt).toLocaleDateString()}</span>
                    </div>
                  )}
                </div>

                {/* Progress */}
                {letter.status === 'active' && letter.deliverables && letter.deliverables.length > 0 && (
                  <div className="mb-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium text-gray-900">Progress:</span>
                      <span className="text-sm text-gray-600">
                        {calculateCompletionPercentage(letter)}%
                      </span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div
                        className="bg-primary-600 h-2 rounded-full"
                        style={{ width: `${calculateCompletionPercentage(letter)}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Next Deliverable */}
                {letter.status === 'active' && getDaysUntilNextDeliverable(letter) !== null && (
                  <div className="mb-4">
                    <div className="flex items-center text-sm">
                      <ClockIcon className="h-4 w-4 mr-2 text-gray-400" />
                      <span className="text-gray-600">
                        Next deliverable in {getDaysUntilNextDeliverable(letter)} days
                      </span>
                    </div>
                  </div>
                )}

                {/* Warning for breached letters */}
                {letter.status === 'breached' && (
                  <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg">
                    <div className="flex items-center">
                      <ExclamationTriangleIcon className="h-5 w-5 text-red-600 mr-2" />
                      <span className="text-sm text-red-800">
                        This commitment has been breached. Your account may be at risk.
                      </span>
                    </div>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="flex flex-col space-y-2">
                  {/* Primary action buttons */}
                  <div className="flex space-x-2">
                    {/* Accept button for draft letters */}
                    {letter.status === 'draft' && (
                      <button
                        onClick={() => acceptLetter(letter._id)}
                        disabled={submittingLetters.has(letter._id)}
                        className="flex-1 flex items-center justify-center px-3 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 disabled:opacity-50"
                      >
                        {submittingLetters.has(letter._id) ? (
                          <ClipLoader color="#ffffff" size={16} className="mr-2" />
                        ) : (
                          <CheckCircleIcon className="h-4 w-4 mr-2" />
                        )}
                        Accept
                      </button>
                    )}
                    
                    {/* Report Breach button for active letters (both users and creators) */}
                    {letter.status === 'active' && (
                      <button
                        onClick={() => openBreachModal(letter)}
                        className="flex-1 flex items-center justify-center px-3 py-2 bg-red-600 text-white rounded-lg text-sm font-medium hover:bg-red-700"
                      >
                        <XCircleIcon className="h-4 w-4 mr-2" />
                        Report Breach
                      </button>
                    )}
                    
                    <button
                      onClick={() => viewLetterDetails(letter)}
                      className="flex-1 flex items-center justify-center px-3 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
                    >
                      <EyeIcon className="h-4 w-4 mr-2" />
                      View
                    </button>
                    
                    <button
                      onClick={() => generatePDF(letter)}
                      className="flex-1 flex items-center justify-center px-3 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
                    >
                      <DocumentTextIcon className="h-4 w-4 mr-2" />
                      PDF
                    </button>
                  </div>
                  
                  {/* Deliverable completion buttons for active letters */}
                  {letter.status === 'active' && letter.deliverables && letter.deliverables.length > 0 && (
                    <div className="border-t pt-2">
                      <p className="text-xs font-medium text-gray-700 mb-2">Complete Deliverables:</p>
                      <div className="space-y-1">
                        {letter.deliverables.map((deliverable, index) => (
                          <button
                            key={deliverable._id || index}
                            onClick={() => completeDeliverable(letter._id, deliverable._id)}
                            disabled={deliverable.completed || submittingLetters.has(letter._id)}
                            className={`w-full text-left px-2 py-1 rounded text-xs flex items-center justify-between ${
                              deliverable.completed 
                                ? 'bg-green-100 text-green-800' 
                                : 'bg-yellow-100 text-yellow-800 hover:bg-yellow-200'
                            } disabled:opacity-50`}
                          >
                            <span className="truncate flex-1">{deliverable.title}</span>
                            {deliverable.completed ? (
                              <CheckCircleIcon className="h-3 w-3 ml-2 flex-shrink-0" />
                            ) : (
                              <span className="ml-2 text-xs">Complete</span>
                            )}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Letter Details Modal */}
      {showModal && selectedLetter && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex items-center justify-center min-h-screen px-4">
            <div className="fixed inset-0 bg-gray-500 bg-opacity-75" onClick={() => setShowModal(false)} />
            
            <div className="relative bg-white rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto">
              <div className="sticky top-0 bg-white border-b border-gray-200 p-6">
                <div className="flex items-center justify-between">
                  <h2 className="text-2xl font-bold text-gray-900">Commitment Letter</h2>
                  <button
                    onClick={() => setShowModal(false)}
                    className="text-gray-400 hover:text-gray-500"
                  >
                    <XCircleIcon className="h-6 w-6" />
                  </button>
                </div>
              </div>

              <div className="p-6">
                {/* Project Information */}
                <div className="mb-8">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">Project Information</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <p className="text-sm font-medium text-gray-700">Project Title</p>
                      <p className="text-gray-900">{selectedLetter.project.title}</p>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-700">Role</p>
                      <p className="text-gray-900">{selectedLetter.role}</p>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-700">Share Percentage</p>
                      <p className="text-lg font-bold text-primary-600">{selectedLetter.sharePercentage}%</p>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-700">Status</p>
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(selectedLetter.status)}`}>
                        {selectedLetter.status.charAt(0).toUpperCase() + selectedLetter.status.slice(1)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Terms and Conditions */}
                <div className="mb-8">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">Terms and Conditions</h3>
                  <div className="bg-gray-50 p-4 rounded-lg">
                    <p className="text-gray-700 whitespace-pre-wrap">{selectedLetter.terms}</p>
                  </div>
                </div>

                {/* Responsibilities */}
                <div className="mb-8">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">Responsibilities</h3>
                  <ul className="space-y-2">
                    {selectedLetter.responsibilities.map((responsibility, index) => (
                      <li key={index} className="flex items-start">
                        <span className="flex-shrink-0 w-6 h-6 bg-primary-100 text-primary-800 rounded-full flex items-center justify-center text-xs font-medium mr-3">
                          {index + 1}
                        </span>
                        <span className="text-gray-700">{responsibility}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Conditions */}
                <div className="mb-8">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">Conditions</h3>
                  <ul className="space-y-2">
                    {selectedLetter.conditions.map((condition, index) => (
                      <li key={index} className="flex items-start">
                        <span className="flex-shrink-0 w-6 h-6 bg-warning-100 text-warning-800 rounded-full flex items-center justify-center text-xs font-medium mr-3">
                          {index + 1}
                        </span>
                        <span className="text-gray-700">{condition}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Deliverables */}
                {selectedLetter.deliverables && selectedLetter.deliverables.length > 0 && (
                  <div className="mb-8">
                    <h3 className="text-lg font-semibold text-gray-900 mb-4">Deliverables</h3>
                    <div className="space-y-3">
                      {selectedLetter.deliverables.map((deliverable, index) => (
                        <div key={index} className="border border-gray-200 rounded-lg p-4">
                          <div className="flex items-center justify-between mb-2">
                            <h4 className="font-medium text-gray-900">{deliverable.title}</h4>
                            <span className={`inline-flex items-center px-2 py-1 rounded text-xs font-medium ${
                              deliverable.completed 
                                ? 'bg-green-100 text-green-800'
                                : 'bg-yellow-100 text-yellow-800'
                            }`}>
                              {deliverable.completed ? 'Completed' : 'Pending'}
                            </span>
                          </div>
                          <p className="text-gray-600 text-sm mb-2">{deliverable.description}</p>
                          <div className="flex items-center text-sm text-gray-500">
                            <CalendarIcon className="h-4 w-4 mr-1" />
                            <span>Due: {new Date(deliverable.dueDate).toLocaleDateString()}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Performance Metrics */}
                {selectedLetter.status === 'active' && (
                  <div className="mb-8">
                    <h3 className="text-lg font-semibold text-gray-900 mb-4">Performance Metrics</h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="bg-gray-50 p-4 rounded-lg">
                        <p className="text-sm font-medium text-gray-700">Tasks Completed</p>
                        <p className="text-2xl font-bold text-gray-900">
                          {selectedLetter.performanceMetrics?.tasksCompleted || 0} / {selectedLetter.performanceMetrics?.tasksTotal || 0}
                        </p>
                      </div>
                      <div className="bg-gray-50 p-4 rounded-lg">
                        <p className="text-sm font-medium text-gray-700">Quality Score</p>
                        <p className="text-2xl font-bold text-gray-900">
                          {selectedLetter.performanceMetrics?.qualityScore || 0}%
                        </p>
                      </div>
                      <div className="bg-gray-50 p-4 rounded-lg">
                        <p className="text-sm font-medium text-gray-700">Timeliness Score</p>
                        <p className="text-2xl font-bold text-gray-900">
                          {selectedLetter.performanceMetrics?.timelinessScore || 0}%
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Legal Information */}
                <div className="mb-8">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">Legal Information</h3>
                  <div className="bg-red-50 border border-red-200 p-4 rounded-lg">
                    <div className="flex items-center mb-2">
                      <ExclamationTriangleIcon className="h-5 w-5 text-red-600 mr-2" />
                      <h4 className="font-medium text-red-900">Important Notice</h4>
                    </div>
                    <p className="text-red-800 text-sm">
                      This commitment letter is a legally binding document. Failure to fulfill the obligations 
                      outlined in this agreement may result in permanent banning from the platform and potential 
                      legal consequences. Please review all terms carefully before proceeding.
                    </p>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex space-x-4">
                  <button
                    onClick={() => generatePDF(selectedLetter)}
                    className="flex-1 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
                  >
                    Download PDF
                  </button>
                  <button
                    onClick={() => setShowModal(false)}
                    className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Breach Report Modal */}
      {showBreachModal && selectedLetter && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex items-center justify-center min-h-screen px-4">
            <div className="fixed inset-0 bg-gray-500 bg-opacity-75" onClick={() => setShowBreachModal(false)} />
            
            <div className="relative bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
              <div className="sticky top-0 bg-white border-b border-gray-200 p-6">
                <div className="flex items-center justify-between">
                  <h2 className="text-2xl font-bold text-gray-900">Report Commitment Breach</h2>
                  <button
                    onClick={() => setShowBreachModal(false)}
                    className="text-gray-400 hover:text-gray-500"
                  >
                    <XCircleIcon className="h-6 w-6" />
                  </button>
                </div>
              </div>

              <div className="p-6">
                {/* Letter Information */}
                <div className="mb-6 p-4 bg-gray-50 rounded-lg">
                  <h3 className="font-semibold text-gray-900 mb-2">Commitment Letter Details</h3>
                  <div className="text-sm text-gray-600">
                    <p><strong>Project:</strong> {selectedLetter.project?.title}</p>
                    <p><strong>Your Role:</strong> {selectedLetter.issuedBy?._id === user?._id ? 'Creator (Issuer)' : selectedLetter.role}</p>
                    <p><strong>Other Party:</strong> {
                      selectedLetter.issuedBy?._id === user?._id 
                        ? `${selectedLetter.user?.firstName} ${selectedLetter.user?.lastName} (User)`
                        : `${selectedLetter.issuedBy?.firstName} ${selectedLetter.issuedBy?.lastName} (Creator)`
                    }</p>
                    <p><strong>Status:</strong> {selectedLetter.status}</p>
                  </div>
                  <div className="mt-3 p-3 bg-blue-50 border border-blue-200 rounded">
                    <p className="text-sm text-blue-800">{getBreachContext()}</p>
                  </div>
                </div>

                {/* Breach Form */}
                <form onSubmit={(e) => { e.preventDefault(); reportBreach(selectedLetter._id); }}>
                  <div className="mb-6">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Reason for Breach *
                    </label>
                    <textarea
                      value={breachForm.reason}
                      onChange={(e) => setBreachForm(prev => ({ ...prev, reason: e.target.value }))}
                      rows={4}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500"
                      placeholder="Please describe why this commitment has been breached..."
                      required
                    />
                  </div>

                  <div className="mb-6">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Evidence
                    </label>
                    {breachForm.evidence.map((evidence, index) => (
                      <div key={index} className="flex items-center space-x-2 mb-2">
                        <input
                          type="text"
                          value={evidence}
                          onChange={(e) => updateEvidenceField(index, e.target.value)}
                          className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500"
                          placeholder="Evidence description or URL"
                        />
                        {breachForm.evidence.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeEvidenceField(index)}
                            className="p-2 text-red-600 hover:text-red-800"
                          >
                            <XCircleIcon className="h-5 w-5" />
                          </button>
                        )}
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={addEvidenceField}
                      className="text-sm text-blue-600 hover:text-blue-800"
                    >
                      + Add Evidence
                    </button>
                  </div>

                  {/* Warning */}
                  <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
                    <div className="flex items-center mb-2">
                      <ExclamationTriangleIcon className="h-5 w-5 text-red-600 mr-2" />
                      <h4 className="font-medium text-red-900">Important Warning</h4>
                    </div>
                    <p className="text-red-800 text-sm">
                      Reporting a breach will permanently ban the other party from the platform. This action cannot be undone 
                      and may have legal consequences. Please ensure you have sufficient evidence before proceeding.
                    </p>
                    <p className="text-red-800 text-sm mt-2">
                      False breach reports may result in penalties against your own account.
                    </p>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex space-x-4">
                    <button
                      type="submit"
                      disabled={isSubmittingBreach || !breachForm.reason.trim()}
                      className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isSubmittingBreach ? (
                        <>
                          <ClipLoader color="#ffffff" size={16} className="inline mr-2" />
                          Reporting...
                        </>
                      ) : (
                        'Report Breach'
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowBreachModal(false)}
                      className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CommitmentLetters;
