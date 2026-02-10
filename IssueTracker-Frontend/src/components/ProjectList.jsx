import React, { useState, useEffect } from 'react';
import { projectService } from '../services/projectService';
import { ticketService } from '../services/ticketService';
import { userService } from '../services/userService';
import { FiEdit2, FiTrash2 } from 'react-icons/fi';
import './ProjectList.css';

const ProjectList = ({ onProjectDeleted, onProjectUpdated }) => {
    const [projects, setProjects] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState(null);
    const [editingProject, setEditingProject] = useState(null);
    const [memberNames, setMemberNames] = useState({});
    const [editForm, setEditForm] = useState({
        name: '',
        description: '',
        startDate: '',
        endDate: '',
        members: ''
    });
    const [selectedMembers, setSelectedMembers] = useState([]);
    const [memberSuggestions, setMemberSuggestions] = useState([]);

    useEffect(() => {
        loadProjects();
    }, []);

    // Fetch member names
    useEffect(() => {
        const fetchMemberNames = async () => {
            const names = {};
            const memberIds = new Set();
            
            // Collect all unique member IDs
            projects.forEach(project => {
                if (project.members) {
                    project.members.forEach(id => memberIds.add(id));
                }
            });
            
            // Fetch names for each member
            for (const memberId of memberIds) {
                if (!memberNames[memberId]) {
                    try {
                        const user = await userService.getUserById(memberId);
                        names[memberId] = user.username || user.fullName || 'Unknown User';
                    } catch (error) {
                        names[memberId] = 'Unknown User';
                    }
                }
            }
            
            setMemberNames(prev => ({ ...prev, ...names }));
        };

        if (projects.length > 0) {
            fetchMemberNames();
        }
    }, [projects]);

    const loadProjects = async () => {
        try {
            setIsLoading(true);
            setError(null);
            const data = await projectService.getAllProjects();
            setProjects(data);
        } catch (err) {
            setError(err.message || 'Failed to load projects');
        } finally {
            setIsLoading(false);
        }
    };

    const handleEditClick = async (project) => {
        setEditingProject(project);
        
        // Fetch member data for the project
        const members = [];
        for (const memberId of project.members || []) {
            try {
                const user = await userService.getUserById(memberId);
                members.push(user);
            } catch (error) {
                console.error('Error fetching member:', error);
            }
        }
        
        setSelectedMembers(members);
        setEditForm({
            name: project.name,
            description: project.description,
            startDate: project.startDate ? new Date(project.startDate).toISOString().split('T')[0] : '',
            endDate: project.endDate ? new Date(project.endDate).toISOString().split('T')[0] : '',
            members: ''
        });
    };

    const handleCancelEdit = () => {
        setEditingProject(null);
        setEditForm({
            name: '',
            description: '',
            startDate: '',
            endDate: '',
            members: ''
        });
        setSelectedMembers([]);
        setMemberSuggestions([]);
    };

    const handleMemberSearch = async (searchTerm) => {
        if (searchTerm.length < 2) {
            setMemberSuggestions([]);
            return;
        }

        try {
            const users = await userService.searchUsers(searchTerm);
            // Filter out already selected members
            const filteredUsers = users.filter(user => 
                !selectedMembers.some(m => m.id === user.id)
            );
            setMemberSuggestions(filteredUsers);
        } catch (error) {
            console.error('Error searching members:', error);
            setMemberSuggestions([]);
        }
    };

    const handleMemberSelect = (user) => {
        setSelectedMembers(prev => [...prev, user]);
        setEditForm(prev => ({
            ...prev,
            members: ''
        }));
        setMemberSuggestions([]);
    };

    const handleMemberRemove = (userId) => {
        setSelectedMembers(prev => prev.filter(m => m.id !== userId));
    };

    const handleSaveEdit = async () => {
        if (editingProject) {
            try {
                setIsLoading(true);
                
                const updatedProject = await projectService.updateProject(editingProject.id, {
                    ...editForm,
                    memberIds: selectedMembers.map(m => m.id)
                });
                
                await loadProjects(); // Reload the projects list
                setEditingProject(null);
                setSelectedMembers([]);
                
                // Notify parent components about the project update
                if (typeof onProjectUpdated === 'function') {
                    onProjectUpdated(updatedProject);
                }
            } catch (err) {
                setError(err.message || 'Failed to update project');
            } finally {
                setIsLoading(false);
            }
        }
    };

    const handleDelete = async (projectId) => {
        const confirmMessage = 'Are you sure you want to delete this project?\n\n' +
            'This will:\n' +
            '- Delete all tickets associated with this project\n' +
            '- Remove all project members\n' +
            '- Delete all project data\n\n' +
            'This action cannot be undone.';

        if (window.confirm(confirmMessage)) {
            try {
                setIsLoading(true);
                setError(null);

                // Get all tickets for this project first
                const projectTickets = await ticketService.getTicketsByProject(projectId);
                
                // Delete the project
                await projectService.deleteProject(projectId);
                
                // Update local state
                setProjects(prev => prev.filter(p => p.id !== projectId));
                
                // Show detailed success message
                const message = `Project deleted successfully.\n${projectTickets.length} tickets were also deleted.`;
                const successMessage = document.createElement('div');
                successMessage.className = 'success-message';
                successMessage.textContent = message;
                document.body.appendChild(successMessage);
                setTimeout(() => successMessage.remove(), 3000);
                
                // Notify parent components if needed
                if (typeof onProjectDeleted === 'function') {
                    onProjectDeleted(projectId, projectTickets.map(t => t.id));
                }
            } catch (err) {
                setError('Failed to delete project: ' + (err.message || 'Please try again.'));
            } finally {
                setIsLoading(false);
            }
        }
    };

    if (isLoading) {
        return (
            <div className="project-list loading">
                <div className="loading-spinner">Loading projects...</div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="project-list error">
                <div className="error-message">
                    <h3>Error Loading Projects</h3>
                    <p>{error}</p>
                    <button onClick={loadProjects} className="retry-button">
                        Try Again
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="project-list">
            <div className="project-list-header">
                <h2>Projects</h2>
            </div>

            <div className="projects-grid">
                {projects.length === 0 ? (
                    <div className="no-projects">
                        <p>No projects found. Create a new project to get started!</p>
                    </div>
                ) : projects.map(project => (
                    <div key={project.id} className="project-card">
                        {editingProject?.id === project.id ? (
                            <div className="project-edit-form">
                                <input
                                    type="text"
                                    value={editForm.name}
                                    onChange={(e) => setEditForm(prev => ({ ...prev, name: e.target.value }))}
                                    placeholder="Project name"
                                    className="edit-input"
                                />
                                <textarea
                                    value={editForm.description}
                                    onChange={(e) => setEditForm(prev => ({ ...prev, description: e.target.value }))}
                                    placeholder="Project description"
                                    className="edit-input"
                                />
                                <div className="form-group">
                                    <label>Start Date</label>
                                    <input
                                        type="date"
                                        value={editForm.startDate}
                                        onChange={(e) => setEditForm(prev => ({ ...prev, startDate: e.target.value }))}
                                        className="edit-input"
                                    />
                                </div>
                                <div className="form-group">
                                    <label>End Date</label>
                                    <input
                                        type="date"
                                        value={editForm.endDate}
                                        onChange={(e) => setEditForm(prev => ({ ...prev, endDate: e.target.value }))}
                                        className="edit-input"
                                    />
                                </div>
                                <div className="form-group">
                                    <label>Project Members</label>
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
                                            value={editForm.members}
                                            onChange={(e) => {
                                                setEditForm(prev => ({ ...prev, members: e.target.value }));
                                                handleMemberSearch(e.target.value);
                                            }}
                                            placeholder="Type member username and press Enter"
                                            className="edit-input"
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
                                    <small className="help-text">Type member usernames and press Enter to add them</small>
                                </div>
                                <div className="edit-actions">
                                    <button
                                        className="save-button"
                                        onClick={handleSaveEdit}
                                        disabled={isLoading}
                                    >
                                        Save Changes
                                    </button>
                                    <button
                                        className="cancel-btn"
                                        onClick={handleCancelEdit}
                                        disabled={isLoading}
                                    >
                                        Cancel
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <>
                                <div className="project-header">
                                    <h3>{project.name}</h3>
                                    <div className="project-actions">
                                        <button 
                                            onClick={() => handleEditClick(project)}
                                            className="edit-button"
                                            disabled={isLoading}
                                        >
                                            <FiEdit2 size={16} />
                                        </button>
                                        <button 
                                            onClick={() => handleDelete(project.id)}
                                            className="delete-button"
                                            disabled={isLoading}
                                        >
                                            <FiTrash2 size={16} />
                                        </button>
                                    </div>
                                </div>
                                <div className="project-status">
                                    <span className={`status-badge ${project.status.toLowerCase()}`}>
                                        {project.status}
                                    </span>
                                </div>
                                <p className="project-description">{project.description}</p>
                                <div className="project-details">
                                    <div className="project-dates">
                                        <div className="date-item">
                                            <span className="detail-label">Start Date:</span>
                                            <span>{new Date(project.startDate).toLocaleDateString()}</span>
                                        </div>
                                        {project.endDate && (
                                            <div className="date-item">
                                                <span className="detail-label">End Date:</span>
                                                <span>{new Date(project.endDate).toLocaleDateString()}</span>
                                            </div>
                                        )}
                                    </div>
                                    {project.members && project.members.length > 0 && (
                                        <div className="project-members">
                                            <span className="detail-label">Members:</span>
                                            <div className="members-list">
                                                {project.members.map((memberId) => (
                                                    <span key={memberId} className="member-badge">
                                                        {memberNames[memberId] || 'Loading...'}
                                                    </span>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                                <div className="project-meta">
                                    <span>Created: {new Date(project.createdAt).toLocaleDateString()}</span>
                                </div>
                            </>
                        )}
                    </div>
                ))}
            </div>
        </div>
    );
};

export default ProjectList; 