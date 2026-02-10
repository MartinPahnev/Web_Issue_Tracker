import React, { useState } from 'react';
import { ALL_STATUSES, ALL_PRIORITIES } from './Helpers';
import { ticketService } from '../services/ticketService';
import { userService } from '../services/userService';
import './CreateTicket.css';

const CreateTicket = ({ onSuccess, onCancel, projects }) => {
    
    const [ticketData, setTicketData] = useState({
        title: '',
        description: '',
        status: 'Open',
        priority: 'Medium',
        assigneeInput: '',
        selectedProject: '',
        dueDate: '',
        tags: ''
    });

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errors, setErrors] = useState({});
    const [generalError, setGeneralError] = useState(null);
    const [projectMembers, setProjectMembers] = useState([]);
    const [memberNames, setMemberNames] = useState({});

    // Check if projects are available
    if (!projects || projects.length === 0) {
        return (
            <div className="create-ticket-form">
                <h2>Create New Ticket</h2>
                <div className="error-message">
                    <p>No projects available. Please create a project first.</p>
                    <button onClick={() => window.location.href = '/projects'} className="btn btn-primary">
                        Go to Projects
                    </button>
                </div>
            </div>
        );
    }

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setTicketData(prev => ({
            ...prev,
            [name]: value
        }));
        if (errors[name]) {
            setErrors(prev => ({ ...prev, [name]: null }));
        }

        // If project is changed, update available members
        if (name === 'selectedProject') {
            const selectedProject = projects.find(p => p.name === value);
            if (selectedProject) {
                setProjectMembers(selectedProject.members || []);
                // Fetch member names
                const fetchMemberNames = async () => {
                    const names = {};
                    for (const memberId of selectedProject.members || []) {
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
            } else {
                setProjectMembers([]);
                setMemberNames({});
            }
        }
    };

    const validate = () => {
        const newErrors = {};
        if (!ticketData.title.trim()) newErrors.title = 'Title is required';
        if (!ticketData.description.trim()) newErrors.description = 'Description is required';
        if (!ticketData.selectedProject) newErrors.selectedProject = 'Project is required';
        if (!ticketData.status) newErrors.status = 'Status is required';
        if (!ticketData.priority) newErrors.priority = 'Priority is required';
        if (!ticketData.assigneeInput) newErrors.assigneeInput = 'Assignee is required';

        if (ticketData.dueDate) {
            const dueDate = new Date(ticketData.dueDate);
            const today = new Date();
            if (dueDate < today) {
                newErrors.dueDate = 'Due date cannot be in the past';
            }
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (isSubmitting) return;

        try {
            setIsSubmitting(true);
            setGeneralError(null);
            setErrors({});

            if (!validate()) {
                return;
            }

            // Process tags
            const tags = ticketData.tags
                ? ticketData.tags.split(',').map(tag => tag.trim()).filter(Boolean)
                : [];

            // Get project ID from selected project name
            const selectedProject = projects.find(p => p.name === ticketData.selectedProject);
            if (!selectedProject) {
                setErrors(prev => ({
                    ...prev,
                    selectedProject: 'Invalid project selection'
                }));
                return;
            }

            const projectId = selectedProject.id;
            if (!projectId) {
                setErrors(prev => ({
                    ...prev,
                    selectedProject: 'Invalid project data'
                }));
                return;
            }

            const payload = {
                title: ticketData.title,
                description: ticketData.description,
                status: ticketData.status,
                priority: ticketData.priority,
                assigneeId: ticketData.assigneeInput, // Now using the member ID directly
                projectId: projectId,
                dueDate: ticketData.dueDate ? new Date(ticketData.dueDate).toISOString() : null,
                meta: {
                    Tags: tags,
                    Attachments: []
                }
            };

            const response = await ticketService.createTicket(payload);

            if (onSuccess) {
                onSuccess(response);
            }
        } catch (err) {
            console.error('Error creating ticket:', err);
            setGeneralError(err.message || 'Failed to create ticket');
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="create-ticket">
            <div className="create-ticket-header">
                <h2>Create New Ticket</h2>
                <div className="header-actions">
                    <button 
                        className="cancel-btn" 
                        onClick={onCancel}
                        disabled={isSubmitting}
                    >
                        Cancel
                    </button>
                    <button 
                        className="submit-button" 
                        onClick={handleSubmit}
                        disabled={isSubmitting}
                    >
                        Create Ticket
                    </button>
                </div>
            </div>

            <form className="create-ticket-form" onSubmit={handleSubmit}>
                {generalError && <div className="submit-error">{generalError}</div>}
                
                <div className="form-grid">
                    <div className="form-main">
                        <div className="form-group">
                            <label htmlFor="title">Title</label>
                            <input
                                type="text"
                                id="title"
                                name="title"
                                value={ticketData.title}
                                onChange={handleInputChange}
                                className={errors.title ? 'error' : ''}
                                disabled={isSubmitting}
                                placeholder="Enter ticket title"
                            />
                            {errors.title && <span className="error-message">{errors.title}</span>}
                        </div>

                        <div className="form-group">
                            <label htmlFor="description">Description</label>
                            <textarea
                                id="description"
                                name="description"
                                value={ticketData.description}
                                onChange={handleInputChange}
                                className={errors.description ? 'error' : ''}
                                disabled={isSubmitting}
                                placeholder="Describe the issue or feature request"
                                rows="6"
                            />
                            {errors.description && <span className="error-message">{errors.description}</span>}
                        </div>

                        <div className="form-group">
                            <label htmlFor="selectedProject">Project</label>
                            <select
                                id="selectedProject"
                                name="selectedProject"
                                value={ticketData.selectedProject}
                                onChange={handleInputChange}
                                className={errors.selectedProject ? 'error' : ''}
                                disabled={isSubmitting}
                            >
                                <option value="">Select a project</option>
                                {projects.map(project => (
                                    <option key={project.id} value={project.name}>
                                        {project.name}
                                    </option>
                                ))}
                            </select>
                            {errors.selectedProject && <span className="error-message">{errors.selectedProject}</span>}
                        </div>

                        <div className="form-group">
                            <label htmlFor="tags">Tags</label>
                            <input
                                type="text"
                                id="tags"
                                name="tags"
                                value={ticketData.tags}
                                onChange={handleInputChange}
                                disabled={isSubmitting}
                                placeholder="Enter tags separated by commas"
                            />
                        </div>
                    </div>

                    <div className="form-sidebar">
                        <div className="form-group">
                            <label htmlFor="status">Status</label>
                            <select
                                id="status"
                                name="status"
                                value="Open"
                                onChange={handleInputChange}
                                className={errors.status ? 'error' : ''}
                                disabled={true}
                            >
                                {ALL_STATUSES.map(status => (
                                    <option key={status} value={status}>
                                        {status}
                                    </option>
                                ))}
                            </select>
                            {errors.status && <span className="error-message">{errors.status}</span>}
                        </div>

                        <div className="form-group">
                            <label htmlFor="priority">Priority</label>
                            <select
                                id="priority"
                                name="priority"
                                value={ticketData.priority}
                                onChange={handleInputChange}
                                className={errors.priority ? 'error' : ''}
                                disabled={isSubmitting}
                            >
                                {ALL_PRIORITIES.map(priority => (
                                    <option key={priority} value={priority}>
                                        {priority}
                                    </option>
                                ))}
                            </select>
                            {errors.priority && <span className="error-message">{errors.priority}</span>}
                        </div>

                        <div className="form-group">
                            <label htmlFor="assigneeInput">Assignee</label>
                            <select
                                id="assigneeInput"
                                name="assigneeInput"
                                value={ticketData.assigneeInput}
                                onChange={handleInputChange}
                                className={errors.assigneeInput ? 'error' : ''}
                                disabled={isSubmitting || !ticketData.selectedProject}
                            >
                                <option value="">Select an assignee</option>
                                {projectMembers.map((memberId) => (
                                    <option key={memberId} value={memberId}>
                                        {memberNames[memberId] || 'Unknown User'}
                                    </option>
                                ))}
                            </select>
                            {!ticketData.selectedProject && (
                                <span className="help-text">Please select a project first</span>
                            )}
                            {errors.assigneeInput && <span className="error-message">{errors.assigneeInput}</span>}
                        </div>

                        <div className="form-group">
                            <label htmlFor="dueDate">Due Date</label>
                            <input
                                type="date"
                                id="dueDate"
                                name="dueDate"
                                value={ticketData.dueDate}
                                onChange={handleInputChange}
                                className={errors.dueDate ? 'error' : ''}
                                disabled={isSubmitting}
                            />
                            {errors.dueDate && <span className="error-message">{errors.dueDate}</span>}
                        </div>
                    </div>
                </div>
            </form>
        </div>
    );
};

export default CreateTicket; 