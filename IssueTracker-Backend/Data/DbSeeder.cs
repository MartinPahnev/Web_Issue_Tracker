using MongoDB.Driver;
using IssueTracker.Entities;
using IssueTracker.Models;
using BC = BCrypt.Net.BCrypt;

namespace IssueTracker.Data
{
    public class DatabaseSeeder
    {
        private readonly DbContext _dbContext;

        public DatabaseSeeder(DbContext dbContext)
        {
            _dbContext = dbContext;
        }

        public async Task SeedAsync()
        {
            // Only seed if the Users collection is empty
            if (!await _dbContext.Users.Find(_ => true).AnyAsync())
            {
                // Create admin user
                var salt = BC.GenerateSalt();
                var adminUser = new User
                {
                    Username = "admin",
                    Email = "admin@example.com",
                    FullName = "System Administrator",
                    Role = "admin",
                    PasswordHash = BC.HashPassword("admin123", salt),
                    PasswordSalt = salt,
                    IsActive = true,
                    CreatedAt = DateTime.UtcNow,
                    UpdatedAt = DateTime.UtcNow
                };

                await _dbContext.Users.InsertOneAsync(adminUser);
            }

            // Only seed if the Workflows collection is empty
            if (!await _dbContext.Workflows.Find(_ => true).AnyAsync())
            {
                // Create default workflow
                var defaultWorkflow = new Workflow
                {
                    Name = "Default Workflow",
                    AllowedTransitions = new Dictionary<string, List<string>>
                    {
                        { "Open", new List<string> { "In Progress", "Closed" } },
                        { "In Progress", new List<string> { "Blocked", "Closed" } },
                        { "Blocked", new List<string> { "In Progress" } },
                        { "Closed", new List<string>() }
                    },
                    CreatedAt = DateTime.UtcNow
                };

                await _dbContext.Workflows.InsertOneAsync(defaultWorkflow);
            }
        }
    }
}
