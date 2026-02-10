import React, { useState, useEffect, useRef } from 'react';
import './App.css';
import Login from './components/Login';
import Register from './components/Register';
import TicketDetails from './components/TicketDetails';
import TicketList from './components/TicketList';
import CreateTicket from './components/CreateTicket';
import ProjectForm from './components/ProjectForm';
import ProjectList from './components/ProjectList';
import UserProfile from './components/UserProfile';
import { projectService } from './services/projectService';
import { ticketService } from './services/ticketService';
import { FiPlus, FiUser, FiLogOut, FiEdit } from 'react-icons/fi';

function App() {
    const [user, setUser] = useState(null);
    const [view, setView] = useState('login');
    const [selectedTicket, setSelectedTicket] = useState(null);
    const [isCreating, setIsCreating] = useState(false);
    const [isCreatingProject, setIsCreatingProject] = useState(false);
    const [tickets, setTickets] = useState([]);
    const [projects, setProjects] = useState([]);
    const [currentView, setCurrentView] = useState('all');
    const [filterValue, setFilterValue] = useState('');
    const [searchQuery, setSearchQuery] = useState('');
    const [showProjects, setShowProjects] = useState(false);
    const [showProfile, setShowProfile] = useState(false);
    const [error, setError] = useState('');
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [currentUser, setCurrentUser] = useState(null);
    const [showProfileDropdown, setShowProfileDropdown] = useState(false);
    const dropdownRef = useRef(null);

    // Add click outside handler
    useEffect(() => {
        function handleClickOutside(event) {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setShowProfileDropdown(false);
            }
        }

        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, []);

    // Effect to check for stored user data on mount
    useEffect(() => {
        try {
            const storedUser = localStorage.getItem('user');
            if (storedUser) {
                const userData = JSON.parse(storedUser);
                if (userData && userData.id) {  // Verify we have valid user data with ID
                    setUser(userData);
                    setView('tickets');
                } else {
                    // Invalid user data, clean up localStorage
                    localStorage.removeItem('user');
                    localStorage.removeItem('token');
                }
            }
        } catch (error) {
            console.error('Error parsing stored user data:', error);
            // Clean up invalid data
            localStorage.removeItem('user');
            localStorage.removeItem('token');
        }
    }, []);

    // Load projects and tickets when user is authenticated
    useEffect(() => {
        const loadData = async () => {
            if (user) {
                try {
                    const token = localStorage.getItem('token');
                    if (!token) {
                        throw new Error('No authentication token found');
                    }
                    projectService.setToken(token);
                    ticketService.setToken(token);
                    
                    // Load projects
                    const projectsData = await projectService.getAllProjects();
                    
                    setProjects(projectsData);
                    
                    // Load tickets
                    const ticketsData = await ticketService.getAllTickets();
                    setTickets(ticketsData);
                } catch (error) {
                    console.error('Error loading data:', error);
                }
            }
        };
        loadData();
    }, [user]);

    const handleLogin = (userData) => {
        // Store user data in localStorage and ensure it has the required fields
        const userToStore = {
            ...userData,
            id: userData.id || userData._id // Handle both possible ID field names
        };
        localStorage.setItem('user', JSON.stringify(userToStore));
        // Set the token in the project service
        if (userData.token) {
            projectService.setToken(userData.token);
        }
        setUser(userToStore);
        setView('tickets');
    };

    const handleLogout = () => {
        localStorage.removeItem('user');
        localStorage.removeItem('token');
        setUser(null);
        setView('login');
        setSelectedTicket(null);
        setIsCreating(false);
        setIsCreatingProject(false);
        setShowProfile(false);
    };

    const handleBackToLogin = () => {
        setView('login');
    };

    const handleTicketSelect = (ticketId) => {
        setSelectedTicket(ticketId);
        setIsCreating(false);
        setIsCreatingProject(false);
        setView('tickets');
    };

    const handleBackToList = () => {
        // Clear selection without triggering any updates
        setSelectedTicket(null);
        setIsCreating(false);
        setIsCreatingProject(false);
        setView('tickets');
        
        // Refresh the tickets list to ensure we have the latest data
        const loadTickets = async () => {
            try {
                const data = await ticketService.getAllTickets();
                if (data) {
                    setTickets(data);
                }
            } catch (error) {
                console.error('Error refreshing tickets:', error);
            }
        };
        loadTickets();
    };

    const handleCreateTicket = () => {
        setSelectedTicket(null);
        setIsCreating(true);
        setIsCreatingProject(false);
        setView('tickets');
    };

    const handleCreateProject = () => {
        setIsCreatingProject(true);
        setSelectedTicket(null);
        setView('projects');
    };

    const handleProjectSubmit = async (projectData) => {
        try {
            // First check if we already have a project with this name
            const existingProjects = await projectService.getAllProjects();
            if (existingProjects.some(p => p.name === projectData.name)) {
                throw new Error('A project with this name already exists');
            }

            // Create the project
            await projectService.createProject(projectData);
            
            // Refresh the projects list
            const updatedProjects = await projectService.getAllProjects();
            setProjects(updatedProjects);
            setIsCreatingProject(false);
            setView('projects');
        } catch (error) {
            console.error('Error in handleProjectSubmit:', error);
            throw error;
        }
    };

    const handleTicketSubmit = async (ticketData) => {
        try {
            let newTicket;
            if (ticketData.id) {
                // Ticket already created, just update state
                newTicket = ticketData;
                const updatedTickets = await ticketService.getAllTickets();
                setTickets(updatedTickets);
            } else {
                // Create new ticket
                newTicket = await ticketService.createTicket(ticketData);
                const updatedTickets = await ticketService.getAllTickets();
                setTickets(updatedTickets);
            }
            setSelectedTicket(null);
            setView('tickets');
        } catch (error) {
            throw error;
        }
    };

    const handleTicketUpdate = async (updatedTicket) => {
        if (!updatedTicket || !updatedTicket.id) {
            throw new Error('Invalid ticket data received');
        }
        try {
            const response = await ticketService.updateTicket(updatedTicket.id, updatedTicket);
            setTickets(prev => prev.map(ticket => 
                ticket.id === response.id ? response : ticket
            ));
            setSelectedTicket(response);
        } catch (error) {
            throw error;
        }
    };

    const handleTicketDelete = (ticketId) => {
        setTickets(prev => prev.filter(ticket => ticket.id !== ticketId));
        setSelectedTicket(null);
    };

    const getFilteredTickets = () => {
        let filtered = tickets;

        // Apply view filter
        switch (currentView) {
            case 'byProject':
                filtered = filtered.filter(ticket => ticket.projectId === filterValue);
                break;
            case 'byAssignee':
                filtered = filtered.filter(ticket => ticket.assigneeName === filterValue);
                break;
            case 'byStatus':
                filtered = filtered.filter(ticket => ticket.status === filterValue);
                break;
            default:
                break;
        }

        // Apply search filter
        if (searchQuery) {
            const searchLower = searchQuery.toLowerCase();
            filtered = filtered.filter(ticket => 
                ticket.title.toLowerCase().includes(searchLower) ||
                ticket.description.toLowerCase().includes(searchLower) ||
                (ticket.meta?.Tags || ticket.meta?.tags || []).some(tag => 
                    tag.toLowerCase().includes(searchLower)
                )
            );
        }

        return filtered;
    };

    const getViewOptions = () => {
        switch (currentView) {
            case 'byProject':
                return projects
                    .filter(project => project && project.id) // Filter out invalid projects
                    .map(project => ({
                        value: project.id,
                        label: project.name || 'Unnamed Project'
                    }));
            case 'byAssignee':
                return [...new Set(tickets
                    .filter(ticket => ticket && ticket.assigneeName) // Filter out invalid tickets
                    .map(ticket => ticket.assigneeName))]
                    .map(name => ({ value: name, label: name }));
            case 'byStatus':
                return [...new Set(tickets
                    .filter(ticket => ticket && ticket.status) // Filter out invalid tickets
                    .map(ticket => ticket.status))]
                    .map(status => ({ value: status, label: status }));
            default:
                return [];
        }
    };

    const getHeaderText = () => {
        if (currentView === 'byProject' && filterValue) {
            const project = projects.find(p => p.id === filterValue);
            return project ? project.name : 'Issue Tracker';
        } else if (currentView === 'byAssignee' && filterValue) {
            return `Tickets Assigned to ${filterValue}`;
        } else if (currentView === 'byStatus' && filterValue) {
            return `${filterValue} Tickets`;
        }
        return 'Issue Tracker';
    };

    const handleFilterClick = (view) => {
        if (currentView === view) {
            setCurrentView('all');
            setFilterValue('');
        } else {
            setCurrentView(view);
            setFilterValue('');
        }
    };

    const handleEditProject = (updatedProject) => {
        setProjects(prev => prev.map(project => 
            project.id === updatedProject.id ? updatedProject : project
        ));
    };

    const handleDeleteProject = (projectId, deletedTicketIds) => {
        // Remove the project from local state
        setProjects(prev => prev.filter(project => project.id !== projectId));
        
        // Remove any tickets associated with this project
        setTickets(prev => prev.filter(ticket => !deletedTicketIds.includes(ticket.id)));
    };

    const toggleProjectsView = () => {
        setShowProjects(prev => !prev);
        setSelectedTicket(null);
        setIsCreating(false);
        setIsCreatingProject(false);
    };

    const handleProjectUpdate = async (updatedProject) => {
        try {
            // Update the project in local state
            setProjects(prev => prev.map(p => 
                p.id === updatedProject.id ? updatedProject : p
            ));
            
            // Refresh all tickets to get updated project information
            const updatedTickets = await ticketService.getAllTickets();
            setTickets(updatedTickets);
            
            // Show success message
            const successMessage = document.createElement('div');
            successMessage.className = 'success-message';
            successMessage.textContent = 'Project updated successfully!';
            document.body.appendChild(successMessage);
            setTimeout(() => successMessage.remove(), 3000);
        } catch (err) {
            console.error('Error handling project update:', err);
            // Show error message
            const errorMessage = document.createElement('div');
            errorMessage.className = 'error-message';
            errorMessage.textContent = 'Failed to refresh tickets after project update.';
            document.body.appendChild(errorMessage);
            setTimeout(() => errorMessage.remove(), 3000);
        }
    };

    if (!user) {
        return (
            <div className="app">
                <header className="app-header">
                    <div className="header-left">
                        <div className="logo">
                            <div className="logo-icon">
                                <FiEdit />
                            </div>
                            <h1>Issue Tracker</h1>
                        </div>
                    </div>
                </header>
                <div className="auth-container">
                    {view === 'login' ? (
                        <Login onLogin={handleLogin} onRegisterClick={() => setView('register')} />
                    ) : (
                        <Register onRegister={handleLogin} onLoginClick={() => setView('login')} />
                    )}
                </div>
            </div>
        );
    }

    return (
        <div className="app">
            <header className="app-header">
                <div className="header-left">
                    <div className="logo">
                        <div className="logo-icon">
                            <FiEdit />
                        </div>
                        <h1>Issue Tracker</h1>
                    </div>
                    <nav>
                        <button 
                            onClick={() => setView('tickets')}
                            className={view === 'tickets' ? 'active' : ''}
                        >
                            <span>Tickets</span>
                        </button>
                        <button 
                            onClick={() => setView('projects')}
                            className={view === 'projects' ? 'active' : ''}
                        >
                            <span>Projects</span>
                        </button>
                    </nav>
                    <div className="nav-actions">
                        {view === 'tickets' && (
                            <button className="nav-btn" onClick={() => setIsCreating(true)}>
                                <FiPlus size={20} />
                                <span>New Ticket</span>
                            </button>
                        )}
                        {view === 'projects' && (
                            <button className="nav-btn new-project" onClick={() => setIsCreatingProject(true)}>
                                <FiPlus size={20} />
                                <span>New Project</span>
                            </button>
                        )}
                    </div>
                </div>

                <div className="header-right">
                    <div className="profile-dropdown" ref={dropdownRef}>
                        <button 
                            className="profile-btn"
                            onClick={() => setShowProfileDropdown(!showProfileDropdown)}
                        >
                            <div className="avatar">
                                {user.fullName ? user.fullName.split(' ').map(n => n[0]).join('') : user.username[0]}
                            </div>
                        </button>
                        {showProfileDropdown && (
                            <div className="dropdown-menu">
                                <div className="dropdown-header">
                                    <div className="user-info">
                                        <span className="user-name">{user.fullName || user.username}</span>
                                        <span className="user-email">{user.email}</span>
                                        <span className="user-role">{user.role}</span>
                                    </div>
                                </div>
                                <button className="dropdown-item" onClick={() => setView('profile')}>
                                    <FiUser />
                                    Profile Settings
                                </button>
                                <button className="dropdown-item logout" onClick={handleLogout}>
                                    <FiLogOut />
                                    Logout
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </header>

            <main className="app-main">
                {view === 'profile' ? (
                    <UserProfile 
                        initialUserData={{
                            username: user.username,
                            email: user.email,
                            fullName: user.fullName,
                            role: user.role
                        }} 
                    />
                ) : view === 'projects' ? (
                    isCreatingProject ? (
                        <ProjectForm 
                            onSubmit={handleProjectSubmit}
                            onCancel={() => setIsCreatingProject(false)}
                            currentUser={user}
                        />
                    ) : (
                        <ProjectList 
                            projects={projects}
                            onCreateProject={handleCreateProject}
                            onProjectDeleted={handleDeleteProject}
                            onProjectUpdated={handleProjectUpdate}
                        />
                    )
                ) : (
                    // Tickets view
                    <div className="tickets-container">
                        {isCreating ? (
                            <CreateTicket
                                projects={projects}
                                onSuccess={(newTicket) => {
                                    setTickets(prev => [...prev, newTicket]);
                                    setIsCreating(false);
                                    setSelectedTicket(null);
                                }}
                                onCancel={() => {
                                    setIsCreating(false);
                                    setSelectedTicket(null);
                                }}
                            />
                        ) : selectedTicket ? (
                            <TicketDetails 
                                ticketId={selectedTicket}
                                onBack={handleBackToList}
                                onUpdate={handleTicketUpdate}
                                onDelete={handleTicketDelete}
                                projects={projects}
                            />
                        ) : (
                            <TicketList 
                                key={tickets.length}
                                tickets={getFilteredTickets()}
                                onTicketSelect={handleTicketSelect}
                                onCreateTicket={handleCreateTicket}
                                currentView={currentView}
                                onViewChange={handleFilterClick}
                                filterValue={filterValue}
                                onFilterChange={setFilterValue}
                                searchQuery={searchQuery}
                                onSearchChange={setSearchQuery}
                            />
                        )}
                    </div>
                )}
            </main>
        </div>
    );
}

export default App;
