import { createApiClient, API_ENDPOINTS } from '../config/api';
import { projectService } from './projectService';
import { userService } from './userService';

class TicketService {
    constructor() {
        const token = localStorage.getItem('token');
        this.api = createApiClient(token);
    }

    setToken(token) {
        this.api = createApiClient(token);
    }

    async getAllTickets(searchTerm = null, status = null, priority = null) {
        const token = localStorage.getItem('token');
        if (!token) {
            throw new Error('No authentication token found');
        }
        this.setToken(token);

        try {
            // Build query parameters
            const params = new URLSearchParams();
            if (searchTerm) params.append('searchTerm', searchTerm);
            if (status) params.append('status', status);
            if (priority) params.append('priority', priority);

            const response = await this.api.get(`${API_ENDPOINTS.TICKETS}?${params.toString()}`);
            
            // Process each ticket to include author information for comments and project information
            const processedTickets = await Promise.all(response.map(async (ticket) => {
                const processedTicket = await this.processTicket(ticket);
                return processedTicket;
            }));

            return processedTickets;
        } catch (error) {
            console.error('Error fetching tickets:', error);
            throw error;
        }
    }

    async getTicketById(id) {
        const token = localStorage.getItem('token');
        if (!token) {
            throw new Error('No authentication token found');
        }
        this.setToken(token);

        try {
            const response = await this.api.get(API_ENDPOINTS.TICKET_BY_ID(id));
            
            const processedTicket = await this.processTicket(response);
            return processedTicket;
        } catch (error) {
            console.error('Error fetching ticket:', error);
            throw error;
        }
    }

    async createTicket(ticketData) {
        const token = localStorage.getItem('token');
        if (!token) {
            throw new Error('No authentication token found');
        }
        this.setToken(token);
        
        // Get the current user's ID from localStorage
        const user = JSON.parse(localStorage.getItem('user'));
        if (!user || !user.id) {
            throw new Error('User information not found');
        }

        // Transform the data to match backend expectations
        const payload = {
            Title: ticketData.title,
            Description: ticketData.description,
            Status: ticketData.status,
            Priority: ticketData.priority,
            AssigneeId: ticketData.assigneeId,
            ProjectId: ticketData.projectId,
            CreatedById: user.id,
            DueDate: ticketData.dueDate,
            Meta: {
                Tags: ticketData.meta?.Tags || [],
                Attachments: ticketData.meta?.Attachments || []
            }
        };

        const response = await this.api.post(API_ENDPOINTS.TICKETS, payload);
        
        // Return the response directly if it's already the ticket data
        if (response && response.id) {
            return response;
        }
        
        // Otherwise try to get the data from response.data
        if (response && response.data) {
            return response.data;
        }
        
        // If we can't find the ticket data, throw an error
        throw new Error('Invalid response from server');
    }

    async updateTicket(id, ticketData) {
        const token = localStorage.getItem('token');
        if (!token) {
            throw new Error('No authentication token found');
        }
        this.setToken(token);
        
        // Get current ticket data to ensure we don't lose any existing data
        const currentTicket = await this.getTicketById(id);
        
        // Ensure we preserve the meta data structure
        const meta = {
            ...(currentTicket.meta || {}),
            ...(ticketData.meta || {}),
            Tags: Array.isArray(ticketData.meta?.Tags) ? ticketData.meta.Tags :
                  Array.isArray(currentTicket.meta?.Tags) ? currentTicket.meta.Tags :
                  [],
            Attachments: Array.isArray(ticketData.meta?.Attachments) ? ticketData.meta.Attachments :
                        Array.isArray(currentTicket.meta?.Attachments) ? currentTicket.meta.Attachments :
                        []
        };
        
        const payload = {
            Id: id,
            Title: ticketData.title,
            Description: ticketData.description,
            Status: ticketData.status,
            Priority: ticketData.priority,
            AssigneeId: ticketData.assigneeId,
            ProjectId: ticketData.projectId,
            DueDate: ticketData.dueDate ? new Date(ticketData.dueDate).toISOString() : null,
            Comments: (ticketData.comments || []).map(comment => ({
                Id: comment.Id || comment.id,
                Author: comment.Author || comment.author,
                Text: comment.Text || comment.text,
                CreatedAt: comment.CreatedAt || comment.createdAt,
                Type: comment.Type || comment.type || 'user'
            })),
            Meta: meta
        };

        const response = await this.api.put(API_ENDPOINTS.TICKET_BY_ID(id), payload);
        
        // After successful update, get the latest ticket data
        const updatedTicket = await this.getTicketById(id);
        return updatedTicket;
    }

    async deleteTicket(id) {
        const token = localStorage.getItem('token');
        if (!token) {
            throw new Error('No authentication token found');
        }
        this.setToken(token); // Ensure token is set in api client
        return this.api.delete(API_ENDPOINTS.TICKET_BY_ID(id));
    }

    async getTicketsByProject(projectId) {
        const token = localStorage.getItem('token');
        if (!token) {
            throw new Error('No authentication token found');
        }
        this.setToken(token);
        return this.api.get(API_ENDPOINTS.TICKETS_BY_PROJECT(projectId));
    }

    async addTicketComment(id, comment) {
        const token = localStorage.getItem('token');
        if (!token) {
            throw new Error('No authentication token found');
        }
        this.setToken(token);

        // Get current user info
        const user = JSON.parse(localStorage.getItem('user'));
        if (!user) {
            throw new Error('User information not found');
        }

        try {
            // Get full user info from API
            const userInfo = await this.api.get(API_ENDPOINTS.USER_BY_ID(user.id));

            // Get the current ticket first
            const ticket = await this.getTicketById(id);

            // Generate a unique ID for the comment (24 characters like MongoDB ObjectId)
            const generateId = () => {
                const timestamp = Math.floor(Date.now() / 1000).toString(16).padStart(8, '0');
                const random = Math.random().toString(16).slice(2).padStart(16, '0');
                return timestamp + random;
            };

            // Create comment data with a new ID
            const commentData = {
                Id: generateId(),
                Author: user.id,
                Text: comment,
                Type: 'user',
                CreatedAt: new Date().toISOString()
            };

            // Get existing comments and add the new one
            const existingComments = ticket.comments || [];
            const updatedComments = [...existingComments, commentData];
            
            // Prepare the update payload with all required fields
            const updatePayload = {
                Id: id,
                Title: ticket.title,
                Description: ticket.description,
                Status: ticket.status,
                Priority: ticket.priority,
                AssigneeId: ticket.assignee,
                ProjectId: ticket.projectId,
                DueDate: ticket.dueDate,
                Comments: updatedComments.map(comment => ({
                    Id: comment.Id || comment.id || generateId(), // Ensure each comment has an Id
                    Author: comment.Author || comment.author,
                    Text: comment.Text || comment.text,
                    CreatedAt: comment.CreatedAt || comment.createdAt || new Date().toISOString(),
                    Type: comment.Type || comment.type || 'user'
                })),
                Meta: ticket.meta
            };
            
            // Update the ticket
            const response = await this.api.put(API_ENDPOINTS.TICKET_BY_ID(id), updatePayload);
            
            // Return the processed comment
            const processedComment = {
                ...commentData,
                AuthorName: userInfo.fullName || userInfo.username || 'Unknown User'
            };
            return processedComment;
        } catch (error) {
            console.error('Error adding comment:', error);
            throw error;
        }
    }

    // Add new helper methods for metadata operations
    async addTag(ticketId, tag) {
        const ticket = await this.getTicketById(ticketId);
        const tags = [...(ticket.meta?.Tags || [])];
        if (!tags.includes(tag)) {
            tags.push(tag);
            await this.updateTicket(ticketId, { 
                ...ticket, 
                meta: {
                    ...ticket.meta,
                    Tags: tags
                }
            });
        }
    }

    async removeTag(ticketId, tag) {
        const ticket = await this.getTicketById(ticketId);
        const tags = (ticket.meta?.Tags || []).filter(t => t !== tag);
        await this.updateTicket(ticketId, { 
            ...ticket, 
            meta: {
                ...ticket.meta,
                Tags: tags
            }
        });
    }

    async addAttachment(ticketId, attachmentPath) {
        const ticket = await this.getTicketById(ticketId);
        const attachments = [...(ticket.meta?.Attachments || [])];
        if (!attachments.includes(attachmentPath)) {
            attachments.push(attachmentPath);
            await this.updateTicket(ticketId, { 
                ...ticket, 
                meta: {
                    ...ticket.meta,
                    Attachments: attachments
                }
            });
        }
    }

    async removeAttachment(ticketId, attachmentPath) {
        const ticket = await this.getTicketById(ticketId);
        const attachments = (ticket.meta?.Attachments || []).filter(a => a !== attachmentPath);
        await this.updateTicket(ticketId, { 
            ...ticket, 
            meta: {
                ...ticket.meta,
                Attachments: attachments
            }
        });
    }

    async processTicket(ticket) {
        try {
            const processedTicket = { ...ticket };
            const rawMeta = ticket.meta || ticket.Meta || {};
            
            // Process meta data
            processedTicket.meta = {
                ...rawMeta,
                Tags: Array.isArray(rawMeta.Tags) ? rawMeta.Tags :
                      Array.isArray(rawMeta.tags) ? rawMeta.tags : []
            };

            // Fetch project info if projectId exists
            if (ticket.projectId) {
                try {
                    const projectResponse = await projectService.getProjectById(ticket.projectId);
                    if (projectResponse && projectResponse.name) {
                        processedTicket.projectName = projectResponse.name;
                    }
                } catch (error) {
                    // Project info fetch failed, continue without it
                }
            }

            // Fetch assignee info if assignee exists
            if (ticket.assignee) {
                try {
                    const userInfo = await userService.getUserById(ticket.assignee);
                    if (userInfo) {
                        processedTicket.assigneeName = userInfo.username || userInfo.fullName;
                    }
                } catch (error) {
                    // User info fetch failed, continue without it
                }
            }

            return processedTicket;
        } catch (error) {
            throw error;
        }
    }
}

export const ticketService = new TicketService(); 