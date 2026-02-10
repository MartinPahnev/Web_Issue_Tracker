using MongoDB.Driver;
using Microsoft.Extensions.Configuration;
using IssueTracker.Entities;
using IssueTracker.Models;
using System.Net.Sockets;
using Microsoft.Extensions.Options;
using MongoDB.Bson.Serialization;
using MongoDB.Bson.Serialization.Conventions;

namespace IssueTracker.Data
{
    public class MongoDbSettings
    {
        public string ConnectionString { get; set; } = null!;
        public string DatabaseName { get; set; } = null!;
    }

    public class DbContext
    {
        internal readonly IMongoDatabase _database;
        private readonly MongoClient _client;
        private bool _isConnected;

        public DbContext(IConfiguration config)
        {
            try
            {
                // Configure MongoDB serialization
                var conventionPack = new ConventionPack
                {
                    new IgnoreIfNullConvention(true)
                };
                ConventionRegistry.Register("CustomConventions", conventionPack, t => true);

                // Configure class maps if they haven't been configured
                if (!BsonClassMap.IsClassMapRegistered(typeof(Ticket)))
                {
                    BsonClassMap.RegisterClassMap<Ticket>(cm =>
                    {
                        cm.AutoMap();
                        cm.SetIgnoreExtraElements(true);
                        cm.MapMember(c => c.Meta).SetIgnoreIfNull(false);
                    });
                }

                if (!BsonClassMap.IsClassMapRegistered(typeof(TicketMeta)))
                {
                    BsonClassMap.RegisterClassMap<TicketMeta>(cm =>
                    {
                        cm.AutoMap();
                        cm.SetIgnoreExtraElements(true);
                        cm.MapMember(c => c.Tags).SetIgnoreIfNull(false);
                        cm.MapMember(c => c.Attachments).SetIgnoreIfNull(false);
                    });
                }

                if (!BsonClassMap.IsClassMapRegistered(typeof(Project)))
                {
                    BsonClassMap.RegisterClassMap<Project>(cm =>
                    {
                        cm.AutoMap();
                        cm.SetIgnoreExtraElements(true);
                        cm.MapMember(c => c.Name).SetIsRequired(true);
                    });
                }

                var connectionString = config.GetSection("MongoDB:ConnectionString").Value;
                var databaseName = config.GetSection("MongoDB:DatabaseName").Value;

                if (string.IsNullOrEmpty(connectionString))
                    throw new InvalidOperationException("MongoDB connection string is not configured in appsettings.json");

                if (string.IsNullOrEmpty(databaseName))
                    throw new InvalidOperationException("MongoDB database name is not configured in appsettings.json");

                var settings = MongoClientSettings.FromUrl(new MongoUrl(connectionString));
                settings.ServerApi = new ServerApi(ServerApiVersion.V1);
                settings.ConnectTimeout = TimeSpan.FromSeconds(30);
                settings.ServerSelectionTimeout = TimeSpan.FromSeconds(30);

                _client = new MongoClient(settings);
                _database = _client.GetDatabase(databaseName);
                
                // Test connection
                try
                {
                    var result = _database.RunCommand<MongoDB.Bson.BsonDocument>(new MongoDB.Bson.BsonDocument("ping", 1));
                    _isConnected = result != null;

                    if (!_isConnected)
                    {
                        throw new MongoException("Failed to establish MongoDB connection: Ping command returned null");
                    }

                    // Configure indexes
                    ConfigureIndexes();
                }
                catch (TimeoutException tex)
                {
                    throw new MongoException($"MongoDB connection timeout: {tex.Message}", tex);
                }
                catch (MongoException mex)
                {
                    throw new MongoException($"MongoDB connection test failed: {mex.Message}", mex);
                }
            }
            catch (MongoConfigurationException cex)
            {
                _isConnected = false;
                throw new InvalidOperationException($"Invalid MongoDB configuration: {cex.Message}", cex);
            }
            catch (MongoException mex)
            {
                _isConnected = false;
                throw new MongoException($"MongoDB Connection Error: {mex.Message}", mex);
            }
            catch (Exception ex)
            {
                _isConnected = false;
                throw new Exception($"Failed to initialize MongoDB connection: {ex.Message}", ex);
            }
        }

        private void ConfigureIndexes()
        {
            try
            {
                // Configure Projects collection indexes
                var projectsCollection = _database.GetCollection<Project>("Projects");
                
                // Drop existing indexes to ensure clean state
                projectsCollection.Indexes.DropAll();
                
                // Create unique index on name field
                var indexKeysDefinition = Builders<Project>.IndexKeys.Ascending(p => p.Name);
                var indexOptions = new CreateIndexOptions
                {
                    Unique = true,
                    Sparse = true // This ensures the unique constraint only applies to documents where the field exists
                };
                var indexModel = new CreateIndexModel<Project>(indexKeysDefinition, indexOptions);
                projectsCollection.Indexes.CreateOne(indexModel);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error configuring indexes: {ex.Message}");
                throw;
            }
        }

        public bool IsConnected => _isConnected;

        private IMongoCollection<T> GetCollection<T>(string name)
        {
            if (!_isConnected)
            {
                throw new InvalidOperationException("MongoDB connection is not established. Please check your database configuration and connectivity.");
            }
            return _database.GetCollection<T>(name);
        }

        public IMongoCollection<User> Users => GetCollection<User>("Users");
        public IMongoCollection<Project> Projects => GetCollection<Project>("Projects");
        public IMongoCollection<Ticket> Tickets => GetCollection<Ticket>("Tickets");
        public IMongoCollection<Workflow> Workflows => GetCollection<Workflow>("Workflows");
    }
}
