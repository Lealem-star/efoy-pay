import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";

describe("Efoy Pay API initialization", () => {
  const app = createApp();

  it("GET /api/v1/health returns service status without leaking secrets", async () => {
    const response = await request(app).get("/api/v1/health");

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data).toMatchObject({
      status: "ok",
      service: "efoy-pay-api",
      version: "0.1.0",
      database: {
        provider: "mysql-tidb-cloud",
      },
    });
    expect(typeof response.body.data.timestamp).toBe("string");
    expect(typeof response.body.data.database.configured).toBe("boolean");
    expect(JSON.stringify(response.body)).not.toContain("mysql://");
  });

  it("returns 404 JSON for unknown routes", async () => {
    const response = await request(app).get("/api/v1/does-not-exist");

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      success: false,
      error: {
        code: "NOT_FOUND",
        message: "Route not found: GET /api/v1/does-not-exist",
      },
    });
  });
});
