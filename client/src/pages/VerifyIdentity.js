import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { faceApiService } from '../utils/faceApiService';
import {
  ShieldCheckIcon,
  CameraIcon,
  DocumentIcon,
  CheckCircleIcon,
  XCircleIcon,
  ArrowRightIcon
} from '@heroicons/react/24/outline';
import { ClipLoader } from 'react-spinners';

const VerifyIdentity = () => {
  const navigate = useNavigate();
  const { user, verifyIdentity, setupFaceRecognition, isLoading } = useAuth();
  
  const [step, setStep] = useState(1);
  const [identityData, setIdentityData] = useState({
    frontImage: '',
    backImage: '',
    cardNumber: '',
    expiryDate: ''
  });
  const [faceData, setFaceData] = useState('');
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [modelsLoading, setModelsLoading] = useState(false);
  const [cameraRequested, setCameraRequested] = useState(false);
  const isInitializing = useRef(false);
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const handleIdentitySubmit = async (e) => {
    e.preventDefault();
    
    const newErrors = {};
    if (!identityData.frontImage) newErrors.frontImage = 'Front image is required';
    if (!identityData.backImage) newErrors.backImage = 'Back image is required';
    if (!identityData.cardNumber) newErrors.cardNumber = 'Card number is required';
    if (!identityData.expiryDate) newErrors.expiryDate = 'Expiry date is required';
    
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setIsSubmitting(true);
    try {
      await verifyIdentity(identityData);
      setStep(2);
    } catch (error) {
      setErrors({ general: error.message });
    } finally {
      setIsSubmitting(false);
    }
  };

  const startCamera = async () => {
    try {
      if (isInitializing.current) return;
      isInitializing.current = true;
      
      setModelsLoading(true);
      setErrors({}); // Clear previous errors
      
      console.log('Loading face recognition models...');
      console.log('Checking if face-api is available:', typeof faceApiService);
      
      await faceApiService.loadModels();
      console.log('Models loaded successfully');
      
      // Wait for video element to be ready
      console.log('Checking video element:', videoRef.current);
      if (!videoRef.current) {
        console.log('Video element not ready, waiting...');
        await new Promise(resolve => setTimeout(resolve, 500));
      }
      
      if (!videoRef.current) {
        throw new Error('Video element not found');
      }
      
      console.log('Requesting camera access...');
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { 
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: 'user'
        } 
      });
      console.log('Camera access granted');
      
      // Set video stream and play
      videoRef.current.srcObject = stream;
      try {
        await videoRef.current.play();
        console.log('Video playing successfully');
      } catch (playError) {
        // Some browsers require a user gesture or have strict autoplay policies
        console.warn('Video play failed, attempting manual play:', playError);
      }
      
      streamRef.current = stream;
      
      // Update states atomically to prevent UI flickering
      setIsCameraActive(true);
      setCameraRequested(false);
      setModelsLoading(false);
      
      console.log('Camera started successfully');
      
    } catch (error) {
      console.error('Failed to start camera:', error);
      console.error('Error details:', {
        name: error.name,
        message: error.message,
        stack: error.stack
      });
      setIsCameraActive(false);
      setCameraRequested(false);
      setModelsLoading(false);
      
      let errorMessage = 'Failed to access camera. ';
      if (error.name === 'NotAllowedError') {
        errorMessage += 'Please allow camera permissions in your browser and try again.';
      } else if (error.name === 'NotFoundError') {
        errorMessage += 'No camera found. Please connect a camera and try again.';
      } else if (error.name === 'NotReadableError') {
        errorMessage += 'Camera is already in use by another application.';
      } else if (error.name === 'NotSupportedError') {
        errorMessage += 'Camera not supported in this browser or environment.';
      } else if (error.message.includes('face-api') || error.message.includes('models')) {
        errorMessage += `Face recognition models failed to load: ${error.message}. Please refresh the page and try again.`;
      } else {
        errorMessage += `Error: ${error.message}. Please ensure camera permissions are granted and try again.`;
      }
      
      setErrors({ face: errorMessage });
    } finally {
      setModelsLoading(false);
      isInitializing.current = false;
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
      setIsCameraActive(false);
    }
  };

  const resetCamera = () => {
    stopCamera();
    setCameraRequested(false);
    setModelsLoading(false);
    setErrors({});
  };

  const handleFaceSetup = async () => {
    if (!isCameraActive) {
      // Request camera start
      setCameraRequested(true);
      return;
    }

    setIsSubmitting(true);
    try {
      // Extract face descriptor from video stream
      const descriptor = await faceApiService.imageToDescriptor(videoRef.current);
      
      // Setup face recognition with the descriptor
      await setupFaceRecognition(videoRef.current);
      setFaceData('face-setup-complete');
      setStep(3);
      
      // Stop camera after successful setup
      stopCamera();
    } catch (error) {
      console.error('Face setup failed:', error);
      setErrors({ face: error.message || 'Failed to detect face. Please ensure your face is clearly visible.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFileChange = (field, file) => {
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setIdentityData(prev => ({
          ...prev,
          [field]: reader.result
        }));
      };
      reader.readAsDataURL(file);
    }
  };

  // Handle camera start when video element is available and camera is requested
  React.useEffect(() => {
    console.log('useEffect triggered:', { cameraRequested, videoRefExists: !!videoRef.current, isCameraActive });
    if (cameraRequested && videoRef.current && !isCameraActive) {
      console.log('Video element available, starting camera...');
      startCamera();
      
      // Add timeout to prevent stuck loading state
      // Use a local variable to check the latest state if needed, 
      // or rely on the catch block in startCamera
      const timeout = setTimeout(() => {
        if (!isCameraActive && isInitializing.current) {
          console.log('Camera start timeout, resetting state...');
          setErrors({ face: 'Camera start timed out. Please try again.' });
          resetCamera();
        }
      }, 10000); // 10 second timeout
      
      return () => clearTimeout(timeout);
    }
  }, [cameraRequested, isCameraActive]);

  // Cleanup camera on unmount
  React.useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  if (user?.isVerified) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-md w-full text-center">
          <div className="mx-auto h-12 w-12 flex items-center justify-center rounded-full bg-green-100">
            <CheckCircleIcon className="h-6 w-6 text-green-600" />
          </div>
          <h2 className="mt-6 text-3xl font-extrabold text-gray-900">
            Already Verified
          </h2>
          <p className="mt-2 text-sm text-gray-600">
            Your identity has already been verified.
          </p>
          <div className="mt-6">
            <button
              onClick={() => navigate('/dashboard')}
              className="w-full flex justify-center py-2 px-4 border border-transparent text-sm font-medium rounded-lg text-white bg-primary-600 hover:bg-primary-700"
            >
              Go to Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl w-full">
        {/* Progress Indicator */}
        <div className="mb-8">
          <div className="flex items-center justify-between">
            {[1, 2, 3].map((stepNumber) => (
              <div key={stepNumber} className="flex items-center">
                <div className={`flex items-center justify-center w-10 h-10 rounded-full border-2 ${
                  step >= stepNumber
                    ? 'border-primary-600 bg-primary-600 text-white'
                    : 'border-gray-300 bg-white text-gray-500'
                }`}>
                  {stepNumber === 1 && <DocumentIcon className="h-5 w-5" />}
                  {stepNumber === 2 && <CameraIcon className="h-5 w-5" />}
                  {stepNumber === 3 && <CheckCircleIcon className="h-5 w-5" />}
                </div>
                <div className={`ml-3 text-sm ${
                  step >= stepNumber ? 'text-primary-600 font-medium' : 'text-gray-500'
                }`}>
                  {stepNumber === 1 && 'Identity Card'}
                  {stepNumber === 2 && 'Face Recognition'}
                  {stepNumber === 3 && 'Verification Complete'}
                </div>
                {stepNumber < 3 && (
                  <div className={`flex-1 ml-4 h-1 ${
                    step > stepNumber ? 'bg-primary-600' : 'bg-gray-300'
                  }`} />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Step 1: Identity Card Verification */}
        {step === 1 && (
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8">
            <div className="text-center mb-8">
              <ShieldCheckIcon className="mx-auto h-12 w-12 text-primary-600" />
              <h2 className="mt-4 text-3xl font-extrabold text-gray-900">
                Verify Your Identity
              </h2>
              <p className="mt-2 text-sm text-gray-600">
                Upload your identity card to verify your account. This ensures trust and security for all users.
              </p>
            </div>

            {errors.general && (
              <div className="mb-6 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
                {errors.general}
              </div>
            )}

            <form onSubmit={handleIdentitySubmit} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Front of Identity Card
                  </label>
                  <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-gray-400 transition-colors">
                    {identityData.frontImage ? (
                      <div className="space-y-4">
                        <img
                          src={identityData.frontImage}
                          alt="Front of card"
                          className="mx-auto h-32 object-contain"
                        />
                        <button
                          type="button"
                          onClick={() => setIdentityData(prev => ({ ...prev, frontImage: '' }))}
                          className="text-sm text-red-600 hover:text-red-700"
                        >
                          Remove
                        </button>
                      </div>
                    ) : (
                      <div>
                        <DocumentIcon className="mx-auto h-12 w-12 text-gray-400" />
                        <div className="mt-4">
                          <label htmlFor="front-upload" className="cursor-pointer">
                            <span className="mt-2 block text-sm font-medium text-primary-600 hover:text-primary-500">
                              Upload front side
                            </span>
                            <input
                              id="front-upload"
                              type="file"
                              className="sr-only"
                              accept="image/*"
                              onChange={(e) => handleFileChange('frontImage', e.target.files[0])}
                            />
                          </label>
                          <p className="mt-1 text-xs text-gray-500">PNG, JPG up to 10MB</p>
                        </div>
                      </div>
                    )}
                  </div>
                  {errors.frontImage && (
                    <p className="mt-1 text-sm text-red-600">{errors.frontImage}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Back of Identity Card
                  </label>
                  <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-gray-400 transition-colors">
                    {identityData.backImage ? (
                      <div className="space-y-4">
                        <img
                          src={identityData.backImage}
                          alt="Back of card"
                          className="mx-auto h-32 object-contain"
                        />
                        <button
                          type="button"
                          onClick={() => setIdentityData(prev => ({ ...prev, backImage: '' }))}
                          className="text-sm text-red-600 hover:text-red-700"
                        >
                          Remove
                        </button>
                      </div>
                    ) : (
                      <div>
                        <DocumentIcon className="mx-auto h-12 w-12 text-gray-400" />
                        <div className="mt-4">
                          <label htmlFor="back-upload" className="cursor-pointer">
                            <span className="mt-2 block text-sm font-medium text-primary-600 hover:text-primary-500">
                              Upload back side
                            </span>
                            <input
                              id="back-upload"
                              type="file"
                              className="sr-only"
                              accept="image/*"
                              onChange={(e) => handleFileChange('backImage', e.target.files[0])}
                            />
                          </label>
                          <p className="mt-1 text-xs text-gray-500">PNG, JPG up to 10MB</p>
                        </div>
                      </div>
                    )}
                  </div>
                  {errors.backImage && (
                    <p className="mt-1 text-sm text-red-600">{errors.backImage}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label htmlFor="cardNumber" className="block text-sm font-medium text-gray-700 mb-2">
                    Card Number
                  </label>
                  <input
                    type="text"
                    id="cardNumber"
                    value={identityData.cardNumber}
                    onChange={(e) => setIdentityData(prev => ({ ...prev, cardNumber: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                    placeholder="Enter card number"
                  />
                  {errors.cardNumber && (
                    <p className="mt-1 text-sm text-red-600">{errors.cardNumber}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="expiryDate" className="block text-sm font-medium text-gray-700 mb-2">
                    Expiry Date
                  </label>
                  <input
                    type="date"
                    id="expiryDate"
                    value={identityData.expiryDate}
                    onChange={(e) => setIdentityData(prev => ({ ...prev, expiryDate: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  />
                  {errors.expiryDate && (
                    <p className="mt-1 text-sm text-red-600">{errors.expiryDate}</p>
                  )}
                </div>
              </div>

              <div className="bg-blue-50 border border-blue-200 p-4 rounded-lg">
                <div className="flex">
                  <ShieldCheckIcon className="h-5 w-5 text-blue-600 mt-0.5" />
                  <div className="ml-3">
                    <h3 className="text-sm font-medium text-blue-900">Privacy & Security</h3>
                    <div className="mt-2 text-sm text-blue-700">
                      <p>Your identity information is encrypted and stored securely. We only use it for verification purposes and never share it with third parties.</p>
                    </div>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full flex justify-center py-3 px-4 border border-transparent text-sm font-medium rounded-lg text-white bg-primary-600 hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSubmitting ? (
                  <ClipLoader color="#ffffff" size={20} />
                ) : (
                  'Submit for Verification'
                )}
              </button>
            </form>
          </div>
        )}

        {/* Step 2: Face Recognition Setup */}
        {step === 2 && (
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8">
            <div className="text-center mb-8">
              <CameraIcon className="mx-auto h-12 w-12 text-primary-600" />
              <h2 className="mt-4 text-3xl font-extrabold text-gray-900">
                Set Up Face Recognition
              </h2>
              <p className="mt-2 text-sm text-gray-600">
                Enable secure login using facial recognition for added convenience and security.
              </p>
            </div>

            {errors.face && (
              <div className="mb-6 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
                {errors.face}
              </div>
            )}

            <div className="space-y-6">
              <div className="bg-gray-100 rounded-lg h-64 flex items-center justify-center relative overflow-hidden">
                {!isCameraActive && !cameraRequested ? (
                  <div className="text-center">
                    <CameraIcon className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-500 text-sm">Click "Start Camera" to begin face recognition setup</p>
                  </div>
                ) : (
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                )}
                {modelsLoading && (
                  <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center">
                    <div className="text-center">
                      <ClipLoader color="#ffffff" size={30} />
                      <p className="text-white mt-2 text-sm">Loading face recognition models...</p>
                    </div>
                  </div>
                )}
              </div>

              <div className="bg-blue-50 border border-blue-200 p-4 rounded-lg">
                <div className="flex">
                  <ShieldCheckIcon className="h-5 w-5 text-blue-600 mt-0.5" />
                  <div className="ml-3">
                    <h3 className="text-sm font-medium text-blue-900">How it works</h3>
                    <div className="mt-2 text-sm text-blue-700">
                      <ul className="list-disc list-inside space-y-1">
                        <li>Position your face in the camera frame</li>
                        <li>The system will scan and create a secure facial template</li>
                        <li>Your facial data is encrypted and stored locally</li>
                        <li>Use face recognition for quick, secure login</li>
                      </ul>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex space-x-4">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="flex-1 py-3 px-4 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={handleFaceSetup}
                  disabled={isSubmitting || modelsLoading}
                  className="flex-1 py-3 px-4 border border-transparent text-sm font-medium rounded-lg text-white bg-primary-600 hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? (
                    <ClipLoader color="#ffffff" size={20} />
                  ) : modelsLoading ? (
                    <ClipLoader color="#ffffff" size={20} />
                  ) : isCameraActive ? (
                    'Capture Face'
                  ) : (
                    'Start Camera'
                  )}
                </button>
              </div>

              {/* Reset button for debugging */}
              {(modelsLoading || cameraRequested || isCameraActive) && (
                <button
                  type="button"
                  onClick={resetCamera}
                  className="w-full py-2 px-4 text-sm text-red-600 hover:text-red-700 border border-red-200 rounded-lg hover:bg-red-50"
                >
                  Reset Camera
                </button>
              )}

              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                className="w-full py-2 px-4 text-sm text-gray-600 hover:text-gray-700"
              >
                Skip for now
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Verification Complete */}
        {step === 3 && (
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8">
            <div className="text-center">
              <CheckCircleIcon className="mx-auto h-16 w-16 text-green-600" />
              <h2 className="mt-4 text-3xl font-extrabold text-gray-900">
                Verification Submitted!
              </h2>
              <p className="mt-2 text-sm text-gray-600">
                Your identity verification has been submitted for review. You'll receive an email once it's approved.
              </p>

              <div className="mt-8 space-y-4">
                <div className="bg-green-50 border border-green-200 p-4 rounded-lg">
                  <div className="flex">
                    <CheckCircleIcon className="h-5 w-5 text-green-600 mt-0.5" />
                    <div className="ml-3 text-left">
                      <h3 className="text-sm font-medium text-green-900">What happens next?</h3>
                      <div className="mt-2 text-sm text-green-700">
                        <ul className="list-disc list-inside space-y-1">
                          <li>Our team will review your identity documents</li>
                          <li>Verification typically takes 1-2 business days</li>
                          <li>You'll receive an email confirmation once approved</li>
                          <li>Verified users get access to all platform features</li>
                        </ul>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="bg-yellow-50 border border-yellow-200 p-4 rounded-lg">
                  <div className="flex">
                    <ShieldCheckIcon className="h-5 w-5 text-yellow-600 mt-0.5" />
                    <div className="ml-3 text-left">
                      <h3 className="text-sm font-medium text-yellow-900">Benefits of Verification</h3>
                      <div className="mt-2 text-sm text-yellow-700">
                        <ul className="list-disc list-inside space-y-1">
                          <li>Create projects as a verified CEO</li>
                          <li>Increased trust and credibility</li>
                          <li>Priority in project applications</li>
                          <li>Access to exclusive features</li>
                        </ul>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-8">
                <button
                  onClick={() => navigate('/dashboard')}
                  className="w-full flex justify-center py-3 px-4 border border-transparent text-sm font-medium rounded-lg text-white bg-primary-600 hover:bg-primary-700"
                >
                  Go to Dashboard
                  <ArrowRightIcon className="ml-2 h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default VerifyIdentity;
