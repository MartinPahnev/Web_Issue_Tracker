import React, { useState, useEffect, useCallback } from 'react';
import { ticketService } from '../services/ticketService';
import { userService } from '../services/userService';
import { projectService } from '../services/projectService';
import { FiPlus, FiActivity, FiCheck, FiMinus} from 'react-icons/fi';
import './TicketList.css';
import { ALL_STATUSES, STATUS_DISPLAY_NAMES } from './Helpers';

// Custom debounce hook
const useDebounce = (value, delay) => {
    const [debouncedValue, setDebouncedValue] = useState(value);

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedValue(value);
        }, delay);

        return () => {
            clearTimeout(timer);
        };
    }, [value, delay]);

    return debouncedValue;
};

const TicketList = ({ 
    onTicketSelect, 
    onCreateTicket,
    currentView,
    onViewChange,
    filterValue,
    onFilterChange,
    searchQuery,
    onSearchChange,
    initialTickets = []
}) => {
    const [localSearchQuery, setLocalSearchQuery] = useState('');
    const [tickets, setTickets] = useState(initialTickets);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [activeFilter, setActiveFilter] = useState('all');
    const [selectedTags, setSelectedTags] = useState([]);
    const [availableTags, setAvailableTags] = useState([]);
    const [assigneeNames, setAssigneeNames] = useState({});
    const [projectNames, setProjectNames] = useState({});

    // Debounce the search query
    const debouncedSearchQuery = useDebounce(searchQuery, 300);

    // Fetch tickets with search parameters
    useEffect(() => {
        const fetchTickets = async () => {
            try {
                setLoading(true);
                const fetchedTickets = await ticketService.getAllTickets(debouncedSearchQuery, activeFilter !== 'all' ? activeFilter : null);
                setTickets(fetchedTickets);
                setError(null);
            } catch (err) {
                setError('Failed to fetch tickets');
                console.error('Error fetching tickets:', err);
            } finally {
                setLoading(false);
            }
        };

        fetchTickets();
    }, [debouncedSearchQuery, activeFilter]);

    // Initialize tickets from props if available
    useEffect(() => {
        if (initialTickets.length > 0) {
            setTickets(initialTickets);
        }
    }, [initialTickets]);

    useEffect(() => {
        // Extract unique tags from all tickets
        const tags = new Set();
        const projects = new Set();
        (tickets || []).forEach(ticket => {
            if (ticket && ticket.meta) {
                const ticketTags = ticket.meta.Tags || ticket.meta.tags || [];
                ticketTags.forEach(tag => tags.add(tag));
            }
            if (ticket && ticket.projectId) {
                projects.add(ticket.projectId);
            }
        });
        setAvailableTags(Array.from(tags).sort());
    }, [tickets]);

    // Fetch assignee names and project names
    useEffect(() => {
        const fetchNames = async () => {
            const names = {};
            const projectNames = {};
            
            for (const ticket of tickets) {
                // Fetch assignee names
                if (ticket.assignee && !assigneeNames[ticket.assignee]) {
                    try {
                        const user = await userService.getUserById(ticket.assignee);
                        names[ticket.assignee] = user.username || user.fullName || 'Unknown User';
                        console.log('Fetched assignee:', { id: ticket.assignee, name: names[ticket.assignee] });
                    } catch (error) {
                        console.error('Error fetching assignee:', error);
                        names[ticket.assignee] = 'Unknown User';
                    }
                }

                // Fetch project names
                if (ticket.projectId && !projectNames[ticket.projectId]) {
                    try {
                        const project = await projectService.getProjectById(ticket.projectId);
                        projectNames[ticket.projectId] = project.name || 'Unknown Project';
                        console.log('Fetched project:', { id: ticket.projectId, name: projectNames[ticket.projectId] });
                    } catch (error) {
                        console.error('Error fetching project:', error);
                        projectNames[ticket.projectId] = 'Unknown Project';
                    }
                }
            }
            setAssigneeNames(prev => ({ ...prev, ...names }));
            setProjectNames(prev => ({ ...prev, ...projectNames }));
        };

        fetchNames();
    }, [tickets]);

    const handleSearchChange = (e) => {
        setLocalSearchQuery(e.target.value);
    };

    const handleTagClick = (tag) => {
        setSelectedTags(prev => {
            if (prev.includes(tag)) {
                return prev.filter(t => t !== tag);
            }
            return [...prev, tag];
        });
    };

    const filteredTickets = (tickets || []).filter(ticket => {
        if (!ticket) return false;

        // Status filter
        const ticketStatus = (ticket.status || 'new').toLowerCase();
        if (activeFilter !== 'all' && ticketStatus !== activeFilter.toLowerCase()) {
            return false;
        }

        // Tags filter
        if (selectedTags.length > 0) {
            const ticketTags = ticket.meta?.Tags || [];
            const hasAllSelectedTags = selectedTags.every(tag => 
                ticketTags.some(t => t.toLowerCase() === tag.toLowerCase())
            );
            if (!hasAllSelectedTags) return false;
        }

        // Search filter
        if (localSearchQuery) {
            const searchLower = localSearchQuery.toLowerCase();
            
            // Get assignee and project names
            const assigneeName = assigneeNames[ticket.assignee] || '';
            const projectName = projectNames[ticket.projectId] || '';
            const ticketTags = ticket.meta?.Tags || [];
            
            const matchesSearch = 
                (ticket.title || '').toLowerCase().includes(searchLower) ||
                (ticket.description || '').toLowerCase().includes(searchLower) ||
                assigneeName.toLowerCase().includes(searchLower) ||
                projectName.toLowerCase().includes(searchLower) ||
                ticketTags.some(tag => tag.toLowerCase().includes(searchLower));
                
            if (!matchesSearch) return false;
        }

        return true;
    });

    const getStatusIcon = (status) => {
        if (!status) return null;
        
        switch (status.toLowerCase()) {
            case 'open':
                return <FiPlus size={16} />;
            case 'in progress':
                return <FiActivity size={16} />;
            case 'closed':
                return <FiCheck size={16} />;
            case 'cancelled':
                return <FiMinus size={16} />;
            default:
                return null;
        }
    };

    return (
        <div className="ticket-container">
            <div className="search-bar">
                <input
                    type="text"
                    placeholder="Search tickets by title, description, tags, assignee, or project..."
                    value={localSearchQuery || ''}
                    onChange={handleSearchChange}
                    className="search-input"
                />
            </div>

            <div className="tags-filter">
                {availableTags.map(tag => (
                    <button
                        key={tag}
                        className={`tag-filter-btn ${selectedTags.includes(tag) ? 'active' : ''}`}
                        onClick={() => handleTagClick(tag)}
                    >
                        {tag}
                    </button>
                ))}
            </div>

            <div className="filters">
                <button 
                    className={`filter-btn ${activeFilter === 'all' ? 'active' : ''}`}
                    onClick={() => setActiveFilter('all')}
                >
                    All Tickets
                </button>
                {ALL_STATUSES.map(status => (
                    <button
                        key={status}
                        className={`filter-btn ${activeFilter === status ? 'active' : ''} ${status}`}
                        onClick={() => setActiveFilter(status)}
                    >
                        {getStatusIcon(status)}
                        {STATUS_DISPLAY_NAMES[status]}
                    </button>
                ))}
            </div>

            <div className="tickets-list">
                {!filteredTickets || filteredTickets.length === 0 ? (
                    <div className="no-tickets">
                        <p>No tickets found. Create a new ticket to get started!</p>
                    </div>
                ) : (
                    filteredTickets.map(ticket => (
                        <div 
                            key={ticket.id || Math.random()} 
                            className={`ticket-card ${(ticket.status || 'new').toLowerCase().replace(' ', '-')}`}
                            onClick={() => onTicketSelect(ticket.id)}
                        >
                            <div className="ticket-card-header">
                                <span className="ticket-id">#{ticket.id}</span>
                                <div className={`status-badge ${(ticket.status || 'new').toLowerCase().replace(' ', '-')}`}>
                                    {getStatusIcon(ticket.status)}
                                    <span>{STATUS_DISPLAY_NAMES[(ticket.status || 'new').toLowerCase()] || ticket.status || 'New'}</span>
                                </div>
                            </div>
                            
                            <h3 className="ticket-title">{ticket.title || 'Untitled'}</h3>
                            
                            <div className="ticket-tags">
                                {(ticket.meta?.Tags || []).map((tag, index) => (
                                    <span key={index} className="tag">{tag}</span>
                                ))}
                            </div>
                            
                            <p className="ticket-description">{ticket.description || 'No description'}</p>
                            
                            <div className="ticket-footer">
                                <div className="assignee">
                                    <div className="avatar" style={{ backgroundColor: `var(--${(ticket.status || 'new').toLowerCase().replace(' ', '-')}-color)` }}>
                                        {assigneeNames[ticket.assignee] ? assigneeNames[ticket.assignee].split(' ').map(n => n[0]).join('') : '??'}
                                    </div>
                                    <span>{assigneeNames[ticket.assignee] || 'Unassigned'}</span>
                                </div>
                                <div className="ticket-meta">
                                    <div className="priority-indicator">
                                        <span className="priority-label">Priority:</span>
                                        <div className={`priority-level ${(ticket.priority || 'medium').toLowerCase()}`}>
                                            {ticket.priority || 'Medium'}
                                        </div>
                                    </div>
                                    {ticket.dueDate && (
                                        <span className="ticket-date">
                                            Due: {new Date(ticket.dueDate).toLocaleDateString()}
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>
                    ))
                )}
            </div>
        </div>
    );
};

export default TicketList; 