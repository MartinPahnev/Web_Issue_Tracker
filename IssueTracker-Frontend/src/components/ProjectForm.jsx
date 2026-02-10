import React, { useState, useEffect, useRef } from 'react';
import { projectService } from '../services/projectService';
import { userService } from '../services/userService';
import './ProjectForm.css';

const ProjectForm = ({ onSubmit, onCancel, currentUser }) => {
    const formRef = useRef(null);
    const submissionLockRef = useRef(false);
    const [projectData, setProjectData] = useState({
        name: '',
        description: '', 
        startDate: '',
        endDate: '',
        members: '',
        createdById: currentUser.id
    });

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState('');
    const [hasSubmitted, setHasSubmitted] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [isNavigating, setIsNavigating] = useState(false);
    const [memberSuggestions, setMemberSuggestions] = useState([]);
    const [selectedMembers, setSelectedMembers] = useState([]);
    const [errors, setErrors] = useState({});

    useEffect(() => {
        // Update createdById whenever currentUser changes
        setProjectData(prev => ({
            ...prev,
            createdById: currentUser.id
        }));
    }, [currentUser]);

    // Reset submission lock when component unmounts
    useEffect(() => {
        return () => {
            submissionLockRef.current = false;
        };
    }, []);

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setProjectData(prev => ({
            ...prev,
            [name]: value
        }));
        if (error) setError('');

        // Validate dates when either date field changes
        if (name === 'startDate' || name === 'endDate') {
            const startDate = name === 'startDate' ? value : projectData.startDate;
            const endDate = name === 'endDate' ? value : projectData.endDate;
            
            if (startDate && endDate) {
                const start = new Date(startDate);
                const end = new Date(endDate);
                if (end <= start) {
                    setError('End date must be after start date');
                }
            }
        }

        // Handle member input changes
        if (name === 'members') {
            const searchTerm = value.split(',').pop().trim();
            if (searchTerm.length >= 2) {
                searchMembers(searchTerm);
            } else {
                setMemberSuggestions([]);
            }
        }
    };

    const searchMembers = async (searchTerm) => {
        try {
            const users = await userService.searchUsers(searchTerm);
            // Filter out already selected members and the current user
            const filteredUsers = users.filter(user => 
                !selectedMembers.some(m => m.id === user.id) && 
                user.id !== currentUser.id
            );
            setMemberSuggestions(filteredUsers);
        } catch (error) {
            console.error('Error searching members:', error);
            setMemberSuggestions([]);
        }
    };

    const handleMemberSelect = (user) => {
        setSelectedMembers(prev => [...prev, user]);
        setProjectData(prev => ({
            ...prev,
            members: ''
        }));
        setMemberSuggestions([]);
    };

    const handleMemberRemove = (userId) => {
        setSelectedMembers(prev => prev.filter(m => m.id !== userId));
        const memberToRemove = selectedMembers.find(m => m.id === userId);
        if (memberToRemove) {
            setProjectData(prev => ({
                ...prev,
                members: prev.members
                    .split(',')
                    .filter(m => m.trim() !== memberToRemove.username)
                    .join(',')
            }));
        }
    };

    const validate = () => {
        const newErrors = {};
        
        if (!projectData.name?.trim()) {
            newErrors.name = 'Project name is required';
        }

        if (!projectData.description?.trim()) {
            newErrors.description = 'Project description is required';
        }

        if (!projectData.startDate) {
            newErrors.startDate = 'Start date is required';
        }

        if (projectData.endDate && new Date(projectData.endDate) <= new Date(projectData.startDate)) {
            newErrors.endDate = 'End date must be after start date';
        }

        if (selectedMembers.length === 0) {
            newErrors.members = 'At least one member is required';
        }

        return newErrors;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (isSubmitting || hasSubmitted || submissionLockRef.current) {
            console.log('Submission blocked:', { isSubmitting, hasSubmitted, isLocked: submissionLockRef.current });
            return;
        }

        try {
            setIsSubmitting(true);
            setHasSubmitted(true);
            submissionLockRef.current = true;
            setError(null);
            setErrors({});

            const validationErrors = validate();
            if (Object.keys(validationErrors).length > 0) {
                setErrors(validationErrors);
                return;
            }

            // Get current user data
            const currentUserData = await userService.getCurrentUser();
            if (!currentUserData) {
                setError('Failed to get current user data');
                return;
            }

            // Format data for API
            const formattedData = {
                name: projectData.name.trim(),
                description: projectData.description.trim(),
                startDate: new Date(projectData.startDate).toISOString(),
                endDate: projectData.endDate ? new Date(projectData.endDate).toISOString() : null,
                memberIds: [currentUserData.id, ...selectedMembers.map(m => m.id)],
                createdById: currentUserData.id
            };

            console.log('Submitting project data:', formattedData);
            await onSubmit(formattedData);
            
            // Only reset form if submission was successful
            setProjectData({
                name: '',
                description: '',
                startDate: '',
                endDate: '',
                members: '',
                createdById: currentUserData.id
            });
            setSelectedMembers([]);
            
        } catch (error) {
            console.error('Error in handleSubmit:', error);
            // Handle specific error cases
            if (error.message?.includes('already exists')) {
                setError('A project with this name already exists. Please choose a different name.');
            } else {
                setError(error.message || 'Failed to create project');
            }
        } finally {
            setIsSubmitting(false);
            setHasSubmitted(false);
            submissionLockRef.current = false;
        }
    };

    return (
        <div className="create-project">
            <div className="create-project-header">
                <h2>Create New Project</h2>
                <div className="header-actions">
                    <button 
                        className="cancel-btn" 
                        onClick={onCancel}
                        disabled={isSubmitting}
                    >
                        Cancel
                    </button>
                    <button 
                        className="submit-btn" 
                        onClick={handleSubmit}
                        disabled={isSubmitting}
                    >
                        {isSubmitting ? 'Creating...' : 'Create Project'}
                    </button>
                </div>
            </div>

            <form onSubmit={handleSubmit} className="project-form">
                {error && <div className="error-message">{error}</div>}
                {isLoading && <div className="loading-message">Creating project...</div>}
                {isNavigating && <div className="loading-message">Navigating to project...</div>}
                
                <div className="form-group">
                    <label htmlFor="name">Project Name</label>
                    <input
                        type="text"
                        id="name"
                        name="name"
                        value={projectData.name}
                        onChange={handleInputChange}
                        className={errors.name ? 'error' : ''}
                        disabled={isSubmitting}
                        placeholder="Enter project name"
                    />
                    {errors.name && <span className="error-message">{errors.name}</span>}
                </div>

                <div className="form-group">
                    <label htmlFor="description">Description</label>
                    <textarea
                        id="description"
                        name="description"
                        value={projectData.description}
                        onChange={handleInputChange}
                        className={errors.description ? 'error' : ''}
                        disabled={isSubmitting}
                        placeholder="Enter project description"
                        rows={4}
                    />
                    {errors.description && <span className="error-message">{errors.description}</span>}
                </div>

                 <div className="form-group">
                    <label htmlFor="members">Project Members</label>
                    <div className="members-input-container">
                        <div className="selected-members">
                            {selectedMembers.map(member => (
                                <span key={member.id} className="member-tag">
                                    {member.username}
                                    <button
                                        type="button"
                                        onClick={() => handleMemberRemove(member.id)}
                                        className="remove-member"
                                    >
                                        ×
                                    </button>
                                </span>
                            ))}
                        </div>
                        <input
                            type="text"
                            id="members"
                            name="members"
                            value={projectData.members}
                            onChange={handleInputChange}
                            placeholder="Type member username and press Enter"
                            disabled={isSubmitting || isLoading || isNavigating}
                        />
                        {memberSuggestions.length > 0 && (
                            <div className="member-suggestions">
                                {memberSuggestions.map(user => (
                                    <div
                                        key={user.id}
                                        className="suggestion-item"
                                        onClick={() => handleMemberSelect(user)}
                                    >
                                        {user.username}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                <div className="form-row">
                    <div className="form-group">
                        <label htmlFor="startDate">Start Date</label>
                        <input
                            type="date"
                            id="startDate"
                            name="startDate"
                            value={projectData.startDate}
                            onChange={handleInputChange}
                            disabled={isSubmitting}
                            className={errors.startDate ? 'error' : ''}
                        />
                        {errors.startDate && <span className="error-message">{errors.startDate}</span>}
                    </div>

                    <div className="form-group">
                        <label htmlFor="endDate">End Date (Optional)</label>
                        <input
                            type="date"
                            id="endDate"
                            name="endDate"
                            value={projectData.endDate}
                            onChange={handleInputChange}
                            disabled={isSubmitting}
                            className={errors.endDate ? 'error' : ''}
                        />
                        {errors.endDate && <span className="error-message">{errors.endDate}</span>}
                    </div>
                </div>

                <div className="form-group readonly">
                    <label>Created By</label>
                    <input
                        type="text"
                        value={currentUser.fullName || currentUser.username}
                        disabled
                        className="readonly-input"
                    />
                </div>
            </form>
        </div>
    );
};

export default ProjectForm; 