import React, { createContext, useContext, useReducer, useEffect } from 'react';
import { toast } from 'react-hot-toast';
import { faceApiService } from '../utils/faceApiService';
import api from '../utils/api';

// Auth context
const AuthContext = createContext();

// Initial state
const initialState = {
  user: null,
  token: localStorage.getItem('token'),
  isAuthenticated: false,
  isLoading: true,
  error: null,
};

// Action types
const AUTH_ACTIONS = {
  LOGIN_START: 'LOGIN_START',
  LOGIN_SUCCESS: 'LOGIN_SUCCESS',
  LOGIN_FAILURE: 'LOGIN_FAILURE',
  LOGOUT: 'LOGOUT',
  REGISTER_SUCCESS: 'REGISTER_SUCCESS',
  USER_LOADED: 'USER_LOADED',
  AUTH_ERROR: 'AUTH_ERROR',
  CLEAR_ERROR: 'CLEAR_ERROR',
  UPDATE_USER: 'UPDATE_USER',
};

// Reducer
const authReducer = (state, action) => {
  switch (action.type) {
    case AUTH_ACTIONS.LOGIN_START:
      return {
        ...state,
        isLoading: true,
        error: null,
      };
    case AUTH_ACTIONS.LOGIN_SUCCESS:
    case AUTH_ACTIONS.REGISTER_SUCCESS:
      return {
        ...state,
        user: action.payload.user,
        token: action.payload.token,
        isAuthenticated: true,
        isLoading: false,
        error: null,
      };
    case AUTH_ACTIONS.LOGIN_FAILURE:
    case AUTH_ACTIONS.AUTH_ERROR:
      return {
        ...state,
        user: null,
        token: null,
        isAuthenticated: false,
        isLoading: false,
        error: action.payload,
      };
    case AUTH_ACTIONS.LOGOUT:
      return {
        ...state,
        user: null,
        token: null,
        isAuthenticated: false,
        isLoading: false,
        error: null,
      };
    case AUTH_ACTIONS.USER_LOADED:
      return {
        ...state,
        user: action.payload,
        isAuthenticated: true,
        isLoading: false,
        error: null,
      };
    case AUTH_ACTIONS.UPDATE_USER:
      return {
        ...state,
        user: { ...state.user, ...action.payload },
      };
    case AUTH_ACTIONS.CLEAR_ERROR:
      return {
        ...state,
        error: null,
      };
    default:
      return state;
  }
};

// Auth provider
export const AuthProvider = ({ children }) => {
  const [state, dispatch] = useReducer(authReducer, initialState);

  // Periodically refresh user data for pending verification status
  useEffect(() => {
    if (state.isAuthenticated && state.user && state.user.verificationStatus === 'pending' && !state.user.isVerified) {
      const interval = setInterval(async () => {
        try {
          const response = await api.get('/api/auth/me');
          const updatedUser = response.data.user;
          
          // Only update if verification status changed
          if (updatedUser.verificationStatus !== state.user.verificationStatus || updatedUser.isVerified !== state.user.isVerified) {
            dispatch({
              type: AUTH_ACTIONS.UPDATE_USER,
              payload: updatedUser,
            });
            
            // Show notification if status changed
            if (updatedUser.isVerified) {
              toast.success('Your identity has been verified!');
            } else if (updatedUser.verificationStatus === 'rejected') {
              toast.error('Your verification was rejected. Please re-submit your documents.');
            }
          }
        } catch (error) {
          console.error('Failed to refresh verification status:', error);
        }
      }, 120000); // Check every 2 minutes to prevent rate limiting

      return () => clearInterval(interval);
    }
  }, [state.isAuthenticated, state.user, dispatch]);

  // Set auth token in headers
  useEffect(() => {
    if (state.token) {
      localStorage.setItem('token', state.token);
      api.defaults.headers.common['Authorization'] = `Bearer ${state.token}`;
    } else {
      localStorage.removeItem('token');
      delete api.defaults.headers.common['Authorization'];
    }
  }, [state.token]);

  // Setup interceptor for global error handling
  useEffect(() => {
    const interceptor = api.interceptors.response.use(
      (response) => response,
      (error) => {
        if (error.response?.status === 401) {
          // Clear invalid token from localStorage
          localStorage.removeItem('token');
          delete api.defaults.headers.common['Authorization'];
          dispatch({ type: AUTH_ACTIONS.LOGOUT });
          toast.error('Session expired. Please log in again.');
        }
        return Promise.reject(error);
      }
    );
    return () => api.interceptors.response.eject(interceptor);
  }, []);

  // Load user on app start
  useEffect(() => {
    const loadUser = async () => {
      const token = localStorage.getItem('token');
      if (token) {
        try {
          const response = await api.get('/api/auth/me');
          dispatch({
            type: AUTH_ACTIONS.USER_LOADED,
            payload: response.data.user,
          });
        } catch (error) {
          // Clear invalid token
          localStorage.removeItem('token');
          delete api.defaults.headers.common['Authorization'];
          dispatch({
            type: AUTH_ACTIONS.AUTH_ERROR,
            payload: error.response?.data?.message || 'Authentication failed',
          });
        }
      } else {
        dispatch({
          type: AUTH_ACTIONS.AUTH_ERROR,
          payload: 'No token found',
        });
      }
    };

    loadUser();
  }, []);

  // Login user
  const login = async (email, password) => {
    try {
      dispatch({ type: AUTH_ACTIONS.LOGIN_START });
      
      const response = await api.post('/api/auth/login', { email, password });
      
      dispatch({
        type: AUTH_ACTIONS.LOGIN_SUCCESS,
        payload: response.data,
      });
      
      toast.success('Login successful!');
      return response.data;
    } catch (error) {
      const errorMessage = error.response?.data?.message || 'Login failed';
      dispatch({
        type: AUTH_ACTIONS.LOGIN_FAILURE,
        payload: errorMessage,
      });
      toast.error(errorMessage);
      throw error;
    }
  };

  // Face login
  const faceLogin = async (email, imageElement) => {
    try {
      dispatch({ type: AUTH_ACTIONS.LOGIN_START });
      
      // Extract face descriptor using face-api.js
      const descriptor = await faceApiService.imageToDescriptor(imageElement);
      
      const response = await api.post('/api/auth/face-login', { email, faceData: descriptor });
      
      dispatch({
        type: AUTH_ACTIONS.LOGIN_SUCCESS,
        payload: response.data,
      });
      
      toast.success('Face login successful!');
      return response.data;
    } catch (error) {
      const errorMessage = error.response?.data?.message || 'Face login failed';
      dispatch({
        type: AUTH_ACTIONS.LOGIN_FAILURE,
        payload: errorMessage,
      });
      toast.error(errorMessage);
      throw error;
    }
  };

  // Register user
  const register = async (userData) => {
    try {
      dispatch({ type: AUTH_ACTIONS.LOGIN_START });
      
      const response = await api.post('/api/auth/register', userData);
      
      dispatch({
        type: AUTH_ACTIONS.REGISTER_SUCCESS,
        payload: response.data,
      });
      
      toast.success('Registration successful!');
      return response.data;
    } catch (error) {
      const errorMessage = error.response?.data?.message || 'Registration failed';
      dispatch({
        type: AUTH_ACTIONS.LOGIN_FAILURE,
        payload: errorMessage,
      });
      toast.error(errorMessage);
      throw error;
    }
  };

  // Logout user
  const logout = () => {
    dispatch({ type: AUTH_ACTIONS.LOGOUT });
    toast.success('Logged out successfully');
  };

  // Update user profile
  const updateUser = async (userData) => {
    try {
      const response = await api.put('/api/users/profile', userData);
      
      dispatch({
        type: AUTH_ACTIONS.UPDATE_USER,
        payload: response.data,
      });
      
      toast.success('Profile updated successfully!');
      return response.data;
    } catch (error) {
      const errorMessage = error.response?.data?.message || 'Profile update failed';
      toast.error(errorMessage);
      throw error;
    }
  };

  // Setup face recognition
  const setupFaceRecognition = async (imageElement) => {
    try {
      // Extract face descriptor using face-api.js
      const descriptor = await faceApiService.imageToDescriptor(imageElement);
      
      // Send descriptor to server
      await api.post('/api/auth/setup-face-recognition', { faceData: descriptor });
      toast.success('Face recognition setup successful!');
    } catch (error) {
      const errorMessage = error.response?.data?.message || 'Face recognition setup failed';
      toast.error(errorMessage);
      throw error;
    }
  };

  // Verify identity
  const verifyIdentity = async (identityData) => {
    try {
      const response = await api.post('/api/auth/verify-identity', identityData);
      
      dispatch({
        type: AUTH_ACTIONS.UPDATE_USER,
        payload: { verificationStatus: 'pending' },
      });
      
      toast.success('Identity verification submitted!');
      return response.data;
    } catch (error) {
      const errorMessage = error.response?.data?.message || 'Identity verification failed';
      toast.error(errorMessage);
      throw error;
    }
  };

  // Forgot password
  const forgotPassword = async (email) => {
    try {
      await api.post('/api/auth/forgot-password', { email });
      toast.success('Password reset email sent!');
    } catch (error) {
      const errorMessage = error.response?.data?.message || 'Failed to send reset email';
      toast.error(errorMessage);
      throw error;
    }
  };

  // Reset password
  const resetPassword = async (token, password) => {
    try {
      await api.post('/api/auth/reset-password', { token, password });
      toast.success('Password reset successful!');
    } catch (error) {
      const errorMessage = error.response?.data?.message || 'Password reset failed';
      toast.error(errorMessage);
      throw error;
    }
  };

  // Toggle project in watchlist
  const toggleWatchlist = async (projectId) => {
    try {
      const response = await api.post(`/api/users/watchlist/${projectId}`);
      
      dispatch({
        type: AUTH_ACTIONS.UPDATE_USER,
        payload: { watchlist: response.data.watchlist },
      });
      
      const isAdded = response.data.watchlist.includes(projectId);
      toast.success(isAdded ? 'Added to watchlist' : 'Removed from watchlist');
    } catch (error) {
      const errorMessage = error.response?.data?.message || 'Failed to update watchlist';
      toast.error(errorMessage);
      throw error;
    }
  };

  // Clear error
  const clearError = () => {
    dispatch({ type: AUTH_ACTIONS.CLEAR_ERROR });
  };

  // Refresh user data from server
  const refreshUser = async () => {
    try {
      const response = await api.get('/api/auth/me');
      dispatch({
        type: AUTH_ACTIONS.UPDATE_USER,
        payload: response.data.user,
      });
    } catch (error) {
      console.error('Failed to refresh user data:', error);
    }
  };

  const value = {
    ...state,
    login,
    faceLogin,
    register,
    logout,
    updateUser,
    setupFaceRecognition,
    verifyIdentity,
    forgotPassword,
    resetPassword,
    toggleWatchlist,
    refreshUser,
    clearError,
    api,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

// Custom hook to use auth context
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export default AuthContext;
