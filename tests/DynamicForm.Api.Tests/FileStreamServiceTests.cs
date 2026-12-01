using System.Security.Cryptography;
using System.Text;
using DynamicForm.Api.Models;
using DynamicForm.Api.Services;
using Xunit;

namespace DynamicForm.Api.Tests;

public sealed class FileStreamServiceTests
{
    private readonly FileStreamService service = new();

    [Fact]
    public async Task KnownHashAndByteCount()
    {
        using var stream = new MemoryStream("abc"u8.ToArray());
        var result = await service.ValidateAsync(stream, CancellationToken.None);
        Assert.Equal(3L, result.FileSizeBytes);
        Assert.Equal("BA7816BF8F01CFEA414140DE5DAE2223B00361A396177A9CB410FF61F20015AD", result.Sha256);
        Assert.True(stream.CanRead);
    }

    [Fact]
    public async Task PreservesUnicodeAndLineEndings()
    {
        byte[] bytes = Encoding.UTF8.GetBytes("name,city\r\nSita,東京\n");
        using var stream = new MemoryStream(bytes);
        var result = await service.ValidateAsync(stream, CancellationToken.None);
        Assert.Equal((long)bytes.Length, result.FileSizeBytes);
        Assert.Equal(Convert.ToHexString(SHA256.HashData(bytes)), result.Sha256);
    }

    [Fact]
    public async Task ReadsFromCurrentPositionWithoutRewinding()
    {
        using var stream = new MemoryStream(new byte[] { 1, 2, 3, 4 });
        stream.Position = 2;
        var result = await service.ValidateAsync(stream, CancellationToken.None);
        Assert.Equal(2L, result.FileSizeBytes);
        Assert.Equal(Convert.ToHexString(SHA256.HashData(new byte[] { 3, 4 })), result.Sha256);
        Assert.Equal(4L, stream.Position);
    }

    [Theory]
    [InlineData(1)]
    [InlineData(65536)]
    [InlineData(65537)]
    [InlineData(200003)]
    public async Task NonSeekableShortReadsPreserveAllBytes(int length)
    {
        byte[] expected = Enumerable.Range(0, length).Select(i => (byte)(i % 251)).ToArray();
        using var stream = new GeneratedStream(length, maxRead: 997);
        var result = await service.ValidateAsync(stream, CancellationToken.None);
        Assert.Equal((long)length, result.FileSizeBytes);
        Assert.Equal(Convert.ToHexString(SHA256.HashData(expected)), result.Sha256);
        Assert.InRange(stream.LargestRequest, 1, 65536);
        Assert.False(stream.Disposed);
    }

    [Fact]
    public async Task EmptyStreamRejectedWithoutDisposal()
    {
        using var stream = new GeneratedStream(0);
        var error = await Assert.ThrowsAsync<FileStreamValidationException>(
            () => service.ValidateAsync(stream, CancellationToken.None));
        Assert.Equal(400, error.StatusCode);
        Assert.Equal("EMPTY_FILE", error.Code);
        Assert.False(stream.Disposed);
    }

    [Fact]
    public async Task ExactLimitAccepted()
    {
        using var stream = new GeneratedStream(FileUploadLimits.MaxFileBytes);
        var result = await service.ValidateAsync(stream, CancellationToken.None);
        Assert.Equal(FileUploadLimits.MaxFileBytes, result.FileSizeBytes);
        Assert.Equal(64, result.Sha256.Length);
        Assert.False(stream.Disposed);
    }

    [Fact]
    public async Task OversizedStreamStopsAtFirstExtraByte()
    {
        using var stream = new GeneratedStream(FileUploadLimits.MaxFileBytes + 100000);
        var error = await Assert.ThrowsAsync<FileStreamValidationException>(
            () => service.ValidateAsync(stream, CancellationToken.None));
        Assert.Equal(413, error.StatusCode);
        Assert.Equal("FILE_TOO_LARGE", error.Code);
        Assert.Equal(FileUploadLimits.MaxFileBytes + 1, stream.BytesRead);
        Assert.False(stream.Disposed);
    }

    [Fact]
    public async Task PreCancelledRequestDoesNotRead()
    {
        using var stream = new GeneratedStream(10);
        await Assert.ThrowsAnyAsync<OperationCanceledException>(
            () => service.ValidateAsync(stream, new CancellationToken(true)));
        Assert.Equal(0L, stream.BytesRead);
        Assert.False(stream.Disposed);
    }

    [Fact]
    public async Task CancellationDuringReadIsNotReportedAsSuccess()
    {
        using var cts = new CancellationTokenSource();
        using var stream = new GeneratedStream(100, afterRead: cts.Cancel);
        await Assert.ThrowsAnyAsync<OperationCanceledException>(
            () => service.ValidateAsync(stream, cts.Token));
        Assert.True(stream.BytesRead > 0);
        Assert.False(stream.Disposed);
    }

    [Fact]
    public async Task ReadFailurePropagatesWithoutDisposal()
    {
        using var stream = new GeneratedStream(1000, maxRead: 100, failAfter: 100);
        await Assert.ThrowsAsync<IOException>(
            () => service.ValidateAsync(stream, CancellationToken.None));
        Assert.False(stream.Disposed);
    }

    [Fact]
    public async Task NullStreamRejected()
    {
        await Assert.ThrowsAsync<ArgumentNullException>(
            () => service.ValidateAsync(null!, CancellationToken.None));
    }

    [Fact]
    public async Task UnreadableStreamRejected()
    {
        var stream = new MemoryStream();
        stream.Dispose();
        await Assert.ThrowsAsync<ArgumentException>(
            () => service.ValidateAsync(stream, CancellationToken.None));
    }

    [Fact]
    public async Task ConcurrentCallsHaveIndependentResults()
    {
        using var first = new GeneratedStream(100001, maxRead: 501);
        using var second = new GeneratedStream(200002, maxRead: 701);
        var results = await Task.WhenAll(
            service.ValidateAsync(first, CancellationToken.None),
            service.ValidateAsync(second, CancellationToken.None));
        Assert.Equal(100001L, results[0].FileSizeBytes);
        Assert.Equal(200002L, results[1].FileSizeBytes);
        Assert.Equal(Convert.ToHexString(SHA256.HashData(
            Enumerable.Range(0, 100001).Select(i => (byte)(i % 251)).ToArray())), results[0].Sha256);
        Assert.Equal(Convert.ToHexString(SHA256.HashData(
            Enumerable.Range(0, 200002).Select(i => (byte)(i % 251)).ToArray())), results[1].Sha256);
    }

    // Generates bytes on demand without allocating an entire large test file.
    private sealed class GeneratedStream(long length, int maxRead = 65536,
        long failAfter = long.MaxValue, Action? afterRead = null) : Stream
    {
        public long BytesRead { get; private set; }
        public int LargestRequest { get; private set; }
        public bool Disposed { get; private set; }
        public override bool CanRead => !Disposed;
        public override bool CanSeek => false;
        public override bool CanWrite => false;
        public override long Length => throw new NotSupportedException();
        public override long Position { get => throw new NotSupportedException(); set => throw new NotSupportedException(); }

        public override ValueTask<int> ReadAsync(Memory<byte> buffer, CancellationToken cancellationToken = default)
        {
            cancellationToken.ThrowIfCancellationRequested();
            if (BytesRead >= failAfter)
                throw new IOException("Synthetic read failure.");
            LargestRequest = Math.Max(LargestRequest, buffer.Length);
            int count = (int)Math.Min(Math.Min(buffer.Length, maxRead), length - BytesRead);
            for (int i = 0; i < count; i++)
                buffer.Span[i] = (byte)((BytesRead + i) % 251);
            BytesRead += count;
            afterRead?.Invoke();
            return ValueTask.FromResult(count);
        }

        protected override void Dispose(bool disposing) { Disposed = true; base.Dispose(disposing); }
        public override int Read(byte[] buffer, int offset, int count) => throw new NotSupportedException();
        public override void Flush() => throw new NotSupportedException();
        public override long Seek(long offset, SeekOrigin origin) => throw new NotSupportedException();
        public override void SetLength(long value) => throw new NotSupportedException();
        public override void Write(byte[] buffer, int offset, int count) => throw new NotSupportedException();
    }
}
