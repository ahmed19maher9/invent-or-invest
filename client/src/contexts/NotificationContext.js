import React, { createContext, useContext, useState, useReducer } from 'react';
import toast from 'react-hot-toast';

const NotificationContext = createContext();

const notificationReducer = (state, action) => {
  switch (action.type) {
    case 'ADD_NOTIFICATION':
      return {
        ...state,
        notifications: [...state.notifications, action.payload],
        unreadCount: state.unreadCount + 1
      };
    case 'MARK_AS_READ':
      return {
        ...state,
        notifications: state.notifications.map(notification =>
          notification.id === action.payload
            ? { ...notification, read: true }
            : notification
        ),
        unreadCount: Math.max(0, state.unreadCount - 1)
      };
    case 'CLEAR_NOTIFICATIONS':
      return {
        notifications: [],
        unreadCount: 0
      };
    default:
      return state;
  }
};

export const NotificationProvider = ({ children }) => {
  const [state, dispatch] = useReducer(notificationReducer, {
    notifications: [],
    unreadCount: 0
  });

  const addNotification = (notification) => {
    // Prevent duplicate notification spam if the same message is sent repeatedly
    const isDuplicate = state.notifications.some(
      n => !n.read && n.message === notification.message
    );
    if (isDuplicate) return;

    dispatch({ type: 'ADD_NOTIFICATION', payload: notification });
    toast(notification.message, {
      duration: notification.duration || 4000,
      position: 'top-right',
      style: {
        background: notification.type === 'success' ? '#10b981' : 
                     notification.type === 'error' ? '#ef4444' : 
                     notification.type === 'warning' ? '#f59e0b' : '#3b82f6',
        color: '#ffffff'
      }
    });
  };

  const markAsRead = (notificationId) => {
    dispatch({ type: 'MARK_AS_READ', payload: notificationId });
  };

  const clearNotifications = () => {
    dispatch({ type: 'CLEAR_NOTIFICATIONS' });
  };

  return (
    <NotificationContext.Provider value={{ ...state, addNotification, markAsRead, clearNotifications }}>
      {children}
    </NotificationContext.Provider>
  );
};

export const useNotifications = () => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotifications must be used within a NotificationProvider');
  }
  return context;
};
