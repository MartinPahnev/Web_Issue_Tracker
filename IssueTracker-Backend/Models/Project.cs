using MongoDB.Bson.Serialization.Attributes;
using MongoDB.Bson;
using System.ComponentModel.DataAnnotations;

public class Project
{
    [BsonId]
    [BsonRepresentation(BsonType.ObjectId)]
    public string Id { get; set; } = null!;

    [Required(ErrorMessage = "Project name is required")]
    [StringLength(100, MinimumLength = 3, ErrorMessage = "Project name must be between 3 and 100 characters")]
    public string Name { get; set; }

    [Required(ErrorMessage = "Description is required")]
    [StringLength(2000, ErrorMessage = "Description cannot exceed 2000 characters")]
    public string Description { get; set; }

    [Required(ErrorMessage = "Created By is required")]
    [BsonRepresentation(BsonType.ObjectId)]
    public string CreatedBy { get; set; } 

    [BsonDateTimeOptions(Kind = DateTimeKind.Utc)]
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    [Required(ErrorMessage = "Project must have at least one member")]
    public List<string> Members { get; set; } = new List<string>(); 

    [Required(ErrorMessage = "Start date is required")]
    [BsonDateTimeOptions(Kind = DateTimeKind.Utc)]
    public DateTime StartDate { get; set; }

    [BsonDateTimeOptions(Kind = DateTimeKind.Utc)]
    public DateTime? EndDate { get; set; }

    [BsonIgnore]
    public string Status
    {
        get
        {
            var now = DateTime.UtcNow;
            if (now < StartDate)
                return "Planned";
            if (!EndDate.HasValue)
                return "In Progress";
            if (now > EndDate.Value)
                return "Completed";
            return "In Progress";
        }
    }
}
