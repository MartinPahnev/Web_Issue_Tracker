using IssueTracker.Data;
using IssueTracker.Entities;
using MongoDB.Driver;
using System.Security.Cryptography;
using System.Text;
using Microsoft.IdentityModel.Tokens;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Microsoft.Extensions.Logging;

namespace IssueTracker.Services
{
    public class UserService : IUserService
    {
        private readonly IMongoCollection<User> _users;
        private readonly string _jwtSecret;
        private readonly ILogger<UserService> _logger;

        public UserService(DbContext dbContext, IConfiguration configuration, ILogger<UserService> logger)
        {
            _users = dbContext.Users;
            _jwtSecret = configuration["Jwt:Secret"] ?? throw new ArgumentNullException("JWT Secret is not configured");
            _logger = logger;
        }

        public async Task<List<User>> GetAllAsync()
        {
            _logger.LogInformation("Getting all users");
            return await _users.Find(_ => true).ToListAsync();
        }

        public async Task<User?> GetByIdAsync(string id)
        {
            _logger.LogInformation("Getting user by ID: {UserId}", id);
            return await _users.Find(u => u.Id == id).FirstOrDefaultAsync();
        }

        public async Task<User?> GetByUsernameAsync(string username)
        {
            _logger.LogInformation("Getting user by username: {Username}", username);
            var filter = Builders<User>.Filter.Regex(u => u.Username, new MongoDB.Bson.BsonRegularExpression($"^{username}$", "i"));
            return await _users.Find(filter).FirstOrDefaultAsync();
        }

        public async Task<AuthResponse> RegisterAsync(RegisterRequest request)
        {
            _logger.LogInformation("Attempting to register new user with username: {Username}", request.Username);

            // Check if username is taken
            if (await _users.Find(u => u.Username == request.Username).AnyAsync())
            {
                _logger.LogWarning("Registration failed: Username {Username} is already taken", request.Username);
                throw new InvalidOperationException("Username is already taken");
            }

            // Check if email is taken
            if (await _users.Find(u => u.Email == request.Email).AnyAsync())
            {
                _logger.LogWarning("Registration failed: Email {Email} is already registered", request.Email);
                throw new InvalidOperationException("Email is already registered");
            }

            // Create password hash and salt
            CreatePasswordHash(request.Password, out byte[] passwordHash, out byte[] passwordSalt);

            var user = new User
            {
                Username = request.Username,
                Email = request.Email,
                FullName = request.FullName,
                Role = request.Role,
                PasswordHash = Convert.ToBase64String(passwordHash),
                PasswordSalt = Convert.ToBase64String(passwordSalt),
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            };

            try
            {
                await _users.InsertOneAsync(user);
                _logger.LogInformation("Successfully registered user: {Username} with ID: {UserId}", user.Username, user.Id);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to insert new user into database: {Username}", user.Username);
                throw new Exception("Failed to create user account", ex);
            }

            return new AuthResponse
            {
                Id = user.Id,
                Username = user.Username,
                Email = user.Email,
                FullName = user.FullName,
                Role = user.Role,
                Token = GenerateJwtToken(user)
            };
        }

        public async Task<AuthResponse> LoginAsync(LoginRequest request)
        {
            _logger.LogInformation("Attempting login for user: {Username}", request.Username);

            var user = await _users.Find(u => u.Username == request.Username).FirstOrDefaultAsync();
            if (user == null)
            {
                _logger.LogWarning("Login failed: User not found: {Username}", request.Username);
                throw new InvalidOperationException("Invalid username or password");
            }

            if (!VerifyPasswordHash(request.Password, 
                Convert.FromBase64String(user.PasswordHash), 
                Convert.FromBase64String(user.PasswordSalt)))
            {
                _logger.LogWarning("Login failed: Invalid password for user: {Username}", request.Username);
                throw new InvalidOperationException("Invalid username or password");
            }

            // Update last login
            user.LastLoginAt = DateTime.UtcNow;
            await _users.ReplaceOneAsync(u => u.Id == user.Id, user);
            _logger.LogInformation("User logged in successfully: {Username}", user.Username);

            return new AuthResponse
            {
                Id = user.Id,
                Username = user.Username,
                Email = user.Email,
                FullName = user.FullName,
                Role = user.Role,
                Token = GenerateJwtToken(user)
            };
        }

        public async Task<bool> UpdateAsync(string id, User updatedUser)
        {
            try
            {
                _logger.LogInformation("Starting user update for ID: {UserId}", id);
                
                var user = await GetByIdAsync(id);
                if (user == null)
                {
                    _logger.LogWarning("User not found for update: {UserId}", id);
                    return false;
                }

                _logger.LogInformation("Found existing user: {@User}", user);

                // Preserve password hash and salt
                updatedUser.PasswordHash = user.PasswordHash;
                updatedUser.PasswordSalt = user.PasswordSalt;
                updatedUser.UpdatedAt = DateTime.UtcNow;
                // Ensure the user's Id is never changed
                updatedUser.Id = id;

                _logger.LogInformation("Updated user data (preserving sensitive data and Id): {@User}", updatedUser);

                var result = await _users.ReplaceOneAsync(u => u.Id == id, updatedUser);
                var success = result.IsAcknowledged && result.ModifiedCount > 0;
                
                _logger.LogInformation("Update result: Success={Success}, ModifiedCount={ModifiedCount}", 
                    success, result.ModifiedCount);

                return success;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error updating user with ID: {UserId}", id);
                throw;
            }
        }

        public async Task<bool> DeleteAsync(string id)
        {
            var result = await _users.DeleteOneAsync(u => u.Id == id);
            return result.IsAcknowledged && result.DeletedCount > 0;
        }

        public async Task CreateAsync(User user)
        {
            await _users.InsertOneAsync(user);
        }

        private void CreatePasswordHash(string password, out byte[] passwordHash, out byte[] passwordSalt)
        {
            using var hmac = new HMACSHA512();
            passwordSalt = hmac.Key;
            passwordHash = hmac.ComputeHash(Encoding.UTF8.GetBytes(password));
        }

        private bool VerifyPasswordHash(string password, byte[] storedHash, byte[] storedSalt)
        {
            using var hmac = new HMACSHA512(storedSalt);
            var computedHash = hmac.ComputeHash(Encoding.UTF8.GetBytes(password));
            return computedHash.SequenceEqual(storedHash);
        }

        private string GenerateJwtToken(User user)
        {
            var tokenHandler = new JwtSecurityTokenHandler();
            var key = Encoding.ASCII.GetBytes(_jwtSecret);
            var tokenDescriptor = new SecurityTokenDescriptor
            {
                Subject = new ClaimsIdentity(new[]
                {
                    new Claim(ClaimTypes.NameIdentifier, user.Id),
                    new Claim(ClaimTypes.Name, user.Username),
                    new Claim(ClaimTypes.Email, user.Email),
                    new Claim(ClaimTypes.Role, user.Role)
                }),
                Expires = DateTime.UtcNow.AddDays(7),
                SigningCredentials = new SigningCredentials(
                    new SymmetricSecurityKey(key),
                    SecurityAlgorithms.HmacSha256Signature)
            };

            var token = tokenHandler.CreateToken(tokenDescriptor);
            return tokenHandler.WriteToken(token);
        }
    }
}
