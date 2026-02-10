using MongoDB.Bson.Serialization.Attributes;
using MongoDB.Bson;
using IssueTracker.Entities;
using System.ComponentModel.DataAnnotations;

namespace IssueTracker.Models
{
    public class TicketComment
    {
        [BsonId]
        [BsonRepresentation(BsonType.ObjectId)]
        [BsonElement("Id")]
        public string Id { get; set; } = null!;

        [Required]
        [BsonRepresentation(BsonType.ObjectId)]
        [BsonElement("Author")]
        public string Author { get; set; } = null!;

        [Required]
        [BsonElement("Text")]
        [StringLength(2000, ErrorMessage = "Comment text cannot exceed 2000 characters")]
        public string Text { get; set; } = null!;

        [BsonElement("CreatedAt")]
        [BsonDateTimeOptions(Kind = DateTimeKind.Utc)]
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        [BsonElement("Type")]
        [RegularExpression("^(user|system)$", ErrorMessage = "Type must be either 'user' or 'system'")]
        public string Type { get; set; } = "user";
    }
}
