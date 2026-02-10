using IssueTracker.Data;
using IssueTracker.Models;
using IssueTracker.Entities;
using MongoDB.Driver;
using MongoDB.Bson;

namespace IssueTracker.Services
{
    public class ProjectService : IProjectService
    {
        private readonly IMongoCollection<Project> _projects;
        private readonly IMongoCollection<User> _users;
        private readonly IMongoCollection<Ticket> _tickets;

        public ProjectService(DbContext dbContext)
        {
            _projects = dbContext.Projects;
            _users = dbContext.Users;
            _tickets = dbContext.Tickets;
        }

        public async Task<List<Project>> GetAllAsync()
        {
            try
            {
                Console.WriteLine("Fetching all projects from database...");
                
                // Use a more explicit filter to ensure we get all documents
                var filter = Builders<Project>.Filter.Empty;
                var projects = await _projects.Find(filter).ToListAsync();
                
                Console.WriteLine($"Found {projects.Count} projects");
                foreach (var project in projects)
                {
                    Console.WriteLine($"Project: Id={project.Id}, Name={project.Name}");
                }
                
                return projects;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error fetching projects: {ex.Message}");
                Console.WriteLine($"Stack trace: {ex.StackTrace}");
                throw;
            }
        }

        public async Task<Project> GetByIdAsync(string id)
        {
            if (!ObjectId.TryParse(id, out _))
                return null;

            return await _projects.Find(p => p.Id == id).FirstOrDefaultAsync();
        }

        public async Task CreateAsync(Project project)
        {
            try
            {
                // Ensure Id is not set (let MongoDB generate it)
                project.Id = null;

                // Validate required fields
                if (string.IsNullOrEmpty(project.Name))
                {
                    throw new InvalidOperationException("Project name is required");
                }

                // Validate dates
                if (project.EndDate.HasValue && project.StartDate >= project.EndDate.Value)
                {
                    throw new InvalidOperationException("End date must be after start date");
                }

                // Validate creator exists
                var creator = await _users.Find(u => u.Id == project.CreatedBy).FirstOrDefaultAsync();
                if (creator == null)
                    throw new InvalidOperationException($"User with ID {project.CreatedBy} does not exist");

                // Validate all members exist
                foreach (var memberId in project.Members)
                {
                    var member = await _users.Find(u => u.Id == memberId).FirstOrDefaultAsync();
                    if (member == null)
                        throw new InvalidOperationException($"User with ID {memberId} does not exist");
                }

                // Ensure creator is a member
                if (!project.Members.Contains(project.CreatedBy))
                {
                    project.Members.Add(project.CreatedBy);
                }

                // Set CreatedAt to current UTC time
                project.CreatedAt = DateTime.UtcNow;

                // Ensure all dates are in UTC
                project.StartDate = DateTime.SpecifyKind(project.StartDate, DateTimeKind.Utc);
                if (project.EndDate.HasValue)
                {
                    project.EndDate = DateTime.SpecifyKind(project.EndDate.Value, DateTimeKind.Utc);
                }

                // Check if a project with the same name already exists
                var existingProject = await _projects.Find(p => p.Name == project.Name).FirstOrDefaultAsync();
                if (existingProject != null)
                {
                    throw new InvalidOperationException($"A project with the name '{project.Name}' already exists");
                }

                // Log the project data before insertion
                Console.WriteLine($"Inserting project with data: {System.Text.Json.JsonSerializer.Serialize(project)}");

                await _projects.InsertOneAsync(project);
            }
            catch (Exception ex)
            {
                // Log the error details
                Console.WriteLine($"Error creating project: {ex.Message}");
                Console.WriteLine($"Project data: {System.Text.Json.JsonSerializer.Serialize(project)}");
                throw; // Re-throw to be handled by the controller
            }
        }

        public async Task<bool> UpdateAsync(string id, Project project)
        {
            if (!ObjectId.TryParse(id, out _))
                return false;

            // Validate dates
            if (project.EndDate.HasValue && project.StartDate >= project.EndDate.Value)
            {
                throw new InvalidOperationException("End date must be after start date");
            }

            // Validate all members exist
            foreach (var memberId in project.Members)
            {
                if (!await _users.Find(u => u.Id == memberId).AnyAsync())
                    throw new InvalidOperationException($"User with ID {memberId} does not exist");
            }

            // Ensure at least one member
            if (!project.Members.Any())
                throw new InvalidOperationException("Project must have at least one member");

            // Ensure creator is still a member
            if (!project.Members.Contains(project.CreatedBy))
            {
                project.Members.Add(project.CreatedBy);
            }

            var result = await _projects.ReplaceOneAsync(p => p.Id == id, project);
            return result.IsAcknowledged && result.ModifiedCount > 0;
        }

        public async Task<bool> DeleteAsync(string id)
        {
            if (!ObjectId.TryParse(id, out _))
                return false;

            // First delete all tickets associated with this project
            await _tickets.DeleteManyAsync(t => t.ProjectId == id);

            // Then delete the project
            var result = await _projects.DeleteOneAsync(p => p.Id == id);
            return result.IsAcknowledged && result.DeletedCount > 0;
        }

        public async Task<List<Project>> GetByMemberIdAsync(string userId)
        {
            if (!ObjectId.TryParse(userId, out _))
                return new List<Project>();

            return await _projects.Find(p => p.Members.Contains(userId)).ToListAsync();
        }

        public async Task<bool> IsMemberAsync(string projectId, string userId)
        {
            if (!ObjectId.TryParse(projectId, out _) || !ObjectId.TryParse(userId, out _))
                return false;

            var project = await GetByIdAsync(projectId);
            return project?.Members.Contains(userId) ?? false;
        }

        public async Task<List<Project>> GetByDateRangeAsync(DateTime startDate, DateTime endDate)
        {
            var builder = Builders<Project>.Filter;
            var filter = builder.And(
                builder.Lte(p => p.StartDate, endDate),
                builder.Or(
                    builder.Exists(p => p.EndDate, false),
                    builder.Gte(p => p.EndDate, startDate)
                )
            );

            return await _projects.Find(filter).ToListAsync();
        }
    }
}
