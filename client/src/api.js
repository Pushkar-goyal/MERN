import axios from "axios";
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "/api/v1",
  withCredentials: true,
  timeout: 10000,
});
export async function get(path, params, signal) {
  const response = await api.get(path, { params, signal });
  return response.data.data;
}
export async function mutate(method, path, data) {
  const response = await api.request({ method, url: path, data });
  window.dispatchEvent(new Event("campuschange"));
  return response.data.data;
}
export function message(error) {
  return (
    error?.response?.data?.error?.message ||
    (error?.response
      ? "The server could not complete the request."
      : "Could not reach CampusConnect. Check your connection and retry.")
  );
}
