// This file contains all API calls to the API endpoints
// import axios to make API calls
import axios from "axios";

// Create HTTP client with the base URL, and specify that the data sent in the request body is JSON
export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_ROOT_API,
  timeout: 15000,
  headers: {
    "Content-Type": "application/json",
  },
});

// Bootstrap registers this after Pinia is installed to avoid circular imports.
let unauthorizedHandler = null

export function configureUnauthorizedHandler(handler) {
  unauthorizedHandler = handler
}

function readServerMessage(body, depth = 0) {
  if (depth > 3 || body == null) return null
  if (typeof body === 'string') {
    const message = body.trim()
    if (!message) return null
    try {
      return readServerMessage(JSON.parse(message), depth + 1)
    } catch {
      return message.startsWith('<') ? null : message.slice(0, 250)
    }
  }
  if (typeof body !== 'object') return null
  return (
    readServerMessage(body.error, depth + 1) ||
    readServerMessage(body.message, depth + 1) ||
    readServerMessage(body.errors?.[0]?.msg, depth + 1) ||
    readServerMessage(body.errors?.[0]?.message, depth + 1)
  )
}

apiClient.interceptors.response.use(
  (response) => response,
  async (failure) => {
    const status = failure.response?.status
    const message = failure.response
      ? readServerMessage(failure.response.data) ||
        (status === 401
          ? 'Your session has expired. Please log in again.'
          : 'Unable to complete the request. Please try again.')
      : 'Unable to reach the server'
    const error = new Error(message)
    error.status = status
    const requestAuthorization = failure.config?.headers?.get?.('Authorization') ??
      failure.config?.headers?.Authorization
    const currentAuthorization = apiClient.defaults.headers.common.Authorization
    // A delayed response from a previous login must not clear a newer session.
    if (status === 401 && requestAuthorization === currentAuthorization) {
      logoutUser()
      if (unauthorizedHandler) {
        try {
          await unauthorizedHandler()
        } catch {
          // An aborted navigation must not replace the original API failure.
        }
      }
    }
    return Promise.reject(error)
  }
)

// Login related API calls
// If user logs in successfully, this login sets a header to "apiClient" called "Authorization" with the value of "Bearer <token>" This security token is used to validate API calls
export function setAuthHeader(token) {
  apiClient.defaults.headers.common["Authorization"] = `Bearer ${token}`;
}

// When user logs out, this function removes the Authorization header from apiClient
function removeAuthHeader() {
  delete apiClient.defaults.headers.common["Authorization"];
}

// API call to log the user in
export async function loginUser(username, password) {
  const response = await apiClient.post("/users/login", {
    username,
    password,
  });
  const token = response.data.token;
  localStorage.setItem("authToken", token);
  setAuthHeader(token);
  return token;
}

// API call to log the user out
export function logoutUser() {
  localStorage.removeItem("authToken");
  removeAuthHeader();
}

// Org related API calls
// API call to get org name
export async function getOrgName() {
  const response = await apiClient.get(`/org`);
  return response.data;
}

// Events related API calls
// API call to get all events for org
export const getEvents = async () => {
  const response = await apiClient.get("/events/");
  return response.data;
};

// API call to GET single event by ID
export const getEventById = async (id) => {
  const response = await apiClient.get(`/events/id/${id}`);
  return response.data;
};

// API call to GET events based on search query
export const searchEvents = async (query) => {
  let params = {};
  if (query.searchBy === "name") {
    params.searchBy = query.searchBy;
    params.name = query.name || "";
  } else if (query.searchBy === "date") {
    params.searchBy = "date";
    params.eventDate = query.eventDate || "";
  }
  const response = await apiClient.get(`/events/search`, {
    params: params,
  });
  return response.data;
};

// API call to GET events for which a client is signed up
export const getClientEvents = async (id) => {
  const response = await apiClient.get(`/events/client/${id}`);
  return response.data;
};

// API call to GET events for which a client is not signed up
export const getNonClientEvents = async (id) => {
  const response = await apiClient.get(`/events/client/${id}/not-registered`);
  return response.data;
};

// API call to GET all attendees for an event
export const getEventAttendees = async (id) => {
  const response = await apiClient.get(`/events/attendees/${id}`);
  return response.data;
};

// API call to GET all events for a given service
export const getEventsByServiceId = async (id) => {
  const response = await apiClient.get(`/events/service/${id}`);
  return response.data;
};

// API call to POST new event
export const createEvent = async (eventData) => {
  const response = await apiClient.post("/events/", eventData);
  return response.data;
};

// API call to PUT update event
export const updateEvent = async (id, eventData) => {
  const response = await apiClient.put(`/events/update/${id}`, eventData);
  return response.data;
};

// API call to PUT add attendee to event
export const registerAttendee = async (eventId, clientId) => {
  const response = await apiClient.put(
    `/events/register`,
    {},
    {
      params: {
        event: eventId,
        client: clientId,
      },
    }
  );
  return response.data;
};

// API call to PUT remove attendee from event
export const deregisterAttendee = async (eventId, clientId) => {
  const response = await apiClient.put(
    `/events/deregister`,
    {},
    {
      params: {
        event: eventId,
        client: clientId,
      },
    }
  );
  return response.data;
};

// API call to DELETE event by ID
export const deleteEvent = async (id) => {
  const response = await apiClient.delete(`/events/${id}`);
  return response.data;
};

// API call to get events for last two month for dashboard
export const getAttendance = async () => {
  const response = await apiClient.get("/events/attendance");
  return response.data;
};

// Clients related API calls
// API call to GET all clients for org
export const getClients = async () => {
  const response = await apiClient.get("/clients");
  return response.data;
};

// API call to GET single client by ID
export const getClientById = async (id) => {
  const response = await apiClient.get(`/clients/id/${id}`);
  return response.data;
};

// API call to GET entries based on search query
export const searchClients = async (query) => {
  let params = {};
  if (query.searchBy === "name") {
    params.searchBy = query.searchBy;
    params.firstName = query.firstName || "";
    params.lastName = query.lastName || "";
  } else if (query.searchBy === "number") {
    params.searchBy = query.searchBy;
    params.phoneNumber = query.phoneNumber || "";
  }
  const response = await apiClient.get("/clients/search", {
    params: params,
  });
  return response.data;
};

// API call to POST new client
export const createClient = async (newClient) => {
  const response = await apiClient.post("/clients", newClient);
  return response.data;
};

// API call to PUT update client
export const updateClient = async (id, updatedClient) => {
  const response = await apiClient.put(
    `/clients/update/${id}`,
    updatedClient
  );
  return response.data;
};

// API call to delete client
export const deleteClientbyId = async (id) => {
  const response = await apiClient.delete(`/clients/${id}`);
  return response.data;
};

// API call to get events for dashboard
export const getClientsByZipCode = async () => {
  const response = await apiClient.get("/clients/byzip");
  return response.data;
};

// API calls related to services
// API call to get all services for org
export const getServices = async () => {
  const response = await apiClient.get("/services/");
  return response.data;
};

// API call to GET single service by ID
export const getServiceById = async (id) => {
  const response = await apiClient.get(`/services/id/${id}`);
  return response.data;
};

// API call to GET services based on search query
export const searchServices = async (query) => {
  let params = {};
  params.searchBy = query.searchBy;
  if (query.searchBy === "name") {
    params.name = query.name || "";
  } else if (query.searchBy === "description") {
    params.description = query.description;
  }
  const response = await apiClient.get("/services/search", {
    params: params,
  });
  return response.data;
};

// API call to POST new service
export const createService = async (newService) => {
  const response = await apiClient.post("/services", newService);
  return response.data;
};

// API call to PUT update service
export const updateService = async (id, updatedService) => {
  const response = await apiClient.put(
    `/services/update/${id}`,
    updatedService
  );
  return response.data;
};

// API call to DELETE service by ID
export const deleteService = async (id) => {
  const response = await apiClient.delete(`/services/${id}`);
  return response.data;
};
