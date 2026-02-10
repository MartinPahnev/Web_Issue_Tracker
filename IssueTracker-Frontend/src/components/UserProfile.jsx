import React, { useState, useEffect } from 'react';
import { userService } from '../services/userService';
import './UserProfile.css';

const UserProfile = () => {
  const [isEditing, setIsEditing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [userData, setUserData] = useState(null);
  const [editedData, setEditedData] = useState(null);

  const roles = ['admin', 'developer', 'manager'];

  useEffect(() => {
    loadUserProfile();
  }, []);

  const loadUserProfile = async () => {
    try {
      setIsLoading(true);
      setError(null);
      
      // Check if we have a token
      const token = localStorage.getItem('token');
      if (!token) {
        throw new Error('No authentication token found. Please log in again.');
      }

      const data = await userService.getCurrentUser();
      if (!data) {
        throw new Error('Failed to load user profile data');
      }

      setUserData(data);
      setEditedData(data);
    } catch (err) {
      console.error('Profile loading error:', err);
      setError(err.message || 'Failed to load user profile');
      // Clear invalid token if unauthorized
      if (err.status === 401) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleChange = (field) => (event) => {
    setEditedData({
      ...editedData,
      [field]: event.target.value,
    });
  };

  const handleSave = async () => {
    try {
      setIsLoading(true);
      setError(null);

      // Only send the fields that should be updated
      const updateData = {
        id: userData.id,
        username: editedData.username,
        email: editedData.email,
        fullName: editedData.fullName,
        role: editedData.role
      };

      await userService.updateCurrentUser(updateData);
      
      // Since the update endpoint returns NoContent, we need to fetch the updated user data
      const updatedUser = await userService.getCurrentUser();
      setUserData(updatedUser);
      setIsEditing(false);
      
      // Update stored user data
      const storedUser = JSON.parse(localStorage.getItem('user'));
      if (storedUser) {
        localStorage.setItem('user', JSON.stringify({
          ...storedUser,
          ...updatedUser
        }));
      }
    } catch (err) {
      console.error('Profile update error:', err);
      // Show more detailed error message if available
      const errorMessage = err.response?.data?.error || err.message || 'Failed to update user profile';
      setError(errorMessage);
      if (err.status === 401) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancel = () => {
    setEditedData(userData);
    setIsEditing(false);
    setError(null);
  };

  if (isLoading && !userData) {
    return (
      <div className="profile-container loading">
        <div className="loading-spinner">Loading user profile...</div>
      </div>
    );
  }

  if (error && !userData) {
    return (
      <div className="profile-container error">
        <div className="error-message">
          <h3>Error Loading Profile</h3>
          <p>{error}</p>
          <button onClick={loadUserProfile} className="retry-button">
            Try Again
          </button>
        </div>
      </div>
    );
  }

  if (!userData) {
    return (
      <div className="profile-container error">
        <div className="error-message">
          <h3>Profile Not Found</h3>
          <p>Could not load user profile. Please try logging in again.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="profile-container">
      <div className="profile-card">
        <div className="profile-header">
          <h1>User Profile</h1>
          <div className="profile-actions">
            {!isEditing ? (
              <button 
                className="edit-button"
                onClick={() => setIsEditing(true)}
                disabled={isLoading}
              >
                Edit Profile
              </button>
            ) : (
              <>
                <button 
                  className="save-button"
                  onClick={handleSave}
                  disabled={isLoading}
                >
                  {isLoading ? 'Saving...' : 'Save Changes'}
                </button>
                <button 
                  className="cancel-btn"
                  onClick={handleCancel}
                  disabled={isLoading}
                >
                  Cancel
                </button>
              </>
            )}
          </div>
        </div>

        {error && (
          <div className="error-banner">
            {error}
          </div>
        )}

        <div className="profile-fields">
          <div className="form-group">
            <label htmlFor="username">Username</label>
            <input
              id="username"
              type="text"
              value={isEditing ? editedData.username : userData.username}
              onChange={handleChange('username')}
              disabled={!isEditing || isLoading}
            />
          </div>

          <div className="form-group">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              value={isEditing ? editedData.email : userData.email}
              onChange={handleChange('email')}
              disabled={!isEditing || isLoading}
            />
          </div>

          <div className="form-group">
            <label htmlFor="fullName">Full Name</label>
            <input
              id="fullName"
              type="text"
              value={isEditing ? editedData.fullName : userData.fullName}
              onChange={handleChange('fullName')}
              disabled={!isEditing || isLoading}
            />
          </div>

          <div className="form-group">
            <label htmlFor="role">Role</label>
            <select
              id="role"
              value={isEditing ? editedData.role : userData.role}
              onChange={handleChange('role')}
              disabled={!isEditing || isLoading}
            >
              {roles.map((role) => (
                <option key={role} value={role}>
                  {role.charAt(0).toUpperCase() + role.slice(1)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {userData.createdAt && (
          <div className="profile-footer">
            <p className="text-muted">
              Member since {new Date(userData.createdAt).toLocaleDateString()}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default UserProfile; 