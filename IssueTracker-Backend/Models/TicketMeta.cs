using MongoDB.Bson.Serialization.Attributes;

namespace IssueTracker.Models
{
    public class TicketMeta
    {
        [BsonElement("Tags")]
        public List<string> Tags { get; set; } = new List<string>();

        [BsonElement("Attachments")]
        public List<string> Attachments { get; set; } = new List<string>();
    }
}
