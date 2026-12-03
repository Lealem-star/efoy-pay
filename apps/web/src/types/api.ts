export interface ApiErrorPayload {
  code: string;
  message: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: ApiErrorPayload;
}

export interface HealthStatus {
  status: "ok";
  service: string;
  version: string;
  environment: string;
  timestamp: string;
  database: {
    provider: string;
    configured: boolean;
  };
}
