using System.Collections.Concurrent;
using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Mvc;
using PaperScissors.Dtos;
var builder = WebApplication.CreateBuilder(args);

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

var app = builder.Build();

app.UseDefaultFiles();
app.UseStaticFiles();
byte[] hmacKey = RandomNumberGenerator.GetBytes(32);
var rounds = new ConcurrentDictionary<string, PendingRound>();

static string CreateNonce() =>
    Convert.ToHexString(RandomNumberGenerator.GetBytes(16)).ToLowerInvariant();

static string ComputeCommit(byte[] key, string cpuMove, string nonce)
{
    var payload = Encoding.UTF8.GetBytes($"{cpuMove}:{nonce}");
    var hash = HMACSHA256.HashData(key, payload);
    return Convert.ToHexString(hash).ToLowerInvariant();
}
var ValidateMoves = (string[] moves) =>
{
    if (moves.Length < 3 || moves.Length % 2 == 0)
    {
        throw new Exception("Invalid moves");
    }
};
app.MapPost("/api/play", ([FromBody] PlayDto dto) =>
{
    try
    {
        ValidateMoves.Invoke(dto.moves);
        if (string.IsNullOrWhiteSpace(dto.roundId) || !rounds.TryRemove(dto.roundId, out var round))
            return Results.BadRequest("Invalid or expired roundId");
        int playerIndex = Array.IndexOf(dto.moves, dto.move);
        int cpuIndex = Array.IndexOf(dto.moves, round.CpuMove);
        if (playerIndex < 0 || cpuIndex < 0)
            return Results.BadRequest("Move not found in moves list");

        string outcome;

        if (playerIndex > cpuIndex && playerIndex != dto.moves.Length - 1 ||

            playerIndex < cpuIndex && cpuIndex == dto.moves.Length - 1) outcome = "lose";

        else outcome = "win";

        return Results.Ok(new PlayResultDto()
        {
            cpuMove = round.CpuMove,
            nonce = round.Nonce,
            commit = round.Commit,
            outcome = outcome
        });
    }
    catch (Exception e)
    {
        return Results.BadRequest(e.Message);
    }

});
app.MapPost("/api/commit", ([FromBody] CommitDto dto) =>
{
    ValidateMoves.Invoke(dto.moves);
    var cpuMove = dto.moves[RandomNumberGenerator.GetInt32(dto.moves.Length)];
    var nonce = CreateNonce();
    var commit = ComputeCommit(hmacKey, cpuMove, nonce);
    var roundId = Guid.NewGuid().ToString("N");
    rounds[roundId] = new PendingRound(cpuMove, nonce, commit);
    return Results.Ok(new { roundId, commit });
});
app.MapPost("/api/verify", ([FromBody] PlayResultDto dto) => 
{
    if (string.IsNullOrWhiteSpace(dto.cpuMove) ||
        string.IsNullOrWhiteSpace(dto.nonce) ||
        string.IsNullOrWhiteSpace(dto.commit))
    {
        return Results.Ok(new { valid = false });
    }
    var expected = ComputeCommit(hmacKey, dto.cpuMove, dto.nonce);
    var a = Encoding.UTF8.GetBytes(expected);
    var b = Encoding.UTF8.GetBytes(dto.commit.Trim().ToLowerInvariant());

    bool valid = a.Length == b.Length && CryptographicOperations.FixedTimeEquals(a, b);
    return Results.Ok(new { valid });
});
app.MapPost("/api/settings/validate", ([FromBody] string body) => 
{
    Console.WriteLine(body);
});
app.MapPost("/api/ask", ([FromBody] string body) => 
{
    Console.WriteLine(body);
});

app.Run();

record PendingRound(string CpuMove, string Nonce, string Commit);