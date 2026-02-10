import React, { useState, useEffect } from 'react';
import { ticketService } from '../services/ticketService';
import { userService } from '../services/userService';
import {
    ALL_STATUSES, STATUS_DISPLAY_NAMES, ALL_PRIORITIES, PRIORITY_DISPLAY_NAMES,
    formatDate, StatusBadge, PriorityIndicator, TagsDisplay,
    formatDateToInput, parseDateFromInput, CommentsDisplay, AttachmentsDisplay
} from './Helpers';
import {
    getAllowedTransitions,
    getStatusDisplayName,
    getStatusDescription,
    isTransitionAllowed
} from '../config/workflow';
import './TicketDetails.css';

const MAX_TAGS = 10;
const MAX_ATTACHMENTS = 5;

const TicketDetails = ({ ticketId, onBack, onUpdate, onDelete, projects }) => {
    const [ticketData, setTicketData] = useState(null);
    const [isEditing, setIsEditing] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState(null);
    const [editedData, setEditedData] = useState({});
    const [errors, setErrors] = useState({});
    const [newCommentText, setNewCommentText] = useState('');
    const [projectMembers, setProjectMembers] = useState([]);
    const [assigneeName, setAssigneeName] = useState('');
    const [memberNames, setMemberNames] = useState({});
    const [isSubmitting, setIsSubmitting] = useState(false);

    const loadTicket = async () => {
        try {
            setIsLoading(true);
            setError(null);
            
            // Check if we have a token
            const token = localStorage.getItem('token');
            if (!token) {
                throw new Error('No authentication token found. Please log in again.');
            }

            const data = await ticketService.getTicketById(ticketId);
            if (!data) {
                throw new Error('No ticket data received from server');
            }
            setTicketData(data);
            
            // Reset editing state when loading new ticket
            setIsEditing(false);
            setEditedData({});
            setErrors({});
            setNewCommentText('');

            if (data.assignee) {
                fetchAssigneeName(data.assignee);
            }
        } catch (err) {
            console.error('Error loading ticket:', err);
            // Only set error if we're not in the middle of an update
            if (!isEditing) {
                setError(err.message || 'Failed to load ticket');
            }
            // Clear invalid token if unauthorized
            if (err.status === 401) {
                localStorage.removeItem('token');
                localStorage.removeItem('user');
            }
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        loadTicket();
    }, [ticketId]);

    useEffect(() => {
        if (isEditing && ticketData) {
            
            // Ensure we have a proper tags array
            const tags = Array.isArray(ticketData.meta?.tags) ? ticketData.meta.tags :
                        [];
            
            setEditedData({
                ...ticketData,
                projectId: ticketData.projectId || '',
                assigneeName: ticketData.assignee || '',
                dueDateString: ticketData.dueDate ? formatDateToInput(new Date(ticketData.dueDate)) : '',
                tagsString: tags.join(', ')
            });
            setErrors({});
            setNewCommentText('');
        }
    }, [isEditing, ticketData]);

    useEffect(() => {
        if (editedData.projectId) {
            const selectedProject = projects.find(p => p.id === editedData.projectId);
            const members = selectedProject?.members || [];
            setProjectMembers(members);
            
            // Fetch names for all project members
            const fetchMemberNames = async () => {
                const names = {};
                for (const memberId of members) {
                    try {
                        const user = await userService.getUserById(memberId);
                        names[memberId] = user.username || user.fullName || 'Unknown User';
                    } catch (error) {
                        console.error('Error fetching member:', error);
                        names[memberId] = 'Unknown User';
                    }
                }
                setMemberNames(names);
            };
            
            fetchMemberNames();
            
            // Clear assignee if not in project members
            if (editedData.assigneeName && !members.includes(editedData.assigneeName)) {
                setEditedData(prev => ({ ...prev, assigneeName: '' }));
            }
        } else {
            setProjectMembers([]);
            setMemberNames({});
        }
    }, [editedData.projectId, editedData.assigneeName, projects]);

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setEditedData(prev => ({ ...prev, [name]: value }));

        // Update assigneeName when assignee changes
        if (name === 'assigneeName') {
            const selectedMemberName = memberNames[value] || value;
            setAssigneeName(selectedMemberName);
        }

        // Clear error when field is edited
        if (errors[name]) {
            setErrors(prev => ({ ...prev, [name]: null }));
        }
        if (name === 'tagsString' && errors.tags) setErrors(prev => ({ ...prev, tags: null }));
        if (name === 'dueDateString' && errors.dueDate) setErrors(prev => ({ ...prev, dueDate: null }));
    };

    const handleNewCommentChange = (e) => {
        const value = e.target.value;
        setNewCommentText(value);
        if (errors.newComment) {
            setErrors(prev => ({ ...prev, newComment: null }));
        }
    };

    const handleAddComment = async () => {
        if (!newCommentText.trim()) {
            setErrors(prev => ({ ...prev, newComment: 'Comment cannot be empty' }));
            return;
        }

        try {
            setIsLoading(true);
            const newComment = await ticketService.addTicketComment(ticketId, newCommentText.trim());
            
            // Update local ticket data with new comment
            setTicketData(prev => ({
                ...prev,
                comments: [...(prev.comments || []), newComment]
            }));
            
            setNewCommentText('');
            setErrors(prev => ({ ...prev, newComment: null }));
        } catch (err) {
            console.error('Error adding comment:', err);
            setErrors(prev => ({ ...prev, newComment: err.message || 'Failed to add comment' }));
        } finally {
            setIsLoading(false);
        }
    };

    const handleStatusChange = (e) => {
        const newStatus = e.target.value;
        const currentStatus = ticketData?.status;
        
        // If we don't have the current status, just update without validation
        if (!currentStatus) {
            handleInputChange(e);
            return;
        }

        if (!isTransitionAllowed(currentStatus, newStatus)) {
            setErrors(prev => ({
                ...prev,
                status: `Cannot transition from ${getStatusDisplayName(currentStatus)} to ${getStatusDisplayName(newStatus)}`
            }));
            return;
        }
        handleInputChange(e);
    };

    const handleProjectChange = (e) => {
        const projectId = e.target.value;
        const selectedProject = projects.find(p => p.id === projectId);
        setEditedData(prev => ({
            ...prev,
            projectId,
            projectName: selectedProject ? selectedProject.name : ''
        }));
        if (errors.projectId) {
            setErrors(prev => ({ ...prev, projectId: null }));
        }
    };

    const validate = () => {
        const newErrors = {};
        if (!editedData.title?.trim()) newErrors.title = 'Title is required';
        if (!editedData.description?.trim()) newErrors.description = 'Description is required';
        if (!editedData.projectId) newErrors.projectId = 'Project is required';
        if (!editedData.status) newErrors.status = 'Status is required';
        if (!editedData.priority) newErrors.priority = 'Priority is required';
        if (!editedData.assigneeName?.trim()) newErrors.assigneeName = 'Assignee name is required';

        if (editedData.dueDateString) {
            const dueDate = new Date(editedData.dueDateString);
            const today = new Date();
            if (dueDate < today) {
                newErrors.dueDate = 'Due date cannot be in the past';
            }
        }

        if (editedData.tagsString) {
            const tags = editedData.tagsString.split(',').map(tag => tag.trim()).filter(Boolean);
            if (tags.length > MAX_TAGS) {
                newErrors.tags = `Maximum ${MAX_TAGS} tags allowed`;
            }
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleEdit = () => setIsEditing(true);

    const handleCancel = () => {
        setIsEditing(false);
        setErrors({});
    };

    const handleSave = async () => {
        if (isSubmitting || !validate()) return;

        try {
            setIsSubmitting(true);
            setIsLoading(true);
            
            // Get assignee's user ID
            const assigneeInput = editedData.assigneeName.trim();
            let assigneeId = assigneeInput;

            // Only fetch user if we have a username (not an ID)
            if (!assigneeInput.match(/^[0-9a-fA-F]{24}$/)) {
                const assigneeResponse = await userService.getUserByUsername(assigneeInput);
                assigneeId = assigneeResponse?.id || assigneeResponse?._id;
                
                if (!assigneeId) {
                    setErrors(prev => ({
                        ...prev,
                        assigneeName: 'Invalid username or ID. Please enter a valid username or ID.'
                    }));
                    setIsLoading(false);
                    setIsSubmitting(false);
                    return;
                }
            }

            // Process tags
            const tags = editedData.tagsString
                ? editedData.tagsString.split(',').map(tag => tag.trim()).filter(Boolean)
                : (Array.isArray(ticketData.meta?.Tags) ? ticketData.meta.Tags : []);

            // Prepare the complete update payload
            const updatedTicket = {
                id: ticketId,
                title: editedData.title,
                description: editedData.description,
                status: editedData.status,
                priority: editedData.priority,
                projectId: editedData.projectId,
                assigneeId: assigneeId,
                dueDate: editedData.dueDateString ? new Date(editedData.dueDateString).toISOString() : null,
                comments: ticketData.comments || [],
                meta: {
                    ...(ticketData.meta || {}),
                    ...(ticketData.Meta || {}),
                    Tags: tags,
                    Attachments: Array.isArray(ticketData.meta?.Attachments) ? ticketData.meta.Attachments : []
                }
            };

            // First update the ticket
            const response = await ticketService.updateTicket(ticketId, updatedTicket);

            // Then update local state
            setTicketData(response);
            setIsEditing(false);
            setEditedData({});
            setErrors({});

            // No need to notify parent since we're refreshing the data anyway
            // if (onUpdate) {
            //     onUpdate(response);
            // }
        } catch (err) {
            console.error('Error updating ticket:', err);
            setErrors(prev => ({
                ...prev,
                submit: err.message || 'Failed to update ticket'
            }));
        } finally {
            setIsLoading(false);
            setIsSubmitting(false);
        }
    };

    const handleDelete = async () => {
        if (window.confirm('Are you sure you want to delete this ticket? This action cannot be undone.')) {
            try {
                setIsLoading(true);
                await ticketService.deleteTicket(ticketId);
                if (onDelete) onDelete();
            } catch (err) {
                setErrors(prev => ({ ...prev, submit: err.message || 'Failed to delete ticket' }));
            } finally {
                setIsLoading(false);
            }
        }
    };

    const fetchAssigneeName = async (assigneeId) => {
        try {
            const user = await userService.getUserById(assigneeId);
            setAssigneeName(user.username || user.fullName || 'Unknown User');
        } catch (error) {
            console.error('Error fetching assignee:', error);
            setAssigneeName('Unknown User');
        }
    };

    if (isLoading) {
        return (
            <div className="ticket-details loading">
                <div className="loading-spinner">Loading ticket details...</div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="ticket-details error">
                <div className="error-message">
                    <h3>Error Loading Ticket</h3>
                    <p>{error}</p>
                    <button onClick={loadTicket} className="retry-button">
                        Try Again
                    </button>
                </div>
            </div>
        );
    }

    if (!ticketData) {
        return (
            <div className="ticket-details error">
                <div className="error-message">
                    <h3>Ticket Not Found</h3>
                    <p>The requested ticket could not be found.</p>
                    <button onClick={onBack} className="back-button">
                        Go Back
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="container ticket-page">
            <div className="ticket-header">
                <button className="btn btn-secondary" onClick={onBack}>
                     &larr; Back
                </button>
                <div className="ticket-actions">
                    {isEditing ? (
                        <>
                            <button className="btn btn-success" onClick={handleSave} disabled={isSubmitting}>
                                {isSubmitting ? 'Saving...' : '✔ Save'}
                            </button>
                            <button className="btn btn-secondary" onClick={handleCancel} disabled={isSubmitting}>
                                ✖ Cancel
                            </button>
                        </>
                    ) : (
                        <>
                            <button className="btn btn-primary" onClick={handleEdit} disabled={isSubmitting}>
                                ✎ Edit
                            </button>
                            <button className="btn btn-danger" onClick={handleDelete} disabled={isSubmitting}>
                                🗑️ Delete
                            </button>
                        </>
                    )}
                </div>
            </div>

            {errors.submit && (
                <div className="error-banner" style={{ margin: '0 24px 16px' }}>{errors.submit}</div>
            )}

            <div className="ticket-body">
                <div className="ticket-main-content">
                    <div className="detail-group">
                        <label className="detail-label" htmlFor="title">Title</label>
                        {isEditing ? (
                            <>
                                <input
                                    type="text" id="title" name="title"
                                    className={`form-input ${errors.title ? 'is-invalid' : ''}`}
                                    value={editedData.title || ''}
                                    onChange={handleInputChange}
                                    disabled={isSubmitting}
                                />
                                {errors.title && <div className="validation-error">{errors.title}</div>}
                            </>
                        ) : (
                            <h2 className="detail-value ticket-title-display">{ticketData.title}</h2>
                        )}
                    </div>

                    <div className="detail-group">
                        <label className="detail-label" htmlFor="description">Description</label>
                        {isEditing ? (
                            <>
                                <textarea
                                    id="description" name="description" rows="5"
                                    className={`form-textarea ${errors.description ? 'is-invalid' : ''}`}
                                    value={editedData.description || ''}
                                    onChange={handleInputChange}
                                    disabled={isSubmitting}
                                />
                                {errors.description && <div className="validation-error">{errors.description}</div>}
                            </>
                        ) : (
                            <div className="detail-value description-display">{ticketData.description}</div>
                        )}
                    </div>

                    <div className="detail-group">
                        <label className="detail-label">Comments</label>
                        <CommentsDisplay comments={ticketData.comments || []} />
                        <div className="add-comment-section">
                            <label className="detail-label" htmlFor="new-comment">Add a new comment</label>
                            <textarea
                                id="new-comment" name="newComment" rows="3"
                                className={`form-textarea ${errors.newComment ? 'is-invalid' : ''}`}
                                placeholder="Write your comment..."
                                value={newCommentText}
                                onChange={handleNewCommentChange}
                                disabled={isSubmitting}
                            />
                            {errors.newComment && <div className="validation-error">{errors.newComment}</div>}
                            <button
                                className="add-comment-button"
                                onClick={handleAddComment}
                                disabled={isSubmitting || !newCommentText.trim()}
                            >
                                {isSubmitting ? 'Adding...' : 'Add Comment'}
                            </button>
                        </div>
                    </div>
                </div>

                <div className="ticket-sidebar">
                    <div className="detail-group">
                         <label className="detail-label">Ticket ID</label>
                         <div className="detail-value text-muted">{ticketData.id}</div>
                    </div>

                    <div className="detail-group">
                        <label className="detail-label" htmlFor="status">Status</label>
                        {isEditing ? (
                            <>
                                <select
                                    id="status" name="status"
                                    className={`form-select ${errors.status ? 'is-invalid' : ''}`}
                                    value={editedData.status || ''}
                                    onChange={handleStatusChange}
                                    disabled={isSubmitting}
                                >
                                    <option value={ticketData.status} disabled>{getStatusDisplayName(ticketData.status)} (Current)</option>
                                    {getAllowedTransitions(ticketData.status).map(statusValue => (
                                        <option key={statusValue} value={statusValue}>
                                            &rarr; {STATUS_DISPLAY_NAMES[statusValue] || statusValue}
                                        </option>
                                    ))}
                                </select>
                                {errors.status && <div className="validation-error">{errors.status}</div>}
                            </>
                        ) : (
                            <StatusBadge status={ticketData.status} />
                        )}
                    </div>

                    <div className="detail-group">
                        <label className="detail-label" htmlFor="priority">Priority</label>
                        {isEditing ? (
                            <>
                                <select
                                    id="priority" name="priority"
                                    className={`form-select ${errors.priority ? 'is-invalid' : ''}`}
                                    value={editedData.priority || ''}
                                    onChange={handleInputChange}
                                    disabled={isSubmitting}
                                >
                                    {ALL_PRIORITIES.map(priorityValue => (
                                        <option key={priorityValue} value={priorityValue}>
                                            {PRIORITY_DISPLAY_NAMES[priorityValue] || priorityValue}
                                        </option>
                                    ))}
                                </select>
                                {errors.priority && <div className="validation-error">{errors.priority}</div>}
                            </>
                        ) : (
                            <PriorityIndicator priority={ticketData.priority} />
                        )}
                    </div>

                    <div className="detail-group">
                        <label className="detail-label" htmlFor="projectId">Project</label>
                        {isEditing ? (
                            <>
                                <select
                                    id="projectId" name="projectId"
                                    className={`form-select ${errors.projectId ? 'is-invalid' : ''}`}
                                    value={editedData.projectId || ''}
                                    onChange={handleProjectChange}
                                    disabled={isSubmitting}
                                >
                                    <option value="">- Select a Project -</option>
                                    {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                                </select>
                                {errors.projectId && <div className="validation-error">{errors.projectId}</div>}
                            </>
                        ) : (
                            <div className="detail-value project-name">{ticketData.projectName || 'N/A'}</div>
                        )}
                    </div>

                    <div className="detail-group">
                        <label className="detail-label" htmlFor="assigneeName">Assignee</label>
                        {isEditing ? (
                            <>
                                <select
                                    id="assigneeName" name="assigneeName"
                                    className={`form-select ${errors.assigneeName ? 'is-invalid' : ''}`}
                                    value={editedData.assigneeName || ''}
                                    onChange={handleInputChange}
                                    disabled={isSubmitting || !editedData.projectId}
                                >
                                    <option value="">- Select an Assignee -</option>
                                    {projectMembers.map(memberId => (
                                        <option key={memberId} value={memberId}>
                                            {memberNames[memberId] || 'Loading...'}
                                        </option>
                                    ))}
                                </select>
                                {errors.assigneeName && <div className="validation-error">{errors.assigneeName}</div>}
                            </>
                        ) : (
                            <div className="detail-value">{assigneeName || 'Unassigned'}</div>
                        )}
                    </div>

                    <div className="detail-group">
                        <label className="detail-label" htmlFor="dueDateString">Due Date</label>
                        {isEditing ? (
                            <>
                                <input
                                    type="date" id="dueDateString" name="dueDateString"
                                    className={`form-input ${errors.dueDate ? 'is-invalid' : ''}`}
                                    value={editedData.dueDateString || ''}
                                    onChange={handleInputChange}
                                    disabled={isSubmitting}
                                />
                                {errors.dueDate && <div className="validation-error">{errors.dueDate}</div>}
                            </>
                        ) : (
                            <div className="detail-value">{ticketData.dueDate ? formatDate(ticketData.dueDate) : 'Not set'}</div>
                        )}
                    </div>

                    <div className="detail-group">
                        <label className="detail-label" htmlFor="tagsString">Tags</label>
                        {isEditing ? (
                            <>
                                <input
                                    type="text" id="tagsString" name="tagsString"
                                    className={`form-input ${errors.tags ? 'is-invalid' : ''}`}
                                    value={editedData.tagsString || ''}
                                    onChange={handleInputChange}
                                    placeholder="Tags, separated by comma"
                                    disabled={isSubmitting}
                                />
                                {errors.tags && <div className="validation-error">{errors.tags}</div>}
                            </>
                        ) : (
                            <TagsDisplay tags={ticketData.meta?.tags || ticketData.meta?.Tags} />
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default TicketDetails;