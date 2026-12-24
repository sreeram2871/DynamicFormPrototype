using DynamicForm.Api.Data;
using DynamicForm.Api.Middleware;
using DynamicForm.Api.Services;
using DynamicForm.Api.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

const string DevCorsPolicy = "ReactDevOrigin";

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();
builder.Services.AddScoped<LocalFileStorageService>();
builder.Services.AddScoped<MultipartRecordReader>();
builder.Services.AddScoped<ProjectConfigurationService>();
builder.Services.AddScoped<IProjectSaveStrategy, PngProjectSaveStrategy>();
builder.Services.AddScoped<IProjectSaveStrategy, CustomerBProjectSaveStrategy>();
builder.Services.AddScoped<ProjectSaveStrategyRegistry>();
builder.Services.AddScoped<UnifiedSaveOrchestrator>();
builder.Services.AddScoped<DynamicForm.Api.Filters.FileUploadRequestLimitFilter>();
builder.Services.AddScoped<IFileStreamService, FileStreamService>();
builder.Services.AddOptions<FileStreamingOptions>()
    .BindConfiguration("FileStreaming")
    .Validate(o => o.IsValid(), "Invalid file streaming limits.")
    .ValidateOnStart();
builder.Services.AddProblemDetails();
builder.Services.Configure<ApiBehaviorOptions>(options =>
{
    options.InvalidModelStateResponseFactory = context =>
    {
        var problem = new ValidationProblemDetails(context.ModelState)
        {
            Type = "https://example.invalid/problems/validation",
            Title = "Request validation failed",
            Status = StatusCodes.Status400BadRequest,
            Detail = "One or more request values are invalid.",
            Instance = context.HttpContext.Request.Path
        };
        problem.Extensions["code"] = "REQUEST_VALIDATION_FAILED";
        return new BadRequestObjectResult(problem);
    };
});

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlServer(builder.Configuration.GetConnectionString("DefaultConnection")));
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

builder.Services.AddCors(options =>
    options.AddPolicy(DevCorsPolicy, policy =>
        policy.WithOrigins("http://localhost:5173")
            .AllowAnyHeader()
            .AllowAnyMethod()));

var app = builder.Build();

// Route unhandled exceptions and otherwise-unmapped status codes through Problem Details.
app.UseExceptionHandler();
app.UseStatusCodePages();
app.UseMiddleware<CorrelationIdMiddleware>();

// Create/update the database on startup so `dotnet run` is all that is needed locally.
using (var scope = app.Services.CreateScope())
{
    await scope.ServiceProvider.GetRequiredService<AppDbContext>().Database.MigrateAsync();
}

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseCors(DevCorsPolicy);
app.UseMiddleware<TenantResolutionMiddleware>();
app.MapControllers();

app.Run();
