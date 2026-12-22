using System.Collections.Concurrent;
using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Mvc;
using PaperScissors.Dtos;
var builder = WebApplication.CreateBuilder(args);

builder.Services.AddEndpointsApiExplorer();
var app = builder.Build();

app.UseDefaultFiles();
app.UseStaticFiles();

var rounds = new ConcurrentDictionary<string, PendingRound>();

static string CreateNonce() =>
    Convert.ToHexString(RandomNumberGenerator.GetBytes(16)).ToLowerInvariant();

static string ComputeCommit(byte[] key, string cpuMove, string nonce)
{
    var payload = Encoding.UTF8.GetBytes($"{cpuMove}:{nonce}");
    var hash = HMACSHA256.HashData(key, payload);
    return Convert.ToHexString(hash).ToLowerInvariant();
}
var validateMoves = (string[] moves) =>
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
        validateMoves.Invoke(dto.moves);
        if (string.IsNullOrWhiteSpace(dto.roundId) || !rounds.TryRemove(dto.roundId, out var round))
            return Results.BadRequest("Invalid or expired roundId");
        int playerIndex = Array.IndexOf(dto.moves, dto.move);
        int cpuIndex = Array.IndexOf(dto.moves, round.CpuMove);
        if (playerIndex < 0 || cpuIndex < 0)
            return Results.BadRequest("Move not found in moves list");

        int n = dto.moves.Length;
        int half = (n - 1) / 2;
        int diff = (playerIndex - cpuIndex + n) % n;

        string outcome = diff == 0
            ? "draw"
            : diff <= half
                ? "win"
                : "lose";

        return Results.Ok(new PlayResultDto()
        {
            cpuMove = round.CpuMove,
            nonce = round.Nonce,
            commit = round.Commit,
            key = Convert.ToHexString(round.Key).ToLowerInvariant(),
            outcome = outcome
        });
    }
    catch (Exception e)
    {
        return Results.BadRequest(e.Message);
    }

});
app.MapPost("/api/commit", ([FromBody] MovesDto dto) =>
{
    try
    {
        validateMoves.Invoke(dto.moves);
        var cpuMove = dto.moves[RandomNumberGenerator.GetInt32(dto.moves.Length)];
        var nonce = CreateNonce();
        var key = RandomNumberGenerator.GetBytes(32);
        var commit = ComputeCommit(key, cpuMove, nonce);
        var roundId = Guid.NewGuid().ToString("N");
        rounds[roundId] = new PendingRound(cpuMove, nonce, commit, key);
        return Results.Ok(new { roundId, commit });
    }
    catch (Exception e)
    {
        return Results.BadRequest(e.Message);
    }
});
app.MapPost("/api/verify", ([FromBody] PlayResultDto dto) =>
{
    if (string.IsNullOrWhiteSpace(dto.cpuMove) ||
        string.IsNullOrWhiteSpace(dto.nonce) ||
        string.IsNullOrWhiteSpace(dto.commit) ||
        string.IsNullOrWhiteSpace(dto.key))
    {
        return Results.Ok(new { valid = false });
    }
    byte[] key;
    try
    {
        key = Convert.FromHexString(dto.key);
    }
    catch (FormatException)
    {
        return Results.Ok(new { valid = false });
    }
    var expected = ComputeCommit(key, dto.cpuMove, dto.nonce);
    var a = Encoding.UTF8.GetBytes(expected);
    var b = Encoding.UTF8.GetBytes(dto.commit.Trim().ToLowerInvariant());

    bool valid = a.Length == b.Length && CryptographicOperations.FixedTimeEquals(a, b);
    return Results.Ok(new { valid });
});
app.MapPost("/api/settings/validate", ([FromBody] MovesDto? dto) =>
{
    if (dto?.moves is null)
        return Results.BadRequest();

    var normalized = dto.moves
        .Select(m => m?.Trim())
        .Where(m => !string.IsNullOrWhiteSpace(m))
        .Cast<string>()
        .ToArray();

    if (normalized.Length < 3 || normalized.Length % 2 == 0)
        return Results.BadRequest();

    if (normalized.Distinct(StringComparer.OrdinalIgnoreCase).Count() != normalized.Length)
        return Results.BadRequest();

    return Results.Ok(new { moves = normalized });
});

app.Run();

record PendingRound(string CpuMove, string Nonce, string Commit, byte[] Key);