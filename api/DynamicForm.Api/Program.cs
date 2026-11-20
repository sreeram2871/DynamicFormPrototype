using DynamicForm.Api.Data;
using DynamicForm.Api.Middleware;
using Microsoft.EntityFrameworkCore;

const string DevCorsPolicy = "ReactDevOrigin";

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();
builder.Services.AddProblemDetails();
builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlServer(builder.Configuration.GetConnectionString("DefaultConnection")));
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();
builder.Services.AddCors(options =>
    options.AddPolicy(DevCorsPolicy, policy =>
        policy.WithOrigins("http://localhost:5173").AllowAnyHeader().AllowAnyMethod()));

var app = builder.Build();

// Route unhandled exceptions and otherwise-unmapped status codes through Problem Details.
app.UseExceptionHandler();
app.UseStatusCodePages();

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
