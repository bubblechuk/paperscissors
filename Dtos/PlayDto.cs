namespace PaperScissors.Dtos;

public class PlayDto
{
    public string move { get; set; }
    public string[] moves { get; set; }
    public string? roundId { get; set; }
}