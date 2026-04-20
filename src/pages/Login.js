import React, { useState, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { faceApiService } from '../utils/faceApiService';
import {
  FaceSmileIcon,
  EyeIcon,
  EyeSlashIcon,
  MagnifyingGlassIcon,
  XMarkIcon
} from '@heroicons/react/24/outline';
import { ClipLoader } from 'react-spinners';

const Login = () => {
  const navigate = useNavigate();
  const { login, faceLogin, isLoading } = useAuth();
  const [formData, setFormData] = useState({
    email: '',
    password: ''
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showFaceLogin, setShowFaceLogin] = useState(false);
  const [errors, setErrors] = useState({});
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [modelsLoading, setModelsLoading] = useState(false);
  const [cameraRequested, setCameraRequested] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isInitializing = useRef(false);
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    try {
      await login(formData.email, formData.password);
      navigate('/');
    } catch (error) {
      setErrors({ general: error.message });
    }
  };

  const startCamera = async () => {
    try {
      if (isInitializing.current) return;
      isInitializing.current = true;
      
      setModelsLoading(true);
      setErrors({});
      
      console.log('Loading face recognition models...');
      await faceApiService.loadModels();
      console.log('Models loaded successfully');
      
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
      
      videoRef.current.srcObject = stream;
      try {
        await videoRef.current.play();
        console.log('Video playing successfully');
      } catch (playError) {
        console.warn('Video play failed, attempting manual play:', playError);
      }
      
      streamRef.current = stream;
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

  const handleFaceLogin = async () => {
    if (!formData.email) {
      setErrors({ face: 'Please enter your email address first' });
      return;
    }

    if (!isCameraActive) {
      setCameraRequested(true);
      return;
    }

    setIsSubmitting(true);
    try {
      // Extract face descriptor from video stream
      const descriptor = await faceApiService.imageToDescriptor(videoRef.current);
      
      // Perform face login with the descriptor
      await faceLogin(formData.email, videoRef.current);
      navigate('/');
      
      // Stop camera after successful login
      stopCamera();
    } catch (error) {
      console.error('Face login failed:', error);
      setErrors({ face: error.message || 'Face not recognized. Please try again or use password login.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Cleanup camera on unmount
  React.useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  // Handle camera start when video element is available and camera is requested
  React.useEffect(() => {
    console.log('useEffect triggered:', { cameraRequested, videoRefExists: !!videoRef.current, isCameraActive });
    if (cameraRequested && videoRef.current && !isCameraActive) {
      console.log('Video element available, starting camera...');
      startCamera();
      
      // Add timeout to prevent stuck loading state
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

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary-50 via-blue-50 to-indigo-100 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full">
        <div className="bg-white/90 backdrop-blur-md rounded-3xl shadow-2xl border border-white/20 overflow-hidden">
          {/* Header */}
          <div className="bg-gradient-to-r from-primary-600 via-blue-600 to-indigo-700 p-8 text-center">
            <div className="mx-auto h-16 w-16 bg-white/20 backdrop-blur-sm rounded-full flex items-center justify-center mb-4">
              <FaceSmileIcon className="h-8 w-8 text-white" />
            </div>
            <h2 className="text-3xl font-bold text-white mb-2">
              Welcome Back
            </h2>
            <p className="text-blue-100">
              Sign in to your account to continue your journey
            </p>
          </div>

          {/* Form */}
          <div className="p-8">
            <form className="space-y-6" onSubmit={handleSubmit}>
              {errors.general && (
                <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl">
                  {errors.general}
                </div>
              )}

              <div className="space-y-5">
                <div>
                  <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-2">
                    Email address
                  </label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={formData.email}
                    onChange={handleChange}
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl bg-gray-50/50 focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all duration-200"
                    placeholder="Enter your email"
                  />
                </div>

                <div>
                  <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-2">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      required
                      value={formData.password}
                      onChange={handleChange}
                      className="w-full px-4 py-3 pr-12 border border-gray-200 rounded-xl bg-gray-50/50 focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all duration-200"
                      placeholder="Enter your password"
                    />
                    <button
                      type="button"
                      className="absolute inset-y-0 right-0 pr-4 flex items-center"
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? (
                        <EyeSlashIcon className="h-5 w-5 text-gray-400" />
                      ) : (
                        <EyeIcon className="h-5 w-5 text-gray-400" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <input
                    id="remember-me"
                    name="remember-me"
                    type="checkbox"
                    className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 rounded"
                  />
                  <label htmlFor="remember-me" className="ml-2 block text-sm text-gray-900">
                    Remember me
                  </label>
                </div>
                <div className="text-sm">
                  <Link to="/forgot-password" className="font-medium text-primary-600 hover:text-primary-500">
                    Forgot your password?
                  </Link>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full flex justify-center py-3 px-4 border border-transparent text-sm font-semibold rounded-xl text-white bg-gradient-to-r from-primary-600 to-blue-600 hover:from-primary-700 hover:to-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 shadow-lg hover:shadow-xl"
              >
                {isLoading ? (
                  <ClipLoader color="#ffffff" size={20} />
                ) : (
                  'Sign in'
                )}
              </button>
            </form>

            {/* Divider */}
            <div className="relative my-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-gray-300"></div>
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="px-4 bg-white text-gray-500">Or continue with</span>
              </div>
            </div>

            {/* Face Recognition */}
            <div>
              <button
                type="button"
                onClick={() => setShowFaceLogin(!showFaceLogin)}
                className="w-full flex justify-center py-3 px-4 border border-gray-200 rounded-xl text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 transition-all duration-200"
              >
                <FaceSmileIcon className="h-5 w-5 mr-2" />
                Face Recognition
              </button>
            </div>
          </div>

          {/* Sign Up Link */}
          <div className="px-8 pb-8 text-center">
            <span className="text-sm text-gray-600">
              Don't have an account?{' '}
              <Link to="/register" className="font-medium text-primary-600 hover:text-primary-500">
                Sign up
              </Link>
            </span>
          </div>

          {/* Face Login Modal */}
          {showFaceLogin && (
            <div className="absolute inset-0 z-50 overflow-y-auto">
              <div className="flex items-center justify-center min-h-screen px-4">
                <div className="fixed inset-0 bg-gray-600 bg-opacity-75" onClick={() => setShowFaceLogin(false)} />
                <div className="relative bg-white rounded-2xl max-w-md w-full p-6 m-4">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold text-gray-900">Face Recognition Login</h3>
                    <button
                      onClick={() => setShowFaceLogin(false)}
                      className="text-gray-400 hover:text-gray-500"
                    >
                      <XMarkIcon className="h-6 w-6" />
                    </button>
                  </div>

                  <div className="space-y-4">
                    <p className="text-sm text-gray-600">
                      Position your face in front of the camera for secure login.
                    </p>
                    <div className="bg-gray-100 rounded-xl h-48 flex items-center justify-center relative overflow-hidden">
                      {!isCameraActive && !cameraRequested ? (
                        <div className="text-center">
                          <FaceSmileIcon className="h-12 w-12 text-gray-400 mx-auto mb-2" />
                          <p className="text-gray-500 text-xs">Click "Start Camera" to begin</p>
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
                            <ClipLoader color="#ffffff" size={20} />
                            <p className="text-white mt-1 text-xs">Loading models...</p>
                          </div>
                        </div>
                      )}
                    </div>
                    {errors.face && (
                      <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-lg text-sm">
                        {errors.face}
                      </div>
                    )}

                    {/* Reset button for debugging */}
                    {(modelsLoading || cameraRequested || isCameraActive) && (
                      <button
                        type="button"
                        onClick={resetCamera}
                        className="text-xs text-gray-500 hover:text-gray-700 underline"
                      >
                        Reset Camera
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleFaceLogin}
                      disabled={isSubmitting || modelsLoading}
                      className="w-full flex justify-center py-3 px-4 border border-transparent text-sm font-medium rounded-xl text-white bg-gradient-to-r from-primary-600 to-blue-600 hover:from-primary-700 hover:to-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isSubmitting ? (
                        <ClipLoader color="#ffffff" size={20} />
                      ) : modelsLoading ? (
                        <ClipLoader color="#ffffff" size={20} />
                      ) : isCameraActive ? (
                        'Login with Face'
                      ) : (
                        'Start Camera'
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Login;
