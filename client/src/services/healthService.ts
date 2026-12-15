import type { ApiResponse, HealthStatus } from "../types/api";
import { apiClient } from "./apiClient";

export async function fetchApiHealth(): Promise<HealthStatus> {
  const response = await apiClient.get<ApiResponse<HealthStatus>>("/health");
  if (!response.data.success || !response.data.data) {
    throw new Error(response.data.error?.message ?? "Unexpected health response");
  }
  return response.data.data;
}
